// Jewels: which jewel mods a build wants, and how good a jewel is for it. Guides (Maxroll .build) only mark the
// sockets, never the jewel, so Sherpa works out the target from the main skill's tags, its weapon and the gear's
// defence type. Mod pool: Path of Building's ModJewel.lua (crafting.json rows with jewel base tags).
import type { Build, Item } from "./types.js";
import { makeMod } from "./mods.js";
import type { CraftData } from "./craftPlan.js";

export type JewelBase = "Ruby" | "Emerald" | "Sapphire";
export interface JewelWant {
  template: string;
  /** Mod text with its range, "8–12% increased Cold Damage". */
  text: string;
  affix: "prefix" | "suffix";
  weight: number;
}
export interface JewelTarget {
  /** Colour whose mod pool fits the build best. */
  base: JewelBase;
  /** Best 2 prefixes and 2 suffixes on that base (a rare jewel has room for 2 + 2). */
  wants: JewelWant[];
  /** Every jewel mod that helps the build, by template, any colour. */
  weights: Record<string, number>;
  /** What the build is about, for the reasons ("cold", "projectile", "bows"). */
  keywords: string[];
  /** Jewel sockets the character has allocated, and the guide's sockets at this stage. */
  sockets: number;
  guideSockets: number;
  /** Jewels the character has socketed (PoB), with their score. */
  socketed: { node: number; item: Item; score: number }[];
  /** Unique jewels the guide socketed (PoB guides only: .build files can't name jewels). */
  uniques: string[];
}
export interface JewelContext {
  skillTags?: (skill: string) => readonly string[] | undefined;
  skillWeapons?: (skill: string) => readonly string[] | undefined;
  /** Base defences of an armour piece: [armour, evasion, energy shield]. */
  defenceBase?: (baseType: string) => readonly number[] | undefined;
  /** Passive node kind (3 = jewel socket). */
  nodeKind?: (node: number) => number | undefined;
}

