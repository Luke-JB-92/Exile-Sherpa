import type { Build, Item, PriceIndex, Thresholds } from "./types.js";
import { judgeCharm, judgeFlask, type FlaskBase } from "./flask.js";
import { DEFAULT_THRESHOLDS } from "./types.js";
import { STAT_LABEL, itemContributions, modContributions, sameStat, type StatKey } from "./mods.js";
import { modWeight, formatEx } from "./rank.js";
import { slotsForItem } from "./trade.js";
import { jewelHits, jewelScore, type JewelTarget } from "./jewel.js";
import { buildKeywords, modRuleWeight } from "./modRules.js";
import type { Mod } from "./types.js";

export type VerdictKind = "Equip" | "Sell" | "Craft base" | "Salvage" | "Disenchant" | "Vendor" | "Keep";

/**
 * What to do with an item nobody needs. PoE2 has three vendor actions: the salvage bench turns quality
 * into quality currency and sockets into Artificer's Shards (gear only, not jewellery, flasks, charms or
 * jewels); disenchanting turns a magic, rare or unique item into a shard; anything else sells for gold.
 */
export function disposal(item: Item): { verdict: "Salvage" | "Disenchant" | "Vendor"; note: string } {
  const salvageable = !/Ring|Amulet|Belt|Flask|Charm|Jewel|Relic|Gem/i.test(item.itemClass ?? "");
  const quality = (item.quality ?? 0) > 0;
  const explicit = item.mods.filter((m) => m.kind === "explicit").length;
  const shard =
    item.rarity === "Magic" ? "a Transmutation Shard" : item.rarity === "Rare" ? (explicit >= 6 ? "2 Regal Shards" : "a Regal Shard") : item.rarity === "Unique" ? "a Chance Shard" : undefined;
  // Sockets first: Artificer's Shards are worth more than a shard or quality currency.
  if (salvageable && item.sockets) return { verdict: "Salvage", note: `Salvage it for Artificer's Shards${quality ? " and quality currency" : ""}` };
  if (shard) return { verdict: "Disenchant", note: `Disenchant it at a vendor for ${shard}` };
  if (salvageable && quality) return { verdict: "Salvage", note: "Salvage it for quality currency" };
  return { verdict: "Vendor", note: "Sell it to a vendor for gold" };
}

export interface Verdict {
  verdict: VerdictKind;
  /** Slot compared against, if the item is equippable. */
  slot?: string;
  /** Short headline, for example "UPGRADE: Ring 2". */
  headline: string;
  /** Reason lines; "+" for gains, "-" for losses, plain for notes. */
  reasons: string[];
  priceEx?: number;
  /** Crafting assistant: next currency steps (set by the app for Equip and Craft base verdicts). */
  craft?: string[];
}

export interface VerdictContext {
  character?: Build;
  stageBuild?: Build;
  stageLabel?: string;
  prices?: PriceIndex;
  thresholds?: Partial<Thresholds>;
  /** Item class of a base type, from game data, when the item text lacks "Item Class". */
  baseClass?: string;
  /** Base damage of an attack weapon base: [phys min, phys max, ele+chaos min, max, attacks per second, crit chance %]. */
  weaponBase?: (baseType: string) => readonly number[] | undefined;
  /** Base defences of an armour piece: [armour, evasion, energy shield]. */
  defenceBase?: (baseType: string) => readonly number[] | undefined;
  /** Weapon types an attack skill needs (PoB names like "Bow"), undefined for spells. */
  skillWeapons?: (skill: string) => readonly string[] | undefined;
  /** Tags of an active skill ("Ice Shot" -> attack, cold, projectile), for the damage mods that reach it. */
  skillTags?: (skill: string) => readonly string[] | undefined;
  /** Relative damage of a skill at a gem level, to weigh "+# to Level" mods; undefined when unknown (minions, buffs). */
  skillDamage?: (skill: string, level: number) => number | undefined;
  /** Percent of physical damage a skill converts to another type (that part isn't leeched as physical). */
  skillConvert?: (skill: string) => number;
  /** Highest value a mod template rolls (PoB data), to weigh a roll against a full one (see modMaxima). */
  modMax?: (template: string) => number | undefined;
  /** PoB base type of any base ("Crude Bow" -> "Bow"), to know what the main hand holds. */
  classOf?: (baseType: string) => string | undefined;
  /** Add to PoB's resistances for the real values (campaign act penalty); null when unknown. See campaignResShift. */
  resShift?: number | null;
  /** Flask and charm bases: subType and [recovered, seconds, charges per use, max charges]. */
  flaskBase?: (baseType: string) => FlaskBase | undefined;
  /** The jewel the build wants and the character's jewel sockets (see jewelTarget). */
  jewel?: JewelTarget;
}

const TWO_HAND = new Set(["Bow", "Crossbow", "Staff", "Talisman", "Two Hand Axe", "Two Hand Mace", "Two Hand Sword"]);
const GIANTS_BLOOD_WEAPONS = new Set(["Two Hand Axe", "Two Hand Mace", "Two Hand Sword"]);
/** Giant's Blood keystone node in PoB's 1.0 tree. */
const GIANTS_BLOOD_NODE = 32349;
function giantsBlood(b: Build | undefined): boolean {
  if (!b) return false;
  return b.passives.includes(GIANTS_BLOOD_NODE) || !!b.passiveSteps?.some((p) => p.name === "Giant's Blood") || Object.values(b.items).some((i) => i.mods.some((m) => m.text === "Giant's Blood"));
}

/** Other active skills of the build (guide stage, else character) that can't use this weapon. Warning only: the main skill decides. */
export function otherSkillsCant(item: Item, ctx: VerdictContext): string[] {
  const type = ctx.baseClass;
  const b = ctx.stageBuild ?? ctx.character;
  if (!type || !WEAPON_TYPES.has(type) || !b || !ctx.skillWeapons) return [];
  const main = b.mainSkill;
  const names = new Set(b.skills.filter((g) => g.enabled).flatMap((g) => g.gems.filter((x) => x.enabled && !x.support).map((x) => x.name)));
  return [...names]
    .filter((n) => n !== main && ctx.skillWeapons!(n)?.length && !ctx.skillWeapons!(n)!.includes("None") && !ctx.skillWeapons!(n)!.includes(type))
    .map((n) => `- ${n} (also in your build) can't use a ${type.toLowerCase()}`);
}
const WEAPON_TYPES = new Set(["Bow", "Claw", "Crossbow", "Dagger", "Flail", "One Hand Axe", "One Hand Mace", "One Hand Sword", "Spear", "Staff", "Talisman", "Two Hand Axe", "Two Hand Mace", "Two Hand Sword", "Wand", "Sceptre"]);

/**
 * Why the guide's main skill can't use this weapon, or undefined when it can (or nothing is known).
 * shortcut: checks the main skill only and treats caster staves and quarterstaves as one "Staff" type; check every attack skill if builds swap weapons.
 */
export function wrongWeapon(item: Item, ctx: VerdictContext): string | undefined {
  const skill = ctx.stageBuild?.mainSkill ?? ctx.character?.mainSkill;
  const type = ctx.baseClass;
  const gated = skill ? ctx.skillWeapons?.(skill) : undefined;
  const needs = gated?.length && !gated.includes("None") ? gated : undefined;
  if (!type) return undefined;
  if (WEAPON_TYPES.has(type)) return skill && needs && !needs.includes(type) ? `${skill} needs a ${needs.map((n) => n.toLowerCase()).join(" or ")}: it can't use this ${type.toLowerCase()}` : undefined;
  if (type !== "Quiver" && type !== "Shield" && type !== "Focus") return undefined;
  // Off-hand: what the main hand holds is what the main skill needs, else the equipped (or guide's) main-hand weapon.
  const held = ctx.character?.items["Weapon 1"] ?? ctx.stageBuild?.items["Weapon 1"];
  const main = needs ?? (held && ctx.classOf?.(held.baseType) ? [ctx.classOf(held.baseType)!] : undefined);
  if (!main) return undefined;
  const what = needs && skill ? skill : `your ${main[0].toLowerCase()}`;
  // Giant's Blood (keystone or unique mod): two-handed axes, maces and swords go in one hand, so a shield fits.
  if (type !== "Quiver" && main.every((t) => GIANTS_BLOOD_WEAPONS.has(t)) && [ctx.character, ctx.stageBuild].some(giantsBlood)) return undefined;
  if (type === "Quiver") return main.includes("Bow") ? undefined : `A quiver only works with a bow; ${what} ${needs ? "uses" : "is"} ${needs ? `a ${main.map((n) => n.toLowerCase()).join(" or ")}` : "not one"}`;
  return main.some((t) => !TWO_HAND.has(t)) ? undefined : `A ${type.toLowerCase()} needs a free hand; ${what} ${needs ? `uses a two-handed ${main.map((n) => n.toLowerCase()).join(" or ")}` : "is two-handed"}`;
}

