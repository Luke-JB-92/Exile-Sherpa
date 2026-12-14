import { describe, it, expect, vi } from "vitest";
import { NinjaClient, MemoryCache, MIN_INTERVAL_MS, exchangeUrl, stashUrl, mergeExchange } from "../src/index.js";

const EXCHANGE = {
  core: { primary: "divine", secondary: "chaos", rates: { exalted: 88, chaos: 20 }, items: [{ id: "divine", name: "Divine Orb" }, { id: "exalted", name: "Exalted Orb" }, { id: "chaos", name: "Chaos Orb" }] },
  lines: [
    { id: "exalted", primaryValue: 1 / 88 },
    { id: "chaos", primaryValue: 0.05 },
    { id: "annul", primaryValue: 0.1 },
  ],
  items: [{ id: "annul", name: "Orb of Annulment" }],
};
const UNIQUES = { lines: [{ name: "Headhunter", baseType: "Heavy Belt", primaryValue: 45 }, { name: "Headhunter", baseType: "Heavy Belt", primaryValue: 50 }] };

function fakeFetch() {
  return vi.fn(async (url: string) => ({
    ok: true,
    status: 200,
    headers: { get: () => null },
    json: async () => (url.includes("exchange") ? EXCHANGE : url.includes("UniqueAccessories") ? UNIQUES : { lines: [] }),
  }));
}

describe("poe.ninja client", () => {
  it("builds a price index in exalted orbs", async () => {
    const fetch = fakeFetch();
    const c = new NinjaClient({ fetch, cache: new MemoryCache(), now: () => 1_000_000 });
    const p = await c.prices("Conquerors of Wraeclast");
    expect(p.exPerDivine).toBe(88);
    expect(p.currency["Divine Orb"]).toBe(88);
    expect(p.currency["Exalted Orb"]).toBeCloseTo(1);
    expect(p.currency["Chaos Orb"]).toBeCloseTo(4.4);
    expect(p.currency["Orb of Annulment"]).toBeCloseTo(8.8);
    expect(p.uniques.Headhunter).toBe(45 * 88);
    expect(fetch.mock.calls[0][0]).toBe(exchangeUrl("Conquerors of Wraeclast", "Currency"));
    expect(fetch.mock.calls.map((c) => c[0])).toContain(stashUrl("Conquerors of Wraeclast", "UniqueAccessories"));
  });
  it("requests each endpoint at most once per 10 minutes", async () => {
    const fetch = fakeFetch();
    let now = 0;
    const c = new NinjaClient({ fetch, cache: new MemoryCache(), now: () => now });
    await c.prices("L");
    const n = fetch.mock.calls.length;
    now = MIN_INTERVAL_MS - 1;
    await c.prices("L");
    expect(fetch.mock.calls.length).toBe(n);
    now = MIN_INTERVAL_MS + 1;
    await c.prices("L");
    expect(fetch.mock.calls.length).toBe(2 * n);
  });
  it("also rate-limits after failures and falls back to the cache when offline", async () => {
    let now = 0;
    const cache = new MemoryCache();
    await new NinjaClient({ fetch: fakeFetch(), cache, now: () => now }).prices("L");
    now = MIN_INTERVAL_MS * 2;
    const failing = vi.fn(async () => {
      throw new Error("offline");
    });
    const c = new NinjaClient({ fetch: failing, cache, now: () => now });
    const p = await c.prices("L");
    expect(p.uniques.Headhunter).toBe(45 * 88);
    const calls = failing.mock.calls.length;
    await c.prices("L");
    expect(failing.mock.calls.length).toBe(calls);
    // offline flag: no network at all
    const off = vi.fn();
    const p2 = await new NinjaClient({ fetch: off as any, cache, offline: true }).prices("L");
    expect(off).not.toHaveBeenCalled();
    expect(p2.currency["Divine Orb"]).toBe(88);
  });
  it("returns an empty index with no cache and no network", async () => {
    const c = new NinjaClient({ fetch: async () => { throw new Error("x"); }, cache: new MemoryCache() });
    const p = await c.prices("L");
    expect(p).toEqual({ uniques: {}, currency: {} });
  });
  it("survives unexpected response shapes", () => {
    const idx = { uniques: {}, currency: {} };
    expect(() => mergeExchange(idx, { nonsense: true })).not.toThrow();
    expect(() => mergeExchange(idx, null)).not.toThrow();
  });
  it("serialises the cache", () => {
    const c = new MemoryCache();
    c.set("a", { fetchedAt: 1, lastAttempt: 1, body: { x: 1 } });
    expect(MemoryCache.from(JSON.parse(JSON.stringify(c))).get("a")?.body).toEqual({ x: 1 });
  });
});