const WEAPON_WORD: Record<string, string> = {
  Bow: "bows", Crossbow: "crossbows", Dagger: "daggers", Spear: "spears", Staff: "quarterstaves",
  "One Hand Mace": "maces", "Two Hand Mace": "maces", "One Hand Sword": "swords", "Two Hand Sword": "swords",
};
const ELEMENTS = ["fire", "cold", "lightning"];
const DAMAGE_TAGS = new Set(["physical", "fire", "cold", "lightning", "chaos", "attack", "spell", "projectile", "melee", "area"]);
type K = Set<string>;
/** [mod template, does the build want it, weight]. Damage of the build's own kind ~3, support stats 1–2. */
const RULES: [RegExp, (k: K, m: RegExpExecArray) => boolean, number][] = [
  [/^#% increased Damage with (Bows|Crossbows|Daggers|Maces|Quarterstaves|Spears|Swords)$/, (k, m) => k.has(m[1].toLowerCase()), 3],
  [/^#% increased Projectile Damage$/, (k) => k.has("projectile"), 3],
  [/^#% increased (Fire|Cold|Lightning|Chaos) Damage$/, (k, m) => k.has(m[1].toLowerCase()), 3],
  [/^#% increased Global Physical Damage$/, (k) => k.has("physical"), 3],
  [/^#% increased Attack Speed$/, (k) => k.has("attack"), 3],
  [/^#% increased Cast Speed$/, (k) => k.has("spell"), 3],
  [/^Minions deal #% increased Damage$/, (k) => k.has("minion"), 3],
  [/^#% increased Totem Damage$/, (k) => k.has("totem"), 3],
  [/^#% increased Trap Damage$/, (k) => k.has("trap"), 3],
  [/^Companions deal #% increased Damage$/, (k) => k.has("companion"), 3],
  [/^#% increased Attack Damage$/, (k) => k.has("attack"), 2.5],
  [/^#% increased Melee Damage$/, (k) => k.has("melee"), 2.5],
  [/^#% increased Spell Damage$/, (k) => k.has("spell"), 2.5],
  [/^Damage Penetrates #% (Fire|Cold|Lightning) Resistance$/, (k, m) => k.has(m[1].toLowerCase()), 2.5],
  [/^#% increased Elemental Damage$/, (k) => ELEMENTS.some((e) => k.has(e)), 2],
  [/^Minions have #% increased (Attack and Cast Speed|maximum Life)$/, (k) => k.has("minion"), 2],
  [/^Herald Skills deal #% increased Damage$/, (k) => k.has("herald"), 2],
  [/^#% increased (Evasion Rating|Armour|maximum Energy Shield)$/, (k, m) => k.has(m[1] === "Evasion Rating" ? "evasion" : m[1] === "Armour" ? "armour" : "energy shield"), 2],
  [/^#% increased Movement Speed$/, () => true, 2],
  [/^#% increased Critical Damage Bonus$/, (k) => k.has("attack") || k.has("spell"), 1.5],
  [/^#% increased Area of Effect$/, (k) => k.has("area"), 1.5],
  [/^#% increased Accuracy Rating with Bows$/, (k) => k.has("bows"), 1.5],
  [/^Minions have #% to all Elemental Resistances$/, (k) => k.has("minion"), 1.5],
  [/^#% of Damage taken Recouped as Life$/, () => true, 1.5],
  [/^#% increased Accuracy Rating$/, (k) => k.has("attack"), 1],
  [/^#% increased Projectile Speed$/, (k) => k.has("projectile"), 1],
  [/^(#% increased Magnitude of Shock you inflict|#% increased chance to Shock)$/, (k) => k.has("lightning"), 1],
  [/^(#% increased Freeze Buildup|#% increased Chill Duration on Enemies)$/, (k) => k.has("cold"), 1],
  [/^(#% increased Ignite Magnitude|#% increased Flammability Magnitude)$/, (k) => k.has("fire"), 1],
  [/^Recover #% of maximum Life on Kill$/, () => true, 1],
  [/^#% increased Life Regeneration rate$/, () => true, 1],
  [/^#% to Maximum (Fire|Cold|Lightning) Resistance$/, () => true, 1],
  [/^#% increased (Stun Threshold|Elemental Ailment Threshold)$/, () => true, 0.5],
];
const COLOURS: [JewelBase, string][] = [["Ruby", "strjewel"], ["Emerald", "dexjewel"], ["Sapphire", "intjewel"]];
const show = (t: string) => t.replace(/\((-?[\d.]+)-(-?[\d.]+)\)/g, "$1–$2");
const low = (t: string) => t.replace(/\((-?[\d.]+)-(-?[\d.]+)\)/g, "$1");

/** What the build is about: main skill tags, its weapon kind and the gear's main defence types. */
export function buildKeywords(b: Build, ctx: JewelContext): string[] {
  const k = new Set<string>();
  const skill = b.mainSkill;
  if (skill) {
    const tags = ctx.skillTags?.(skill) ?? [];
    // A minion skill's damage tags describe the minions: the player's own damage mods don't reach them.
    for (const t of tags) if (!tags.includes("minion") || !DAMAGE_TAGS.has(t)) k.add(t);
    for (const w of ctx.skillWeapons?.(skill) ?? []) if (WEAPON_WORD[w]) k.add(WEAPON_WORD[w]);
  }
  const def = [0, 0, 0];
  for (const it of Object.values(b.items)) (ctx.defenceBase?.(it.baseType) ?? []).forEach((v, i) => (def[i] += v));
  const total = def[0] + def[1] + def[2];
  // A defence type counts when it is at least a quarter of the gear's base defences.
  if (total > 0) ["armour", "evasion", "energy shield"].forEach((name, i) => def[i] / total >= 0.25 && k.add(name));
  return [...k];
}

/** Weight of each jewel mod template for these keywords (0 = no use). */
export function jewelWeight(template: string, keywords: Iterable<string>): number {
  const k = new Set(keywords);
  for (const [re, ok, w] of RULES) {
    const m = re.exec(template);
    if (m) return ok(k, m) ? w : 0;
  }
  return 0;
}

const AFFIXES = new Set(["explicit", "crafted", "fractured", "desecrated", "implicit"]);
/** How much a jewel's mods help the build: sum of the weights of the mods it has. */
export function jewelScore(item: Item, weights: Record<string, number>): number {
  return item.mods.filter((m) => AFFIXES.has(m.kind)).reduce((s, m) => s + (weights[m.template] ?? 0), 0);
}
/** The jewel's mods that help, as text. */
export function jewelHits(item: Item, weights: Record<string, number>): string[] {
  return item.mods.filter((m) => AFFIXES.has(m.kind) && (weights[m.template] ?? 0) > 0).map((m) => m.text);
}

/** The jewel the build wants (guide stage first, else the character) and where the character's sockets stand. */
export function jewelTarget(character: Build | undefined, guide: Build | undefined, data: CraftData, ctx: JewelContext): JewelTarget | undefined {
  const b = guide ?? character;
  if (!b) return undefined;
  const keywords = buildKeywords(guide?.mainSkill ? guide : character?.mainSkill ? character : b, ctx);
  const rows = data.mods
    .filter(([, , , , , tags]) => tags.some((t) => /^(str|dex|int)jewel$/.test(t)))
    .map(([a, , , group, texts, tags]) => {
      const template = makeMod(low(texts[0]), "explicit").template;
      return { affix: (a === "P" ? "prefix" : "suffix") as JewelWant["affix"], group, tags, template, text: show(texts.join(", ")), weight: texts.length === 1 ? jewelWeight(template, keywords) : 0 };
    });
  const weights: Record<string, number> = {};
  for (const r of rows) if (r.weight > 0) weights[r.template] = r.weight;
  let best: { base: JewelBase; wants: JewelWant[]; sum: number } | undefined;
  for (const [base, tag] of COLOURS) {
    const pool = rows.filter((r) => r.weight > 0 && r.tags.includes(tag)).sort((x, y) => y.weight - x.weight);
    const pick = (side: JewelWant["affix"]) => pool.filter((r) => r.affix === side).slice(0, 2);
    const wants = [...pick("prefix"), ...pick("suffix")].map(({ template, text, affix, weight }) => ({ template, text, affix, weight }));
    const sum = wants.reduce((s, w) => s + w.weight, 0);
    if (!best || sum > best.sum) best = { base, wants, sum };
  }
  const sockets = (x: Build | undefined) => (x?.passives ?? []).filter((n) => ctx.nodeKind?.(n) === 3).length;
  return {
    base: best!.base,
    wants: best!.wants,
    weights,
    keywords,
    sockets: sockets(character),
    guideSockets: sockets(guide),
    socketed: (character?.jewels ?? []).map((j) => ({ ...j, score: jewelScore(j.item, weights) })),
    uniques: (guide?.jewels ?? []).filter((j) => j.item.rarity === "Unique" && j.item.name).map((j) => j.item.name!),
  };
}