const lc = (m: { template: string }) => m.template.toLowerCase();

/**
 * Weapon damage per second from its base, quality and local mods (as the game's tooltip computes it:
 * quality and "% increased Physical Damage" scale the physical part, attack speed scales everything).
 */
export function weaponDps(item: Item | undefined, base: readonly number[] | undefined): number | undefined {
  if (!item || !base) return undefined;
  let [pMin, pMax, eMin, eMax, aps] = base;
  let incPhys = item.quality ?? 0;
  let ias = 0;
  let crit = base[5] ?? 0;
  let incCrit = 0;
  let critBonus = 0;
  for (const m of item.mods) {
    const t = lc(m);
    if (t === "adds # to # physical damage") [pMin, pMax] = [pMin + m.values[0], pMax + m.values[1]];
    else if (/^adds # to # (fire|cold|lightning|chaos) damage$/.test(t)) [eMin, eMax] = [eMin + m.values[0], eMax + m.values[1]];
    else if (t === "#% increased physical damage") incPhys += m.values[0];
    else if (t === "#% increased attack speed") ias += m.values[0];
    else if (t === "#% to critical hit chance") crit += m.values[0];
    else if (t === "#% increased critical hit chance") incCrit += m.values[0];
    else if (t === "#% to critical damage bonus") critBonus += m.values[0];
  }
  const critMult = 1 + ((crit * (1 + incCrit / 100)) / 100) * ((100 + critBonus) / 100); // a crit adds +100% damage (PoE2 base bonus) plus local bonus
  const q = 1 + incPhys / 100; // the tooltip rounds each scaled number: Crude Bow 6-9 at 9% quality shows 7-10
  return ((Math.round(pMin * q) + Math.round(pMax * q)) / 2 + (eMin + eMax) / 2) * aps * (1 + ias / 100) * critMult;
}

/** Spell power of a caster weapon or focus, relative: spell damage and cast speed (skill levels count elsewhere). */
export function spellPower(item: Item | undefined): number {
  let dmg = 0;
  let cast = 0;
  let more = 1;
  for (const m of item?.mods ?? []) {
    const t = lc(m);
    if (t === "#% increased spell damage") dmg += m.values[0];
    else if (t === "#% increased cast speed") cast += m.values[0];
    else if (t === "#% more spell damage") more *= 1 + m.values[0] / 100;
  }
  return (1 + dmg / 100) * (1 + cast / 100) * more;
}
const CASTER = /^(Wand|Staff|Sceptre|Focus)$/;

export interface Defences {
  armour: number;
  evasion: number;
  energyShield: number;
}
/**
 * An armour piece's defences. Copied items show the final numbers (with quality) as properties; PoB
 * items don't, so those are computed as the tooltip does: (base + local flat) x (1 + quality + local %).
 */
export function itemDefences(item: Item, base: readonly number[]): Defences {
  const prop = (k: string) => {
    const n = parseInt((item.properties[k] ?? "").replace(/\D/g, ""), 10);
    return Number.isNaN(n) ? undefined : n;
  };
  const shown = { armour: prop("Armour"), evasion: prop("Evasion Rating"), energyShield: prop("Energy Shield") };
  if (shown.armour !== undefined || shown.evasion !== undefined || shown.energyShield !== undefined)
    return { armour: shown.armour ?? 0, evasion: shown.evasion ?? 0, energyShield: shown.energyShield ?? 0 };
  const flat = [base[0] ?? 0, base[1] ?? 0, base[2] ?? 0];
  const inc = [0, 0, 0];
  const names = ["armour", "evasion", "energy shield"];
  for (const m of item.mods) {
    const t = lc(m);
    const f = /^# to (armour|evasion rating|maximum energy shield)$/.exec(t);
    if (f) flat[f[1].startsWith("armour") ? 0 : f[1].startsWith("evasion") ? 1 : 2] += m.values[0];
    const p = /^#% increased (.+)$/.exec(t);
    if (p) names.forEach((n, i) => (p[1].includes(n) && !p[1].includes("maximum") ? (inc[i] += m.values[0]) : 0));
  }
  const [a, e, es] = flat.map((x, i) => Math.round(x * (1 + ((item.quality ?? 0) + inc[i]) / 100)));
  return { armour: a, evasion: e, energyShield: es };
}
const NO_DEF: Defences = { armour: 0, evasion: 0, energyShield: 0 };
const DEF_KEYS: (keyof Defences)[] = ["armour", "evasion", "energyShield"];

const DEF_LABEL: Record<keyof Defences, string> = { armour: "armour", evasion: "evasion", energyShield: "energy shield" };
const ARMOUR_SLOTS = ["Helmet", "Body Armour", "Gloves", "Boots", "Weapon 2"];
/** Off-type defences still mitigate hits: half of what the guide's own type is worth. */
const OFF_TYPE = 0.5;
/** Bonus for the guide's exact base (about one good mod); same defence type as the guide gets half. */
const GUIDE_BASE = 6;

function defTypes(baseType: string, ctx: VerdictContext): (keyof Defences)[] | undefined {
  const b = ctx.defenceBase?.(baseType);
  return b ? DEF_KEYS.filter((_, i) => (b[i] ?? 0) > 0) : undefined;
}
/** Defence types the guide uses in a slot: its base there, else what its armour pieces use. */
function guideDefTypes(slot: string | undefined, ctx: VerdictContext): Set<keyof Defences> | undefined {
  const gd = ctx.stageBuild;
  if (!gd || !slot) return undefined;
  const own = gd.items[slot] && defTypes(gd.items[slot].baseType, ctx);
  if (own?.length) return new Set(own);
  const all = ARMOUR_SLOTS.flatMap((s) => (gd.items[s] && defTypes(gd.items[s].baseType, ctx)) || []);
  return all.length ? new Set(all) : undefined;
}
/**
 * A good starting point to craft on, even if it isn't the guide's exact base: normal or magic (open slots), item level
 * high enough for good tiers (your level + 3 in the campaign, else the craft-base threshold), the defence type your guide
 * (else your item) uses, and a base at least as strong as yours. Weapons: the class your main skill uses.
 */
function craftStart(item: Item, slot: string | undefined, ctx: VerdictContext, t: Thresholds): { slot: string; reasons: string[] } | undefined {
  const ch = ctx.character;
  if (!slot || !ch || item.corrupted || item.unidentified || (item.rarity !== "Normal" && item.rarity !== "Magic")) return undefined;
  if (/^(Flask|Charm)/.test(slot) || wrongWeapon(item, ctx)) return undefined;
  const ilvl = item.itemLevel ?? 0;
  // Campaign drops come from zones near your level, often a few levels below it: those still roll useful mods.
  const need = ch.level < 65 ? ch.level - 5 : t.craftBaseMinItemLevel;
  if (ilvl < need) return undefined;
  const old = ch.items[slot];
  const why: string[] = [];
  const mine = defTypes(item.baseType, ctx);
  if (mine?.length) {
    const want = guideDefTypes(slot, ctx) ?? (old ? new Set(defTypes(old.baseType, ctx)) : undefined);
    if (!want?.size || !mine.every((k) => want.has(k))) return undefined;
    const total = (b: string) => (ctx.defenceBase?.(b) ?? []).reduce((s, v) => s + v, 0);
    if (old && total(item.baseType) < total(old.baseType)) return undefined;
    const label = mine.map((k) => DEF_LABEL[k]).join("/");
    why.push(`Good base to craft your ${slot} on: ${label}${ctx.stageBuild ? " like your guide" : " like yours"}${old ? `, ${Math.round(total(item.baseType))} base vs your ${Math.round(total(old.baseType))}` : ""}`);
  } else if (ctx.weaponBase?.(item.baseType)) {
    const w = (b: string) => {
      const x = ctx.weaponBase?.(b);
      return x ? ((x[0] + x[1] + x[2] + x[3]) / 2) * x[4] : 0;
    };
    const held = old && ctx.classOf?.(old.baseType);
    if (held && held !== ctx.baseClass) return undefined;
    if (old && w(item.baseType) < w(old.baseType)) return undefined;
    why.push(`Good base to craft your ${slot} on: ${item.baseType}${old ? `, ${w(item.baseType).toFixed(1)} base damage per second vs your ${w(old.baseType).toFixed(1)}` : ""}`);
  } else return undefined; // jewellery and belts: only the guide's exact base (see guideBaseSlot)
  why.push(`Item level ${ilvl}: ${item.rarity === "Normal" ? "all 6 slots open" : "magic, a Regal or Essence makes it rare"}. The Crafting tab has the steps.`);
  return { slot, reasons: why };
}

function guideBaseBonus(item: Item | undefined, slot: string | undefined, ctx: VerdictContext): number {
  const target = slot ? ctx.stageBuild?.items[slot] : undefined;
  if (!item) return 0;
  if (target && target.rarity !== "Unique" && target.baseType === item.baseType) return GUIDE_BASE;
  const g = guideDefTypes(slot, ctx);
  const t = defTypes(item.baseType, ctx);
  return g && t?.length && t.length === g.size && t.every((k) => g.has(k)) ? GUIDE_BASE / 2 : 0;
}

/** Extra score beyond the mods: weapon damage, spell power, armour defences (weighted by the guide's defence type). Same scale as itemValue. */
function baseScore(item: Item, old: Item | undefined, ctx: VerdictContext, cls?: string, slot?: string): number {
  const wb = ctx.weaponBase;
  let s = 0;
  if (wb) s += dpsScore(weaponDps(item, wb(item.baseType)), old && weaponDps(old, wb(old.baseType)));
  if (cls && CASTER.test(cls) && !wb?.(item.baseType)) s += 60 * Math.log(spellPower(item) / spellPower(old));
  {
    const nb = ctx.defenceBase?.(item.baseType);
    const ob = old && ctx.defenceBase?.(old.baseType);
    const n = nb ? itemDefences(item, nb) : looseDefences(item);
    const o = ob && old ? itemDefences(old, ob) : looseDefences(old);
    const g = guideDefTypes(slot, ctx);
    const tot = charDefences(ctx);
    for (const k of DEF_KEYS) if (n[k] || o[k]) s += (g && !g.has(k) ? OFF_TYPE : 1) * defScore(n[k], o[k], tot?.[k], ctx.character?.level);
  }
  const atk = attackChange(item, old, ctx);
  if (atk) s += 60 * Math.log(atk.r);
  const dmg = damageChange(item, old, ctx);
  if (dmg) s += 60 * Math.log(dmg.r);
  s += ruleMods(item, ctx, cls).reduce((a, x) => a + x.v, 0) - ruleMods(old, ctx, cls).reduce((a, x) => a + x.v, 0);
  return s + guideBaseBonus(item, slot, ctx) - guideBaseBonus(old, slot, ctx);
}

/**
 * How much better `item` is than `old` in `slot`, on the verdict's own scale (weapon DPS, defences, weighted stats,
 * resistances up to the cap). `without` is what the slot holds now, so resistances count as if it were swapped out.
 */
export function slotGain(item: Item, old: Item, slot: string, ctx: VerdictContext, without: Item | undefined = ctx.character?.items[slot]): number {
  const cap = { ...DEFAULT_THRESHOLDS, ...ctx.thresholds }.resCap;
  const target = ctx.stageBuild?.items[slot];
  return itemValue(item, ctx.character, target, cap, without, ctx) - itemValue(old, ctx.character, target, cap, without, ctx) + baseScore(item, old, ctx, ctx.baseClass, slot);
}

/** The character's total defences: PoB's totals, else the sum over its equipped armour pieces. */
function charDefences(ctx: VerdictContext): Defences | undefined {
  const ch = ctx.character;
  if (!ch) return undefined;
  const sum = { ...NO_DEF };
  for (const it of Object.values(ch.items)) {
    const b = ctx.defenceBase?.(it.baseType);
    if (!b) continue;
    const d = itemDefences(it, b);
    for (const k of DEF_KEYS) sum[k] += d[k];
  }
  return { armour: ch.stats.armour ?? sum.armour, evasion: ch.stats.evasion ?? sum.evasion, energyShield: ch.stats.energyShield ?? sum.energyShield };
}
/**
 * Swapping o for n of one defence, relative to the character's total, so 19 evasion stays small next to 138 life.
 * The floor (15 per level) keeps low totals from turning a few points into a big change.
 */
function defScore(n: number, o: number, total: number | undefined, level = 1): number {
  const t = Math.max(total ?? o, o);
  const c = 15 * Math.max(1, level);
  return 25 * Math.log((t - o + n + c) / (t + c));
}

/** Flat armour and evasion on jewellery and belts (no base defences; energy shield counts as a stat). */
function looseDefences(item: Item | undefined): Defences {
  const d = { ...NO_DEF };
  for (const m of item?.mods ?? []) {
    const f = /^# to (armour|evasion rating)$/.exec(lc(m));
    if (f) d[f[1] === "armour" ? "armour" : "evasion"] += m.values[0];
  }
  return d;
}

/** "% increased <kind> Damage" mods and the build keyword (skill tag or weapon) they need to reach the main skill. */
const ELEMENTAL = ["fire", "cold", "lightning"];
const SKILL_DAMAGE: [RegExp, (k: Set<string>, m: RegExpExecArray) => boolean][] = [
  [/^#% increased damage$/, () => true],
  [/^#% increased damage with (bows|crossbows|daggers|maces|quarterstaves|spears|swords)$/, (k, m) => k.has(m[1])],
  [/^#% increased damage with bow skills$/, (k) => k.has("bows")],
  [/^#% increased projectile damage$/, (k) => k.has("projectile")],
  [/^#% increased (fire|cold|lightning|chaos) damage$/, (k, m) => k.has(m[1])],
  [/^#% increased global physical damage$/, (k) => k.has("physical")],
  [/^#% increased elemental damage$/, (k) => ELEMENTAL.some((e) => k.has(e))],
  [/^#% increased elemental damage with attacks$/, (k) => k.has("attack") && ELEMENTAL.some((e) => k.has(e))],
  [/^#% increased attack damage$/, (k) => k.has("attack")],
  [/^#% increased melee damage$/, (k) => k.has("melee")],
];
const EXTRA_DAMAGE = /^gain #% of damage as extra (physical|fire|cold|lightning|chaos) damage$/;
/** shortcut: assumes the rest of the build gives about 100% increased damage; PoB's own total would make this exact. */
const BASE_INC = 100;

/**
 * Damage of the main skill with the new item against the old, as a ratio: "% increased <its kind> Damage" mods
 * (cold for Ice Shot, projectile, bow, attack, elemental...) and "Gain % of Damage as Extra". Not for minion skills.
 */
function damageChange(item: Item, old: Item | undefined, ctx: VerdictContext): { r: number; parts: string[] } | undefined {
  const b = ctx.stageBuild?.mainSkill ? ctx.stageBuild : ctx.character;
  if (!b?.mainSkill || !ctx.skillTags) return undefined;
  const k = new Set(buildKeywords(b, ctx));
  if (k.has("minion")) return undefined;
  const sum = (x: Item | undefined) => {
    let inc = 0;
    let extra = 0;
    const lines: string[] = [];
    for (const m of x?.mods ?? []) {
      const t = lc(m);
      if (SKILL_DAMAGE.some(([re, ok]) => { const r = re.exec(t); return !!r && ok(k, r); })) inc += m.values[0] ?? 0;
      else if (EXTRA_DAMAGE.test(t)) extra += m.values[0] ?? 0;
      else continue;
      lines.push(m.text);
    }
    return { inc, extra, lines };
  };
  const n = sum(item);
  const o = sum(old);
  if (!n.lines.length && !o.lines.length) return undefined;
  const r = ((100 + BASE_INC + n.inc) / (100 + BASE_INC + o.inc)) * ((100 + n.extra) / (100 + o.extra));
  const gone = o.lines.filter((l) => !n.lines.includes(l));
  const parts = [...n.lines.filter((l) => !o.lines.includes(l)), ...gone.map((l) => `loses ${l}`)];
  return { r, parts: parts.length ? [`for ${b.mainSkill}: ${parts.join(", ")}`] : [] };
}

const LEVEL_MOD = /^# to Level of all (?:(.*) )?Skills$/;
/** Does a "+# to Level of all ... Skills" mod reach this skill: by name, by its tags, or because it says all skills? */
function reachesSkill(m: Mod, skill: string, ctx: VerdictContext): boolean {
  const kind = LEVEL_MOD.exec(m.template)?.[1];
  if (!kind || kind === skill) return true;
  const tags = ctx.skillTags?.(skill) ?? [];
  return kind.toLowerCase().split(" ").every((w) => (w === "elemental" ? ELEMENTAL.some((e) => tags.includes(e)) : tags.includes(w)));
}
/** Skill levels an item adds to the build's main skill (all of them while the skill or its tags are unknown). */
function mainLevels(item: Item | undefined, ctx: VerdictContext): number {
  const skill = ctx.stageBuild?.mainSkill ?? ctx.character?.mainSkill;
  return (item?.mods ?? []).reduce((s, m) => s + (LEVEL_MOD.test(m.template) && (!skill || !ctx.skillTags?.(skill) || reachesSkill(m, skill, ctx)) ? (m.values[0] ?? 0) : 0), 0);
}
/** Points per skill level when the skill's own numbers are unknown: about what one level gives a spell. */
const LEVEL_POINTS = 8;
/**
 * Damage the main skill gains from n more levels, as a ratio, from its gem level in the character's build.
 * shortcut: levels from the other gear aren't added to the gem level; each level is worth about the same there.
 */
function levelDamage(n: number, ctx: VerdictContext): { r: number; skill: string } | undefined {
  const skill = ctx.stageBuild?.mainSkill ?? ctx.character?.mainSkill;
  const have = Math.max(0, ...(ctx.character?.skills ?? []).flatMap((g) => g.gems.filter((x) => x.name === skill && x.enabled).map((x) => x.level)));
  const now = skill && have ? ctx.skillDamage?.(skill, have) : undefined;
  return skill && now ? { r: ctx.skillDamage!(skill, have + n)! / now, skill } : undefined;
}

/** A full roll of a weight-1 rule mod, on itemValue's scale (a top life roll is worth about 18). */
const RULE_UNIT = 6;
const WEAPON_LOCAL = [/^adds # to # (physical|fire|cold|lightning|chaos) damage$/, /^#% increased physical damage$/, /^#% increased attack speed$/, /^#% to critical hit chance$/, /^#% increased critical hit chance$/, /^#% to critical damage bonus$/];
const FLAT_DEF = /^# to (armour|evasion rating|maximum energy shield)$/;
const LOCAL_DEF = /^#% increased (armour|evasion rating|energy shield|maximum energy shield|armour and evasion|armour and energy shield|evasion and energy shield|armour, evasion and energy shield)$/;
const ATTACK_GEAR = [/^adds # to # (physical|fire|cold|lightning|chaos) damage to attacks$/, /^#% increased attack speed$/, /^#% increased critical hit chance( for attacks)?$/, /^#% increased critical damage bonus( for attack damage)?$/];
const SPELL_POWER = /^#% (increased spell damage|increased cast speed|more spell damage)$/;

/**
 * Every mod the specific models above don't count (stats, weapon DPS, defences, attack gear, spell power, skill
 * damage), valued by the shared rule table (modRules.ts) for this build, scaled by how high it rolled.
 */
function ruleMods(item: Item | undefined, ctx: VerdictContext, cls?: string): { m: Mod; v: number }[] {
  const b = ctx.stageBuild?.mainSkill ? ctx.stageBuild : ctx.character;
  if (!item || !b) return [];
  const k = new Set(buildKeywords(b, ctx));
  const weapon = !!ctx.weaponBase?.(item.baseType);
  const armour = !!ctx.defenceBase?.(item.baseType);
  const caster = !!cls && CASTER.test(cls) && !weapon;
  const atk = !weapon && !!attackHit(ctx);
  const dmg = !!b.mainSkill && !!ctx.skillTags && !k.has("minion");
  const out: { m: Mod; v: number }[] = [];
  for (const m of item.mods) {
    if (Object.keys(modContributions(m)).length) continue;
    const t = lc(m);
    if ((weapon && WEAPON_LOCAL.some((r) => r.test(t))) || FLAT_DEF.test(t) || (armour && LOCAL_DEF.test(t))) continue;
    if ((atk && ATTACK_GEAR.some((r) => r.test(t))) || (caster && SPELL_POWER.test(t))) continue;
    if (dmg && (SKILL_DAMAGE.some(([r]) => r.test(t)) || EXTRA_DAMAGE.test(t))) continue;
    const w = modRuleWeight(m.template, k);
    if (!w) continue;
    const max = ctx.modMax?.(m.template);
    const val = m.values[0];
    // A roll against the mod's best roll; "reduced" lines have negative values, so they flip the weight's sign.
    const frac = val === undefined ? 1 : max ? Math.max(-1.5, Math.min(1.5, val / max)) : Math.sign(val) || 1;
    // Physical damage the skill turns into another type isn't leeched as physical.
    const left = /^leech(es)? #% of physical/.test(t) && b.mainSkill ? 1 - (ctx.skillConvert?.(b.mainSkill) ?? 0) / 100 : 1;
    out.push({ m, v: RULE_UNIT * w * frac * left });
  }
  return out;
}

const ADDED_ATTACK = /^adds # to # (physical|fire|cold|lightning|chaos) damage to attacks$/;
/** What gear other than the weapon adds to attacks (gloves, rings, amulets, quivers): flat damage per element, attack speed, crit. */
function attackMods(item: Item | undefined, ctx: VerdictContext) {
  const out = { flat: {} as Record<string, [number, number]>, speed: 0, critChance: 0, critBonus: 0 };
  if (!item || ctx.weaponBase?.(item.baseType)) return out; // a weapon's own speed and crit are local: weaponDps counts them
  for (const m of item.mods) {
    const t = lc(m);
    const a = ADDED_ATTACK.exec(t);
    const [lo = 0, hi = lo] = m.values;
    if (a) out.flat[a[1]] = [(out.flat[a[1]]?.[0] ?? 0) + lo, (out.flat[a[1]]?.[1] ?? 0) + hi];
    else if (t === "#% increased attack speed") out.speed += lo;
    else if (/^#% increased critical hit chance( for attacks)?$/.test(t)) out.critChance += lo;
    else if (/^#% increased critical damage bonus( for attack damage)?$/.test(t)) out.critBonus += lo;
  }
  return out;
}

/**
 * Attack damage of the new item against the old, as a ratio, with the changes in words ("cold 5–10 vs 4–8", "attack speed 0% vs 7%").
 * Attack builds only. shortcut: crit uses the weapon's base crit and PoE2's +100% base bonus, no other crit sources; accuracy isn't counted.
 */
function attackChange(item: Item, old: Item | undefined, ctx: VerdictContext): { r: number; parts: string[] } | undefined {
  const hit = attackHit(ctx);
  if (!hit) return undefined;
  const w = ctx.character?.items["Weapon 1"];
  const baseCrit = ((w && ctx.weaponBase?.(w.baseType)?.[5]) || 5) / 100;
  const n = attackMods(item, ctx);
  const o = attackMods(old, ctx);
  const avg = (f: Record<string, [number, number]>) => Object.values(f).reduce((s, [lo, hi]) => s + (lo + hi) / 2, 0);
  const mult = (x: typeof n) => (1 + avg(x.flat) / hit) * (1 + x.speed / 100) * (1 + baseCrit * (1 + x.critChance / 100) * (1 + x.critBonus / 100));
  const parts: string[] = [];
  const range = (v?: [number, number]) => (v ? `${v[0]}–${v[1]}` : "none");
  for (const el of new Set([...Object.keys(n.flat), ...Object.keys(o.flat)]))
    if (range(n.flat[el]) !== range(o.flat[el])) parts.push(`${el} ${range(n.flat[el])} vs ${range(o.flat[el])}`);
  if (n.speed !== o.speed) parts.push(`attack speed ${n.speed}% vs ${o.speed}%`);
  if (n.critChance !== o.critChance) parts.push(`crit chance +${n.critChance}% vs +${o.critChance}%`);
  if (n.critBonus !== o.critBonus) parts.push(`crit damage +${n.critBonus}% vs +${o.critBonus}%`);
  return { r: mult(n) / mult(o), parts };
}
/** Average hit of the character's weapon, for attack builds only (undefined for spells or without a known weapon). */
function attackHit(ctx: VerdictContext): number | undefined {
  const ch = ctx.character;
  const skill = ctx.stageBuild?.mainSkill ?? ch?.mainSkill;
  if (ctx.skillWeapons && !(skill && ctx.skillWeapons(skill)?.length)) return undefined;
  const w = ch?.items["Weapon 1"];
  const b = w && ctx.weaponBase?.(w.baseType);
  const dps = b ? weaponDps(w, b) : undefined;
  // shortcut: DPS / base attack speed still includes crit and attack speed mods, so the % is a little low; fine for ranking.
  return dps && b?.[4] ? dps / b[4] : undefined;
}

function baseReasons(item: Item, old: Item | undefined, ctx: VerdictContext, cls?: string): { w: number; line: string }[] {
  const out: { w: number; line: string }[] = [];
  const wb = ctx.weaponBase;
  const dps = wb && dpsReason(weaponDps(item, wb(item.baseType)), old && weaponDps(old, wb(old.baseType)));
  if (dps) out.push(dps);
  if (cls && CASTER.test(cls) && !wb?.(item.baseType)) {
    const pct = Math.round((spellPower(item) / spellPower(old) - 1) * 100);
    if (pct) out.push({ w: Math.abs(pct) * 3, line: `${pct > 0 ? "+" : "-"} ${Math.abs(pct)}% ${pct > 0 ? "more" : "less"} spell damage and cast speed` });
  }
  const db = ctx.defenceBase;
  const nb = db?.(item.baseType);
  const ob = old && db?.(old.baseType);
  {
    const n = nb ? itemDefences(item, nb) : looseDefences(item);
    const o = ob && old ? itemDefences(old, ob) : looseDefences(old);
    const tot = charDefences(ctx);
    for (const k of DEF_KEYS) {
      const d = n[k] - o[k];
      if (Math.abs(d) < 1) continue;
      out.push({ w: Math.abs(defScore(n[k], o[k], tot?.[k], ctx.character?.level)) * 3, line: d > 0 ? `+ adds ${d} ${DEF_LABEL[k]}` : `- loses ${-d} ${DEF_LABEL[k]}` });
    }
  }
  const atk = attackChange(item, old, ctx);
  if (atk?.parts.length) {
    const pct = Math.round((atk.r - 1) * 100);
    const sum = pct ? `~${Math.abs(pct)}% ${pct > 0 ? "more" : "less"} attack damage` : "about the same attack damage";
    out.push({ w: Math.abs(60 * Math.log(atk.r)) * 3, line: `${atk.r >= 1 ? "+" : "-"} ${sum}: ${atk.parts.join(", ")}` });
  }
  const was = new Set((old?.mods ?? []).map((m) => m.text));
  const now = new Set(item.mods.map((m) => m.text));
  for (const { m, v } of ruleMods(item, ctx, cls)) if (!was.has(m.text) && Math.abs(v) >= 1) out.push({ w: Math.abs(v) * 2, line: `${v > 0 ? "+" : "-"} ${m.text}` });
  for (const { m, v } of ruleMods(old, ctx, cls)) if (!now.has(m.text) && Math.abs(v) >= 1) out.push({ w: Math.abs(v) * 2, line: `${v > 0 ? "- loses" : "+ drops"} ${m.text}` });
  const dmg = damageChange(item, old, ctx);
  if (dmg?.parts.length) {
    const pct = Math.round((dmg.r - 1) * 100);
    const sum = pct ? `~${Math.abs(pct)}% ${pct > 0 ? "more" : "less"} damage` : "about the same damage";
    out.push({ w: Math.abs(60 * Math.log(dmg.r)) * 3, line: `${dmg.r >= 1 ? "+" : "-"} ${sum} ${dmg.parts.join(", ")}` });
  }
  return out;
}

/** Mod stats, without the energy shield of armour pieces (counted with their defences) and levels of skills the build's main skill isn't. */
function contributions(item: Item | undefined, ctx: VerdictContext) {
  const c = itemContributions(item);
  if (item && ctx.defenceBase?.(item.baseType)) delete c.energyShield;
  if (c.skillLevels !== undefined) c.skillLevels = mainLevels(item, ctx);
  return c;
}

/** Score for a weapon DPS change, on the same scale as itemValue: +10% DPS is about +45 life. */
function dpsScore(newDps: number | undefined, oldDps: number | undefined): number {
  if (!newDps) return 0;
  if (!oldDps) return 20; // a weapon where there was none (or a caster weapon)
  return 60 * Math.log(newDps / oldDps);
}

function dpsReason(newDps: number | undefined, oldDps: number | undefined): { w: number; line: string } | undefined {
  if (!newDps || !oldDps) return newDps ? { w: 99, line: `+ weapon DPS ${newDps.toFixed(1)}` } : undefined;
  const pct = Math.round((newDps / oldDps - 1) * 100);
  if (pct === 0) return undefined;
  const line = `${pct > 0 ? "+" : "-"} ${Math.abs(pct)}% ${pct > 0 ? "more" : "less"} weapon DPS (${newDps.toFixed(1)} vs ${oldDps.toFixed(1)})`;
  return { w: Math.abs(pct) * 3, line };
}

const RES_KEYS: StatKey[] = ["fireRes", "coldRes", "lightningRes"];
/** Extra weight for a stat the guide's item in that slot also has. */
const GUIDE_STAT = 1.5;

/** "- takes fire res under the cap (75% → 68%)" for each resistance the swap drops below its target (cap, or the guide stage's own value). */
function resDrops(item: Item, old: Item | undefined, ch: Build, gd: Build | undefined, cap: number, ctx: VerdictContext): string[] {
  const a = itemContributions(item);
  const b = itemContributions(old);
  const out: string[] = [];
  for (const k of RES_KEYS) {
    const now = uncapped(ch, k, ctx);
    if (now === undefined) continue;
    const after = now - (b[k] ?? 0) + (a[k] ?? 0);
    const guide = gd?.stats[k as "fireRes"];
    const target = guide !== undefined ? Math.min(cap, guide) : cap;
    if (now >= target && after < target) out.push(`- takes ${STAT_LABEL[k]} under ${target === cap ? "the cap" : "the guide's"} (${Math.min(now, cap)}% → ${after}%): make it up on another item`);
  }
  return out;
}

/** Uncapped resistance when PoB saved the overcap, else the capped value. */
/** The character's resistance including overcap, with the campaign penalty applied; undefined when unknown. */
function uncapped(ch: Build, k: StatKey, ctx: VerdictContext): number | undefined {
  const v = ch.stats[k as "fireRes"];
  if (v === undefined || ctx.resShift === null) return undefined;
  return v + (ch.stats[`${k}OverCap` as "fireResOverCap"] ?? 0) + (ctx.resShift ?? 0);
}

/** Score per point of each stat; life is 0.12, so 1% resistance (0.5) is worth about 4 life. */
const VALUE_WEIGHT: Partial<Record<StatKey, number>> = {
  life: 0.12, energyShield: 0.08, mana: 0.03, spirit: 0.3, movementSpeed: 1.5, lifePct: 1, esPct: 1,
  strength: 0.1, dexterity: 0.1, intelligence: 0.1,
  lifeRegen: 0.6, lifeOnHit: 0.4, lifeOnKill: 0.2, manaOnKill: 0.1, thorns: 0.05, rarityPct: 0.1,
};

/** Value of an item for this character: weighted stats, resistances only count up to the cap. */
function itemValue(item: Item | undefined, ch: Build | undefined, target: Item | undefined, cap: number, without: Item | undefined, ctx: VerdictContext): number {
  if (!item) return 0;
  const c = contributions(item, ctx);
  const base = itemContributions(without);
  const guideStats = itemContributions(target);
  let v = 0;
  for (const [k, val] of Object.entries(c) as [StatKey, number][]) {
    let useful = val;
    if (RES_KEYS.includes(k) && ch && uncapped(ch, k, ctx) !== undefined) {
      // Resist the character would have without the currently equipped item.
      const others = (uncapped(ch, k, ctx) ?? 0) - (base[k] ?? 0);
      useful = Math.max(0, Math.min(val, cap - others));
      v += (val - useful) * 0.1; // overcap is worth a little
    }
    // Stats the guide's item for this slot has count half again as much: the guide built around them. A .build guide names
    // them without a number (0 here).
    const guide = k === "skillLevels" ? target?.mods.some((t) => item.mods.some((m) => LEVEL_MOD.test(m.template) && sameStat(t, m))) : k in guideStats;
    const lv = k === "skillLevels" ? levelDamage(val, ctx) : undefined;
    const points = k === "skillLevels" ? (lv ? 60 * Math.log(lv.r) : val * LEVEL_POINTS) : useful * (VALUE_WEIGHT[k] ?? 0.5); // resistances: 0.5
    v += points * (guide ? GUIDE_STAT : 1);
  }
  // Mods the guide target wants that have no stat mapping: flat bonus per match, once (a rune and a mod can be the same line).
  const seen = new Set<string>();
  for (const t of target?.mods ?? []) {
    if (seen.has(t.template) || Object.keys(modContributions(t)).length) continue;
    seen.add(t.template);
    const m = item.mods.find((x) => !Object.keys(modContributions(x)).length && sameStat(t, x));
    if (m) v += 6 * modWeight(m);
  }
  if (target?.rarity === "Unique" && item.name === target.name) v += 50;
  return v;
}

function diffReasons(newItem: Item, old: Item | undefined, ch: Build | undefined, target: Item | undefined, cap: number, ctx: VerdictContext, cls?: string, max = 4): string[] {
  const a = contributions(newItem, ctx);
  const b = contributions(old, ctx);
  const keys = new Set([...Object.keys(a), ...Object.keys(b)] as StatKey[]);
  const out: { w: number; line: string }[] = [];
  for (const k of keys) {
    const d = (a[k] ?? 0) - (b[k] ?? 0);
    if (Math.abs(d) < (k === "lifeRegen" ? 0.1 : 1)) continue;
    const num = (x: number) => (k === "lifeRegen" ? x.toFixed(1) : String(Math.round(x)));
    const pct = k.endsWith("Res") || k.endsWith("Pct") || k === "movementSpeed" ? "%" : "";
    let note = "";
    if (RES_KEYS.includes(k) && ch && uncapped(ch, k, ctx) !== undefined) {
      const after = (uncapped(ch, k, ctx) ?? 0) + d;
      if (d > 0 && (uncapped(ch, k, ctx) ?? 0) < cap) note = after >= cap ? ", cap reached" : `, still ${Math.round(cap - after)}% under cap`;
      if (d < 0) note = after >= cap ? " (still capped)" : ` (${Math.round(cap - after)}% under cap after)`;
      if (d > 0 && !note) note = " (already capped)";
    }
    if (k === "life" && target) {
      const tl = itemContributions(target).life;
      if (tl) note = ` (guide target ${tl}+)`;
    }
    if (k === "skillLevels") {
      const lv = levelDamage(a[k] ?? 0, ctx);
      const pct = lv && Math.round((lv.r / levelDamage(b[k] ?? 0, ctx)!.r - 1) * 100);
      if (lv && pct) note = ` (~${Math.abs(pct)}% ${pct > 0 ? "more" : "less"} ${lv.skill} damage)`;
    }
    const label = k === "skillLevels" && Math.abs(d) === 1 ? "skill level" : STAT_LABEL[k];
    // Both items have the stat (e.g. all-res vs a cold ring): show both totals, so a net "-26% cold" is traceable.
    const vs = a[k] && b[k] ? `${num(a[k]!)}${pct} vs your ${num(b[k]!)}${pct}` : "";
    const both = !vs ? note : note.startsWith(" (") ? ` (${vs}, ${note.slice(2)}` : ` (${vs})${note}`;
    if (d > 0) {
      const verb = RES_KEYS.includes(k) && note.includes("cap") && !note.includes("already") ? `fills ${label} gap (+${num(d)}${pct}${note})` : `adds ${num(d)}${pct} ${label}${both}`;
      out.push({ w: Math.abs(d) * (STAT_WEIGHT_REASON[k] ?? 0.5), line: `+ ${verb}` });
    } else {
      out.push({ w: Math.abs(d) * (STAT_WEIGHT_REASON[k] ?? 0.5), line: `- loses ${num(-d)}${pct} ${label}${both}` });
    }
  }
  out.push(...baseReasons(newItem, old, ctx, cls));
  out.sort((x, y) => y.w - x.w);
  return out.slice(0, max).map((o) => o.line);
}

const STAT_WEIGHT_REASON: Partial<Record<StatKey, number>> = {
  life: 0.3, energyShield: 0.2, fireRes: 1, coldRes: 1, lightningRes: 1, chaosRes: 0.5, movementSpeed: 3, skillLevels: 10, spirit: 0.5,
  lifeRegen: 2, lifeOnHit: 1, lifeOnKill: 0.5, manaOnKill: 0.3, thorns: 0.2, rarityPct: 0.3,
};

/** Gives an Equip / Sell / Craft base / Keep verdict, or Salvage / Disenchant / Vendor for an item nobody needs. */
/** "Needs 40 strength, you have 22" when the character can't wear the item yet (the old item's attributes are lost on swap). */
function attrShort(item: Item, old: Item | undefined, ch: Build | undefined): string | undefined {
  if (!ch || !item.requires) return undefined;
  const lost = itemContributions(old);
  for (const a of ["strength", "dexterity", "intelligence"] as const) {
    const need = item.requires[a];
    const now = ch.stats[a];
    if (need === undefined || now === undefined) continue;
    const have = now - (lost[a] ?? 0);
    if (have < need) return `- needs ${need} ${a}, you'd have ${have}: get ${need - have} more first`;
  }
  return undefined;
}

/** The worn item without its runes when the new one has none yet but can take them: you'd put the same runes in. Else undefined. */
function withoutRunes(item: Item, old: Item | undefined): Item | undefined {
  const isRune = (m: Mod) => m.kind === "rune";
  if (!old?.mods.some(isRune) || item.mods.some(isRune) || (item.corrupted && !item.sockets)) return undefined;
  return { ...old, mods: old.mods.filter((m) => !isRune(m)) };
}

export function itemVerdict(item: Item, ctx: VerdictContext): Verdict {
  const t: Thresholds = { ...DEFAULT_THRESHOLDS, ...ctx.thresholds };
  const ch = ctx.character;
  const gd = ctx.stageBuild;
  const price =
    item.rarity === "Unique" && item.name
      ? ctx.prices?.uniques[item.name]
      : item.rarity === "Currency"
        ? ctx.prices?.currency[item.baseType]
        : undefined;
  const stack = parseInt((item.properties["Stack Size"] ?? "1").split("/")[0].replace(/\D/g, ""), 10) || 1;
  const totalPrice = price !== undefined ? price * (item.rarity === "Currency" ? stack : 1) : undefined;

  // Currency is crafting material and money: never vendor it. Surplus goes to the Currency Exchange.
  if (item.rarity === "Currency" && !slotsForItem(item, ctx.baseClass).length) {
    const worth = totalPrice !== undefined ? `Worth about ${formatEx(totalPrice, ctx.prices?.exPerDivine)}${stack > 1 ? ` for ${stack}` : ""} (poe.ninja).` : `No price known${ctx.prices ? "" : " (offline)"}.`;
    return {
      verdict: "Keep",
      headline: totalPrice !== undefined ? `KEEP: ~${formatEx(totalPrice, ctx.prices?.exPerDivine)}` : "KEEP",
      reasons: [`Crafting currency: the Crafting tab plans with it. ${worth}`, "Trade surplus at the Currency Exchange; a vendor pays almost nothing for it."],
      priceEx: totalPrice,
    };
  }
  // A skill gem the guide (or your build) uses is worth keeping: as a spare, or to level up while the other is in use.
  if (item.rarity === "Gem") {
    const name = item.name ?? item.baseType;
    const level = (b: Build | undefined) => Math.max(0, ...(b?.skills.flatMap((g) => g.gems.filter((x) => x.name === name).map((x) => x.level)) ?? []));
    const inGuide = level(gd) > 0;
    const yours = level(ch);
    if (inGuide || yours) {
      const lv = Number(item.properties.Level?.match(/\d+/)?.[0]) || undefined;
      const reasons = [`${inGuide ? "Your guide uses" : "Your build uses"} ${name}${lv ? ` (this one is level ${lv})` : ""}`];
      if (lv && yours) reasons.push(lv > yours ? `+ higher than yours (level ${yours}): swap it in` : `Yours is level ${yours}: keep it as a spare or for a second setup`);
      else if (!yours) reasons.push("+ you don't have it yet: socket it when the guide stage adds it");
      return { verdict: "Keep", headline: lv && yours && lv > yours ? "KEEP: higher level" : "KEEP: guide skill", reasons, priceEx: totalPrice };
    }
  }
  if (item.rarity === "Currency" || item.rarity === "Gem" || item.rarity === "Other") {
    const slots0 = slotsForItem(item, ctx.baseClass);
    if (!slots0.length) {
      if (totalPrice !== undefined && totalPrice >= t.sellMinEx)
        return { verdict: "Sell", headline: `SELL: ~${formatEx(totalPrice, ctx.prices?.exPerDivine)}`, reasons: [`${item.baseType}${stack > 1 ? ` x${stack}` : ""} is worth about ${formatEx(totalPrice, ctx.prices?.exPerDivine)} (poe.ninja)`], priceEx: totalPrice };
      if (totalPrice !== undefined)
        return { verdict: "Keep", headline: "KEEP: low value", reasons: [`Worth about ${formatEx(totalPrice, ctx.prices?.exPerDivine)}, under your sell threshold of ${formatEx(t.sellMinEx)}: use it or keep it`], priceEx: totalPrice };
      return { verdict: "Sell", headline: "SELL OR KEEP", reasons: [`Not gear; no price known${ctx.prices ? "" : " (offline)"}. Check its value before vendoring.`] };
    }
  }

  // Jewels go in passive tree sockets, not gear slots.
  if (/Jewel/i.test(item.itemClass ?? "")) return jewelVerdict(item, ctx, t, totalPrice);

  const slots = slotsForItem(item, ctx.baseClass);
  const reqNote = ch && item.requiredLevel && item.requiredLevel > Math.max(ch.level, 0) ? `Requires level ${item.requiredLevel} (you are ${ch.level})` : undefined;

  // Pick the slot to compare: the one where the new item gains the most.
  let best: { slot: string; gain: number; newV: number; oldV: number } | undefined;
  for (const slot of slots) {
    const worn = ch?.items[slot];
    const old = withoutRunes(item, worn) ?? worn;
    const target = gd?.items[slot];
    const oldV = itemValue(old, ch, target, t.resCap, worn, ctx);
    const newV = itemValue(item, ch, target, t.resCap, worn, ctx);
    const gain = newV - oldV + baseScore(item, old, ctx, ctx.baseClass, slot);
    if (!best || gain > best.gain) best = { slot, gain, newV, oldV };
  }
  // Flasks and charms have their own numbers (recovery, uses, which ailment): judged apart from gear stats.
  const kind = ctx.baseClass ?? item.itemClass ?? "";
  const fk = !ctx.flaskBase || item.unidentified ? undefined : /Flask/.test(kind) ? judgeFlask(item, ch, gd, ctx.flaskBase) : /Charm/.test(kind) ? judgeCharm(item, ch, gd, ctx.flaskBase) : undefined;
  if (fk) best = { slot: fk.slot, gain: fk.gain, newV: 0, oldV: 0 };

  const guideBaseSlot = gd ? Object.entries(gd.items).find(([, it]) => it.rarity !== "Unique" && it.baseType === item.baseType)?.[0] : undefined;

  if (item.unidentified) {
    if (guideBaseSlot && (item.itemLevel ?? 0) >= t.craftBaseMinItemLevel)
      return { verdict: "Craft base", slot: guideBaseSlot, headline: `CRAFT BASE: ${guideBaseSlot}`, reasons: [`${item.baseType} is the guide's base for ${guideBaseSlot}`, `Item level ${item.itemLevel}; identify it first, it may already be good`] };
    if (totalPrice !== undefined && totalPrice >= t.sellMinEx)
      return { verdict: "Sell", headline: `SELL: ~${formatEx(totalPrice, ctx.prices?.exPerDivine)}`, reasons: [`${item.name ?? item.baseType} sells for about ${formatEx(totalPrice, ctx.prices?.exPerDivine)} (poe.ninja)`], priceEx: totalPrice };
    const d = disposal(item);
    return { verdict: d.verdict, headline: "IDENTIFY, THEN DECIDE", reasons: ["Unidentified: mods unknown. Identify it and copy it again for a real verdict.", `If you don't want to identify it: ${d.note[0].toLowerCase()}${d.note.slice(1)}`] };
  }

  const wrong = wrongWeapon(item, ctx);
  const worn = best && ch?.items[best.slot];
  const bare = fk ? undefined : withoutRunes(item, worn);
  const runeNote = bare ? [`Compared without the runes in your ${worn!.name ?? worn!.baseType}: this one needs ${item.sockets ? "the same runes" : "a socket (Artificer's Orb) and the same runes"}`] : [];
  // How much better an item must be to count as an upgrade; as close the other way, it is worth keeping.
  const margin = Math.max(2, (best?.oldV ?? 0) * 0.05);
  if (fk && ch && fk.gain > 2) return { verdict: "Equip", slot: fk.slot, headline: `UPGRADE: ${fk.slot}`, reasons: reqNote ? [...fk.reasons, reqNote] : fk.reasons, priceEx: totalPrice };
  if (best && ch && !wrong && !fk && best.gain > margin) {
    const old = ch.items[best.slot];
    const target = gd?.items[best.slot];
    const reasons = diffReasons(item, bare ?? old, ch, target, t.resCap, ctx, ctx.baseClass);
    if (target?.rarity === "Unique" && item.name === target.name) reasons.unshift(`+ guide target unique for ${best.slot}`);
    if (!old) reasons.unshift(`+ fills an empty ${best.slot} slot`);
    reasons.unshift(...resDrops(item, old, ch, gd, t.resCap, ctx));
    const g = guideDefTypes(best.slot, ctx);
    const types = defTypes(item.baseType, ctx);
    const names = (ks: Iterable<keyof Defences>) => [...ks].map((k) => DEF_LABEL[k]).join("/");
    if (g && types?.length && !types.some((k) => g.has(k))) reasons.unshift(`Not the guide's base (${names(types)} instead of ${names(g)}), but its mods outweigh that`);
    else if (target && target.rarity !== "Unique" && target.baseType === item.baseType) reasons.unshift(`+ guide base (${item.baseType})`);
    reasons.push(...runeNote);
    reasons.unshift(...otherSkillsCant(item, ctx));
    const short = reqNote ?? attrShort(item, old, ch);
    if (short) return { verdict: "Equip", slot: best.slot, headline: `UPGRADE LATER: ${best.slot}`, reasons: [short, ...reasons], priceEx: totalPrice };
    return { verdict: "Equip", slot: best.slot, headline: `UPGRADE: ${best.slot}`, reasons: reasons.length ? reasons : ["+ better for your build overall"], priceEx: totalPrice };
  }

  const reasons: string[] = wrong ? [wrong] : [];
  if (wrong) {
    // A weapon your skill can't use is never an upgrade, whatever its DPS.
  } else if (fk && ch) {
    const old = ch.items[fk.slot];
    reasons.push(`Not an upgrade over your ${fk.slot}${old ? ` (${old.name ?? old.baseType})` : ""}`, ...fk.reasons.filter((l) => l.startsWith("-")).slice(0, 2));
  } else if (best && ch) {
    const old = ch.items[best.slot];
    // The two biggest losses, then the two biggest gains, so it shows what was weighed against them.
    const all = diffReasons(item, bare ?? old, ch, gd?.items[best.slot], t.resCap, ctx, ctx.baseClass, 99);
    const diff = [...all.filter((l) => l.startsWith("-")).slice(0, 2), ...all.filter((l) => l.startsWith("+")).slice(0, 2)];
    reasons.push(`Not an upgrade over your ${best.slot}${old ? ` (${old.name ?? old.baseType})` : ""}`);
    reasons.push(...diff, ...runeNote);
  } else if (!ch) {
    reasons.push("No character loaded: copy your PoB code to compare");
  }

  if (totalPrice !== undefined && totalPrice >= t.sellMinEx) {
    return { verdict: "Sell", slot: best?.slot, headline: `SELL: ~${formatEx(totalPrice, ctx.prices?.exPerDivine)}`, reasons: [...reasons, `${item.name} sells for about ${formatEx(totalPrice, ctx.prices?.exPerDivine)} (poe.ninja)`], priceEx: totalPrice };
  }

  const valuable = item.mods.filter((m) => m.kind !== "implicit" && m.kind !== "rune" && modWeight(m) >= 1);
  if (item.rarity === "Rare" && valuable.length >= 3) {
    return { verdict: "Sell", slot: best?.slot, headline: "SELL: price-check it", reasons: [...reasons, `${valuable.length} sought-after mods (life, res, speed, skill levels); may sell on trade`] };
  }

  if (guideBaseSlot && (item.itemLevel ?? 0) >= t.craftBaseMinItemLevel && (item.rarity === "Normal" || item.rarity === "Magic" || !item.corrupted)) {
    if (!item.corrupted)
      return { verdict: "Craft base", slot: guideBaseSlot, headline: `CRAFT BASE: ${guideBaseSlot}`, reasons: [`${item.baseType} is the guide's base for ${guideBaseSlot}`, `Item level ${item.itemLevel} (min ${t.craftBaseMinItemLevel})`, ...reasons.slice(0, 1)] };
  }

  const start = craftStart(item, best?.slot, ctx, t);
  if (start) return { verdict: "Craft base", slot: start.slot, headline: `CRAFT BASE: ${start.slot}`, reasons: [...start.reasons, ...reasons.slice(0, 1)] };

  if (best && worn && !wrong && !fk && best.gain > -margin && item.rarity !== "Normal") {
    return { verdict: "Keep", slot: best.slot, headline: `KEEP: close to your ${best.slot}`, reasons: [`About as good as your ${best.slot} (${worn.name ?? worn.baseType})`, ...reasons.slice(1), ...(reqNote ? [reqNote] : [])], priceEx: totalPrice };
  }

  if (totalPrice !== undefined) reasons.push(`Worth about ${formatEx(totalPrice, ctx.prices?.exPerDivine)} (under your sell threshold)`);
  const d = disposal(item);
  return { verdict: d.verdict, slot: best?.slot, headline: d.verdict.toUpperCase(), reasons: [...reasons, d.note] };
}

/** A copied jewel against the build's jewel target and the jewels the character has socketed. */
function jewelVerdict(item: Item, ctx: VerdictContext, t: Thresholds, price: number | undefined): Verdict {
  const j = ctx.jewel;
  const name = item.name ?? item.baseType;
  if (item.rarity === "Unique" && item.name && j?.uniques.includes(item.name))
    return { verdict: "Equip", headline: "EQUIP: your guide's jewel", reasons: [`Your guide socketed ${item.name} in its passive tree`], priceEx: price };
  if (price !== undefined && price >= t.sellMinEx)
    return { verdict: "Sell", headline: `SELL: ~${formatEx(price, ctx.prices?.exPerDivine)}`, reasons: [`${name} sells for about ${formatEx(price, ctx.prices?.exPerDivine)} (poe.ninja)`], priceEx: price };
  if (item.rarity === "Unique")
    return price !== undefined
      ? { verdict: "Disenchant", headline: "DISENCHANT", reasons: [`Worth about ${formatEx(price, ctx.prices?.exPerDivine)} (under your sell threshold) and your guide doesn't use it`, disposal(item).note], priceEx: price }
      : { verdict: "Keep", headline: "KEEP: price-check it", reasons: ["Unique jewel with no known price: check it on trade before you vendor it"] };
  // shortcut: Time-Lost jewels add mods to the passives around their socket; judging that needs the socket's surroundings. Later: tree map radius.
  if (/^Time-Lost/.test(item.baseType))
    return { verdict: "Keep", headline: "KEEP: Time-Lost jewel", reasons: ["It changes the passives around its socket: compare it in Path of Building before you socket or sell it"] };
  if (!j) return { verdict: "Keep", headline: "KEEP: jewel", reasons: ["Load a character and guide to judge it: jewels go into jewel sockets on your passive tree"] };

  const score = jewelScore(item, j.weights);
  const hits = jewelHits(item, j.weights).map((h) => `+ ${h}`);
  const free = j.sockets - j.socketed.length;
  const plural = (n: number) => `${n} jewel socket${n === 1 ? "" : "s"}`;
  if (score > 0 && free > 0)
    return { verdict: "Equip", headline: "EQUIP: free jewel socket", reasons: [`You have ${plural(free)} with no jewel in ${free === 1 ? "it" : "them"}`, ...hits] };
  const worst = [...j.socketed].sort((a, b) => a.score - b.score)[0];
  // Points are modRules weights (PoB scale: 1 is about 10% more damage at a top roll).
  const pts = (n: number) => (Math.round(n * 10) / 10).toString();
  if (worst && score > worst.score + 0.3)
    return { verdict: "Equip", headline: "EQUIP: better jewel", reasons: [`Better for your build than ${worst.item.name ?? worst.item.baseType} (${pts(worst.score)} vs ${pts(score)} points)`, ...hits] };
  if (score >= 1 && j.sockets === 0)
    return { verdict: "Keep", headline: "KEEP: for your first jewel socket", reasons: [j.guideSockets ? `Your guide's tree for this stage has ${plural(j.guideSockets)}` : "Jewel sockets come later on the passive tree", ...hits] };

  const wanted = item.mods.filter((m) => m.kind === "explicit" && (j.weights[m.template] ?? 0) >= 2).length;
  const explicit = item.mods.filter((m) => m.kind === "explicit").length;
  if (!item.corrupted && item.baseType === j.base && (item.rarity === "Normal" || (item.rarity === "Magic" && wanted >= explicit - 1 && wanted > 0)))
    return { verdict: "Craft base", headline: `CRAFT BASE: ${j.base}`, reasons: [`${j.base} is the jewel colour with the most mods for your build`, ...hits] };
  if (item.rarity === "Rare" && explicit >= 3)
    return { verdict: "Sell", headline: "SELL: price-check it", reasons: [`Rare jewel with ${explicit} mods, ${hits.length ? "not better than yours" : "none for your build"}: it may sell on trade`, ...hits] };
  const d = disposal(item);
  return {
    verdict: d.verdict,
    headline: d.verdict.toUpperCase(),
    reasons: [hits.length ? "Not better than the jewels you have" : "None of its mods help your build", `Your build wants ${j.base === "Emerald" ? "an" : "a"} ${j.base} with ${j.wants.slice(0, 2).map((w) => w.text).join(" or ")}`, d.note],
  };
}
