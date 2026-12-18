import type { PriceIndex } from "@exile-sherpa/core";

/**
 * poe.ninja PoE2 economy client (https://poe.ninja/docs/api).
 *
 * - Exchange overview: /poe2/api/economy/exchange/current/overview?league=..&type=Currency
 * - Stash item overview: /poe2/api/economy/stash/current/item/overview?league=..&type=UniqueArmours
 *
 * Prices ("primaryValue") are in the league's primary currency (divine orbs at the
 * time of writing); "core.rates.exalted" gives exalted orbs per primary unit.
 * Each endpoint is requested at most once per 10 minutes, whether the request
 * succeeded or failed. Cached responses are used when offline.
 */

export const NINJA_BASE = "https://poe.ninja";
export const MIN_INTERVAL_MS = 10 * 60 * 1000;
export const UNIQUE_TYPES = ["UniqueWeapons", "UniqueArmours", "UniqueAccessories", "UniqueFlasks", "UniqueCharms", "UniqueJewels"];
/** Orbs, then what craft steps use: essences, omens, bones, catalysts, runes. */
export const EXCHANGE_TYPES = ["Currency", "Essences", "Ritual", "Abyss", "Breach", "Runes"];

export interface CacheEntry {
  fetchedAt: number;
  lastAttempt: number;
  body?: unknown;
  etag?: string;
}

export interface CacheStore {
  get(key: string): CacheEntry | undefined;
  set(key: string, entry: CacheEntry): void;
}

export class MemoryCache implements CacheStore {
  private m = new Map<string, CacheEntry>();
  get(key: string) {
    return this.m.get(key);
  }
  set(key: string, e: CacheEntry) {
    this.m.set(key, e);
  }
  toJSON() {
    return Object.fromEntries(this.m);
  }
  static from(obj: Record<string, CacheEntry> | undefined): MemoryCache {
    const c = new MemoryCache();
    for (const [k, v] of Object.entries(obj ?? {})) c.set(k, v);
    return c;
  }
}

export type FetchLike = (url: string, init?: { headers?: Record<string, string> }) => Promise<{
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
  headers?: { get(name: string): string | null };
}>;

export interface NinjaOptions {
  fetch: FetchLike;
  cache: CacheStore;
  now?: () => number;
  userAgent?: string;
  offline?: boolean;
}

export function exchangeUrl(league: string, type: string): string {
  return `${NINJA_BASE}/poe2/api/economy/exchange/current/overview?league=${encodeURIComponent(league)}&type=${encodeURIComponent(type)}`;
}
export function stashUrl(league: string, type: string): string {
  return `${NINJA_BASE}/poe2/api/economy/stash/current/item/overview?league=${encodeURIComponent(league)}&type=${encodeURIComponent(type)}`;
}

export class NinjaClient {
  constructor(private opts: NinjaOptions) {}

  private now() {
    return this.opts.now ? this.opts.now() : Date.now();
  }

