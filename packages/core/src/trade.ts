import type { Item, Mod } from "./types.js";
import { modContributions } from "./mods.js";

/** Mod template (numbers as "#", no leading "+") -> trade stat ids. Supplied by @exile-sherpa/data. */
export type TradeStatMap = Record<string, { explicit?: string; implicit?: string; pseudo?: string }>;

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
  min?: number;
}

/** Trade filter for a wanted stat, preferring pseudo totals for resists and life. */
export function filterForMod(mod: Mod, stats: TradeStatMap, minFraction = 0.8): TradeFilter | undefined {
  const contrib = Object.entries(modContributions(mod));
  const value = mod.values[0];
  const min = value !== undefined ? Math.floor(value * minFraction) : undefined;
  if (contrib.length === 1 && PSEUDO_RES[contrib[0][0]]) return { id: PSEUDO_RES[contrib[0][0]], min };
  const ids = stats[mod.template];
  const id = ids?.explicit ?? ids?.pseudo ?? ids?.implicit;
  return id ? { id, min } : undefined;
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
  /** Exact base, for slots without a trade category (weapons, off hands). */
  baseType?: string;
}

/** A search for items like this one: its own mods at 80% of their values. */
export function similarItemUrl(item: Item, league: string, slot: string | undefined, stats: TradeStatMap): string {
  if (item.rarity === "Unique" && item.name) return buildTradeUrl({ league, unique: { name: item.name, baseType: item.baseType } });
  const filters = new Map<string, TradeFilter>();
  for (const m of item.mods.filter((m) => m.kind !== "implicit" && m.kind !== "enchant" && m.kind !== "rune")) {
    const f = filterForMod(m, stats);
    if (f) filters.set(f.id, f);
  }
  return buildTradeUrl({ league, slot, baseType: item.baseType, filters: [...filters.values()] });
}

/** Builds a pathofexile.com trade2 search URL that opens in the user's browser. */
export function buildTradeUrl(input: TradeLinkInput): string {
  const query: Record<string, any> = { status: { option: "online" } };
  if (input.unique) {
    query.name = input.unique.name;
    query.type = input.unique.baseType;
  } else {
    const filters = (input.filters ?? []).slice(0, 6).map((f) => ({
      id: f.id,
      value: f.min !== undefined ? { min: f.min } : {},
      disabled: false,
    }));
    query.stats = [{ type: "and", filters }];
    const cat = input.slot ? SLOT_CATEGORY[input.slot] : undefined;
    if (cat) query.filters = { type_filters: { filters: { category: { option: cat } } } };
    else if (input.baseType) query.type = input.baseType;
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
