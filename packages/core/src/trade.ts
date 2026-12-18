import type { Item, Mod } from "./types.js";
import { modContributions } from "./mods.js";

/** Mod template (numbers as "#", no leading "+") -> trade stat ids. Supplied by @exile-sherpa/data. */
export type TradeStatMap = Record<string, { explicit?: string; implicit?: string; pseudo?: string; /** Second id for the same wording: local to the item or not. */ alt?: string }>;

const SLOT_CATEGORY: Record<string, string> = {
  Helmet: "armour.helmet",
  "Body Armour": "armour.chest",
  Gloves: "armour.gloves",
  Boots: "armour.boots",
  Amulet: "accessory.amulet",
  "Ring 1": "accessory.ring",
  "Ring 2": "accessory.ring",
  "Ring 3": "accessory.ring",
  Belt: "accessory.belt",
};

const PSEUDO_RES: Record<string, string> = {
  fireRes: "pseudo.pseudo_total_fire_resistance",
  coldRes: "pseudo.pseudo_total_cold_resistance",
  lightningRes: "pseudo.pseudo_total_lightning_resistance",
  chaosRes: "pseudo.pseudo_total_chaos_resistance",
  life: "pseudo.pseudo_total_life",
  energyShield: "pseudo.pseudo_total_energy_shield",
  mana: "pseudo.pseudo_total_mana",
  strength: "pseudo.pseudo_total_strength",
  dexterity: "pseudo.pseudo_total_dexterity",
  intelligence: "pseudo.pseudo_total_intelligence",
};

export interface TradeFilter {
  id: string;
  /** Same mod under its other id (local to the item or not): an item has only one of them. */
  alt?: string;
  min?: number;
}

/** What one piece can be asked for when a total is short: any useful roll, not the whole gap. */
export const USEFUL_ROLL = { res: 20, pool: 40 };

/** Trade filter for a wanted stat, preferring pseudo totals for resists and life. */
export function filterForMod(mod: Mod, stats: TradeStatMap, minFraction = 0.8): TradeFilter | undefined {
  const contrib = Object.entries(modContributions(mod));
  // "Adds 10 to 20 Cold Damage": the trade site compares the average.
  const value = /^Adds # to #/i.test(mod.template) && mod.values.length > 1 ? (mod.values[0] + mod.values[1]) / 2 : mod.values[0];
  const min = value !== undefined ? Math.floor(value * minFraction) || undefined : undefined;
  if (contrib.length === 1 && PSEUDO_RES[contrib[0][0]]) return { id: PSEUDO_RES[contrib[0][0]], min };
  const ids = stats[mod.template];
  const id = ids?.explicit ?? ids?.pseudo ?? ids?.implicit;
  return id ? { id, min, ...(id === ids?.explicit && ids.alt ? { alt: ids.alt } : {}) } : undefined;
}

export function resFilter(statKey: string, min: number): TradeFilter | undefined {
  const id = PSEUDO_RES[statKey];
  return id ? { id, min: Math.max(1, Math.round(min)) } : undefined;
}

export interface TradeLinkInput {
  league: string;
  slot?: string;
  /** For uniques: search by name and base. */
  unique?: { name: string; baseType: string };
  filters?: TradeFilter[];
  /** Trade category of the base ("weapon.bow"), for slots that hold different kinds of item. */
  category?: string;
  /** Exact base, when there is no category (flasks, charms, jewels). */
  baseType?: string;
  /** Only items this character can wear. */
  maxLevel?: number;
  /** How many of the filters an item must have (default: all up to 3, then about 70%). */
  need?: number;
}

const MAX_FILTERS = 6;
/** Filters an item must have: asking for every one of 4 or more finds nothing. */
export const needed = (n: number) => (n <= 3 ? n : Math.ceil(Math.min(n, MAX_FILTERS) * 0.7));

/** A search for items like this one: most of its own mods at 80% of their values. */
export function similarItemUrl(item: Item, at: Pick<TradeLinkInput, "league" | "slot" | "category" | "baseType">, stats: TradeStatMap): string {
  const { league } = at;
  if (item.rarity === "Unique" && item.name) return buildTradeUrl({ league, unique: { name: item.name, baseType: item.baseType } });
  const filters = new Map<string, TradeFilter>();
  for (const m of item.mods.filter((m) => m.kind !== "implicit" && m.kind !== "enchant" && m.kind !== "rune")) {
    // Downsides and requirement lines don't set the price.
    if ((m.values[0] ?? 0) < 0 || /Attribute Requirements/i.test(m.template)) continue;
    const f = filterForMod(m, stats);
    if (f) filters.set(f.id, f);
  }
  const n = Math.min(filters.size, MAX_FILTERS);
  return buildTradeUrl({ baseType: item.baseType, ...at, filters: [...filters.values()], need: n <= 2 ? n : Math.ceil(n * 0.6) });
}

/** Builds a pathofexile.com trade2 search URL that opens in the user's browser. */
export function buildTradeUrl(input: TradeLinkInput): string {
  const query: Record<string, any> = { status: { option: "available" } }; // instant buyout and in person; "online" leaves out everything listed for instant buyout
  if (input.unique) {
    query.name = input.unique.name;
    query.type = input.unique.baseType;
  } else {
    const wanted = (input.filters ?? []).slice(0, MAX_FILTERS);
    const filters = wanted.flatMap((f) =>
      [f.id, ...(f.alt ? [f.alt] : [])].map((id) => ({ id, value: f.min !== undefined ? { min: f.min } : {}, disabled: false })),
    );
    const need = input.need ?? needed(wanted.length);
    query.stats = [need < filters.length ? { type: "count", value: { min: need }, filters } : { type: "and", filters }];
    const cat = input.category ?? (input.slot ? SLOT_CATEGORY[input.slot] : undefined);
    const type: Record<string, unknown> = { rarity: { option: "nonunique" } };
    if (cat) type.category = { option: cat };
    else if (input.baseType) query.type = input.baseType;
    query.filters = { type_filters: { filters: type } };
    if (input.maxLevel) query.filters.req_filters = { filters: { lvl: { max: input.maxLevel } } };
  }
  const q = JSON.stringify({ query, sort: { price: "asc" } });
  return `https://www.pathofexile.com/trade2/search/poe2/${encodeURIComponent(input.league)}?q=${encodeURIComponent(q)}`;
}

/** Slot names an item of this class goes in. */
export function slotsForItem(item: Pick<Item, "itemClass" | "baseType">, baseTypeClass?: string): string[] {
  const c = (item.itemClass ?? baseTypeClass ?? "").toLowerCase();
  if (c.startsWith("ring")) return ["Ring 1", "Ring 2"];
  if (c.startsWith("amulet")) return ["Amulet"];
  if (c.startsWith("belt")) return ["Belt"];
  if (c.startsWith("helmet")) return ["Helmet"];
  if (c.startsWith("body armour")) return ["Body Armour"];
  if (c.startsWith("glove")) return ["Gloves"];
  if (c.startsWith("boot")) return ["Boots"];
  if (/^(shield|foci|focus|quiver|buckler)/.test(c)) return ["Weapon 2"];
  if (/^(charm)/.test(c)) return ["Charm 1", "Charm 2", "Charm 3"];
  if (/flask/.test(c)) return ["Flask 1", "Flask 2"];
  if (
    /(bow|crossbow|wand|staff|staves|sceptre|mace|sword|axe|dagger|claw|spear|flail|quarterstaff|talisman|one hand|two hand)/.test(c)
  )
    return ["Weapon 1"];
  return [];
}