  /** Returns the body for a URL, from cache when fresh or rate-limited, else from the network. */
  async getJson(url: string): Promise<{ body?: unknown; fromCache: boolean; fetchedAt?: number }> {
    const cached = this.opts.cache.get(url);
    const now = this.now();
    if (this.opts.offline || (cached && now - cached.lastAttempt < MIN_INTERVAL_MS)) {
      return { body: cached?.body, fromCache: true, fetchedAt: cached?.fetchedAt };
    }
    this.opts.cache.set(url, { ...(cached ?? { fetchedAt: 0 }), lastAttempt: now });
    try {
      const headers: Record<string, string> = { Accept: "application/json" };
      if (this.opts.userAgent) headers["User-Agent"] = this.opts.userAgent;
      if (cached?.etag) headers["If-None-Match"] = cached.etag;
      const res = await this.opts.fetch(url, { headers });
      if (res.status === 304 && cached?.body) {
        this.opts.cache.set(url, { ...cached, lastAttempt: now, fetchedAt: now });
        return { body: cached.body, fromCache: true, fetchedAt: now };
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const body = await res.json();
      this.opts.cache.set(url, { body, fetchedAt: now, lastAttempt: now, etag: res.headers?.get("etag") ?? undefined });
      return { body, fromCache: false, fetchedAt: now };
    } catch {
      return { body: cached?.body, fromCache: true, fetchedAt: cached?.fetchedAt };
    }
  }

  /** Builds a price index (in exalted orbs) for uniques and currency. Never throws. */
  async prices(league: string): Promise<PriceIndex> {
    const index: PriceIndex = { uniques: {}, currency: {} };
    let oldest = Infinity;
    let any = false;
    for (const type of EXCHANGE_TYPES) {
      const r = await this.getJson(exchangeUrl(league, type));
      if (r.body) {
        any = true;
        oldest = Math.min(oldest, r.fetchedAt ?? 0);
        mergeExchange(index, r.body);
      }
    }
    const exPer = index.exPerDivine ?? 1;
    for (const type of UNIQUE_TYPES) {
      const r = await this.getJson(stashUrl(league, type));
      if (r.body) {
        any = true;
        oldest = Math.min(oldest, r.fetchedAt ?? 0);
        mergeStash(index, r.body, exPer);
      }
    }
    if (any) {
      index.fetchedAt = oldest;
      index.stale = this.now() - oldest > 2 * 60 * 60 * 1000;
    }
    return index;
  }
}

function num(v: unknown): number | undefined {
  return typeof v === "number" && Number.isFinite(v) ? v : undefined;
}

/** Exchange overview: { core: { primary, rates: { exalted, ... } }, lines: [{ id, primaryValue }], items: [{ id, name }] } */
export function mergeExchange(index: PriceIndex, body: unknown): void {
  const b = body as Record<string, any>;
  const rates = b?.core?.rates ?? {};
  const primary = String(b?.core?.primary ?? "divine").toLowerCase();
  // ex per primary unit: if the primary is exalted, 1.
  let exPerPrimary = primary.includes("exalt") ? 1 : num(rates.exalted) ?? num(rates.exalt);
  const names = new Map<string, string>();
  for (const it of [...(b?.items ?? []), ...(b?.core?.items ?? [])]) {
    if (it && typeof it.id === "string" && typeof it.name === "string") names.set(it.id, it.name);
  }
  if (exPerPrimary === undefined) {
    // Fall back to the exalted line's own value: 1 ex = primaryValue primary units.
    const exLine = (b?.lines ?? []).find((l: any) => l?.id === "exalted");
    const v = num(exLine?.primaryValue);
    if (v) exPerPrimary = 1 / v;
  }
  if (exPerPrimary === undefined) return;
  if (primary.includes("divine")) index.exPerDivine = exPerPrimary;
  for (const l of b?.lines ?? []) {
    const v = num(l?.primaryValue);
    if (v === undefined || typeof l?.id !== "string") continue;
    const name = names.get(l.id) ?? l.name ?? l.id;
    index.currency[name] = v * exPerPrimary;
  }
  if (primary.includes("divine") && !index.currency["Divine Orb"]) index.currency["Divine Orb"] = exPerPrimary;
  if (!index.currency["Exalted Orb"]) index.currency["Exalted Orb"] = 1;
}

/** Stash overview: { lines: [{ name, baseType, primaryValue, ... }] }, values in the primary currency. */
export function mergeStash(index: PriceIndex, body: unknown, exPerPrimary: number): void {
  const b = body as Record<string, any>;
  for (const l of b?.lines ?? []) {
    const v = num(l?.primaryValue) ?? num(l?.chaosValue);
    if (v === undefined || typeof l?.name !== "string") continue;
    const ex = v * exPerPrimary;
    // Keep the cheapest variant as the "from" price.
    if (index.uniques[l.name] === undefined || ex < index.uniques[l.name]) index.uniques[l.name] = ex;
  }
}
