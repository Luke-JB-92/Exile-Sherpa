// Crafting tab: the item's prefix/suffix slots with tiers, the mods the guide still wants placed in open slots,
// and the currency steps that get there. Rules from builds/research/crafting-1.0.md (PoE2 1.0), mod data from
// Path of Building (packages/data/generated/crafting.json). Pure: the app passes the data in.
import type { Item, Mod } from "./types.js";
import { makeMod, modContributions, type StatKey } from "./mods.js";
import { craftKind } from "./craft.js";

/** [affix P/S, affix name, mod level, group, stat lines with "(lo-hi)" ranges, base tags it rolls on] */
export type CraftModRow = [string, string, number, string, string[], string[]];
/** [name, item level it needs, guaranteed mod lines per item class] */
export type CraftEssenceRow = [string, number, Record<string, string[]>];
export interface CraftData {
  mods: CraftModRow[];
  essences: CraftEssenceRow[];
}
/** The base being crafted: PoB type ("Helmet"), subType and tags ("dex_armour", "helmet", ...). */
export interface CraftBase {
  type?: string;
  subType?: string;
  tags: string[];
}
export interface CraftWant {
  template?: string;
  stat?: StatKey;
  required: boolean;
}
export type CraftBudget = "cheap" | "safe" | "best";

export interface CraftSlot {
  affix: "prefix" | "suffix";
  state: "have" | "planned" | "open";
  text: string;
  /** Affix name ("Hale") and tier, 1 = best like the game; tiers = how many exist; best = best tier the item level allows. */
  name?: string;
  tier?: number;
  tiers?: number;
  best?: number;
  /** Step that fills a planned slot. */
  step?: number;
}
export interface CraftStep {
  currency: string;
  count: number;
  text: string;
  risk: "safe" | "gamble" | "risky";
}
export interface CraftPlan {
  maxPrefix: number;
  maxSuffix: number;
  prefixes: CraftSlot[];
  suffixes: CraftSlot[];
  steps: CraftStep[];
  /** Set when the item can't be crafted (corrupted, unique, ...). */
  blocked?: string;
  notes: string[];
}

interface Row {
  affix: "prefix" | "suffix";
  name: string;
  level: number;
  group: string;
  lines: { template: string; lo?: number; hi?: number }[];
  text: string;
  tags: Set<string>;
  stats: Set<StatKey>;
}

const RANGE = /\((-?[\d.]+)-(-?[\d.]+)\)/;
/** "(15-26)% increased X" -> "15–26% increased X" for display. */
const show = (t: string) => t.replace(/\((-?[\d.]+)-(-?[\d.]+)\)/g, "$1–$2");
const lowText = (t: string) => t.replace(/\((-?[\d.]+)-(-?[\d.]+)\)/g, "$1");
const line = (t: string) => {
  const m = RANGE.exec(t);
  const mod = makeMod(lowText(t), "explicit");
  const fixed = m ? undefined : mod.values[0];
  return { template: mod.template, lo: m ? Number(m[1]) : fixed, hi: m ? Number(m[2]) : fixed };
};
const cache = new WeakMap<CraftData, Row[]>();
function rows(data: CraftData): Row[] {
  let r = cache.get(data);
  if (!r) {
    r = data.mods.map(([a, name, level, group, texts, tags]) => ({
      affix: a === "P" ? "prefix" : "suffix",
      name,
      level,
      group,
      lines: texts.map(line),
      text: show(texts.join(", ")),
      tags: new Set(tags),
      stats: new Set(texts.flatMap((t) => Object.keys(modContributions(makeMod(lowText(t), "explicit"))) as StatKey[])),
    }));
    cache.set(data, r);
  }
  return r;
}
const fits = (r: Row, base: CraftBase) => base.tags.some((t) => r.tags.has(t));
/** All tiers of one mod family on this base, weakest first. */
function ladder(data: CraftData, base: CraftBase, r: Row): Row[] {
  return rows(data)
    .filter((x) => x.group === r.group && x.affix === r.affix && x.lines.length === r.lines.length && fits(x, base))
    .sort((a, b) => a.level - b.level);
}
function tierInfo(lad: Row[], hit: Row, ilvl: number) {
  const allowed = lad.filter((x) => x.level <= ilvl).length;
  return { tiers: lad.length, tier: lad.length - lad.indexOf(hit), best: allowed ? lad.length - allowed + 1 : undefined };
}

/** Finds the mod family and tier of an item mod (one line of it is enough). */
export function identifyMod(data: CraftData, base: CraftBase, mod: Mod, ilvl: number): (CraftSlot & { row?: string }) | undefined {
  const v = mod.values[0];
  const cands = rows(data).filter((r) => fits(r, base) && r.lines.some((l) => l.template === mod.template));
  if (!cands.length) return undefined;
  const hit =
    cands.find((r) => !mod.affix || r.affix === mod.affix ? r.lines.some((l) => l.template === mod.template && v !== undefined && l.lo !== undefined && v >= Math.min(l.lo, l.hi!) && v <= Math.max(l.lo, l.hi!)) : false) ??
    cands.find((r) => !mod.affix || r.affix === mod.affix) ??
    cands[0];
  const lad = ladder(data, base, hit);
  const t = tierInfo(lad, hit, ilvl);
  // The game's own tier (Ctrl+Alt+C) wins over the value lookup.
  return { affix: mod.affix ?? hit.affix, state: "have", text: mod.text, name: hit.name, ...t, tier: mod.tier ?? t.tier, row: hit.group };
}

/** Best roll of a wanted mod this base can get at its item level. */
function wantedRow(data: CraftData, base: CraftBase, w: CraftWant, ilvl: number): Row | undefined {
  const c = rows(data).filter(
    (r) => fits(r, base) && r.level <= ilvl && (w.template ? r.lines.some((l) => l.template === w.template) : w.stat ? r.stats.has(w.stat) : false),
  );
  // Prefer a plain one-line mod (not a hybrid), then the highest level.
  return c.sort((a, b) => a.lines.length - b.lines.length || b.level - a.level)[0];
}

function essenceKeys(base: CraftBase): string[] {
  const t = base.tags;
  return [
    base.type ?? "",
    base.subType ?? "",
    t.includes("buckler") ? "Buckler" : "",
    t.includes("targe") ? "Targe" : "",
    t.includes("crest") ? "CrestShield" : "",
    t.includes("str_shield") ? "TowerShield" : "",
    base.type === "Trap" ? "TrapTool" : "",
  ].filter(Boolean);
}
/** Best Lesser / normal / Greater essence (magic items) that guarantees this mod family. */
function essenceFor(data: CraftData, base: CraftBase, r: Row, ilvl: number, budget: CraftBudget) {
  const keys = essenceKeys(base);
  return data.essences
    .filter(([name, lvl]) => !/^(Perfect|Essence of (Hysteria|Delirium|Horror|Insanity|the Abyss|the Breach))/.test(name) && lvl <= ilvl)
    .filter(([name]) => budget !== "cheap" || !/^Greater/.test(name))
    .map(([name, lvl, per]) => ({ name, lvl, lines: keys.map((k) => per[k]).find(Boolean) }))
    .filter((e) => e.lines?.some((t) => r.lines.some((l) => l.template === line(t).template)))
    .sort((a, b) => b.lvl - a.lvl)[0];
}

const AFFIX_KINDS = new Set(["explicit", "crafted", "fractured", "desecrated"]);
const QUALITY = { weapon: "Blacksmith's Whetstone", caster: "Arcanist's Etcher", armour: "Armourer's Scrap" } as const;

export function craftPlan(item: Item, base: CraftBase, wants: CraftWant[], data: CraftData, budget: CraftBudget = "safe"): CraftPlan {
  const plan: CraftPlan = { maxPrefix: 3, maxSuffix: 3, prefixes: [], suffixes: [], steps: [], notes: [] };
  if (item.corrupted) return { ...plan, blocked: "Corrupted: no orb can change its mods any more. Only empty sockets can still take runes." };
  if (item.mirrored) return { ...plan, blocked: "Mirrored: it can't be changed." };
  if (item.rarity === "Unique") return { ...plan, blocked: "Unique: only quality, sockets and a Divine Orb (rerolls the values) work on it." };
  if (/Flask|Charm/.test(item.itemClass ?? base.type ?? "")) plan.notes.push("Flasks and charms stay magic: Transmutation and Augmentation only.");
  const ilvl = item.itemLevel ?? 1;
  const step = (currency: string, text: string, risk: CraftStep["risk"], count = 1) => {
    plan.steps.push({ currency, count, text, risk });
    return plan.steps.length;
  };
  if (item.unidentified) {
    step("Scroll of Wisdom", "Identify it first: the plan needs its mods.", "safe");
    return plan;
  }

  // Slots the item has now. Hybrid lines (same header, or two lines of one family) take one slot.
  const seen = new Set<string>();
  for (const m of item.mods.filter((m) => AFFIX_KINDS.has(m.kind))) {
    const id = identifyMod(data, base, m, ilvl);
    const key = m.header ? `h${m.header}` : id?.row ? `r${id.row}` : m.text;
    if (seen.has(key)) continue;
    seen.add(key);
    const s: CraftSlot = id ?? { affix: m.affix ?? "prefix", state: "have", text: m.text };
    (s.affix === "prefix" ? plan.prefixes : plan.suffixes).push({ ...s, row: undefined } as CraftSlot);
  }
  const has = (w: CraftWant) =>
    item.mods.some((m) => AFFIX_KINDS.has(m.kind) && (w.template ? m.template === w.template : w.stat ? (modContributions(m)[w.stat] ?? 0) > 0 : false));
  const crafted = item.mods.some((m) => m.kind === "crafted");

  // Wanted mods the item misses, as planned slots.
  const planned: { row: Row; slot: CraftSlot }[] = [];
  for (const w of wants.filter((w) => !has(w))) {
    const r = wantedRow(data, base, w, ilvl);
    if (!r || planned.some((p) => p.row.group === r.group)) continue;
    const side = r.affix === "prefix" ? plan.prefixes : plan.suffixes;
    const room = 3 - side.length;
    if (room <= 0) continue;
    const t = tierInfo(ladder(data, base, r), r, ilvl);
    const slot: CraftSlot = { affix: r.affix, state: "planned", text: r.text, name: r.name, tiers: t.tiers, tier: t.tier, best: t.tier };
    side.push(slot);
    planned.push({ row: r, slot });
  }

  // Currency steps, from the rarity it has now.
  let rarity = item.rarity;
  const count = (side: "prefix" | "suffix") => (side === "prefix" ? plan.prefixes : plan.suffixes).filter((s) => s.state !== "open").length;
  if (rarity === "Normal") {
    step("Orb of Transmutation", "Makes it magic with 1 random mod.", "gamble");
    step("Orb of Augmentation", "Adds a 2nd random mod.", "gamble");
    rarity = "Magic";
  } else if (rarity === "Magic" && plan.prefixes.length + plan.suffixes.length < 2) {
    step("Orb of Augmentation", "Adds a 2nd random mod. Do this before the Regal or Essence: they only add one.", "gamble");
  }
  let queue = [...planned];
  if (rarity === "Magic") {
    const ess = crafted ? undefined : queue.map((p) => ({ p, e: essenceFor(data, base, p.row, ilvl, budget) })).find((x) => x.e);
    if (ess?.e) {
      const lines = show(ess.e.lines!.join(", "));
      const n = step(ess.e.name, `Makes it rare and adds ${lines} for sure. Keeps its mods.`, "safe");
      ess.p.slot.step = n;
      ess.p.slot.text = lines;
      queue = queue.filter((p) => p !== ess.p);
    } else {
      const first = queue.shift();
      const n = step("Regal Orb", `Makes it rare, keeps its mods and adds 1 random mod${first ? `: with luck ${first.row.name} (${first.slot.text})` : ""}.`, "gamble");
      if (first) first.slot.step = n;
    }
    rarity = "Rare";
  }
  if (rarity === "Rare") {
    for (const p of queue) {
      const other = p.row.affix === "prefix" ? "suffix" : "prefix";
      // Best: an omen makes the Exalted Orb add only the side the wanted mod is on (pointless when the other side is full).
      if (budget === "best" && count(other) < 3)
        step(
          p.row.affix === "prefix" ? "Omen of Sinistral Exaltation" : "Omen of Dextral Exaltation",
          `Right-click it in your inventory first: the next Exalted Orb adds only a ${p.row.affix}.`,
          "safe",
        );
      p.slot.step = step("Exalted Orb", `Adds 1 random mod, aiming for ${p.row.name} (${p.slot.text}). If it misses, re-copy the item: the plan adapts.`, "gamble");
    }
    const open = 6 - count("prefix") - count("suffix");
    if (open > 0 && budget === "cheap") plan.notes.push(`${open} slot${open > 1 ? "s stay" : " stays"} open: filling them takes Exalted Orbs, which are rare in the campaign. Keep them for trades or later.`);
    else if (open >= 2 && budget === "best") {
      const pairs = Math.floor(open / 2);
      step("Omen of Greater Exaltation", `Right-click it before an Exalted Orb: that orb adds two random mods.`, "safe", pairs);
      step("Exalted Orb", `Fills the ${open} open slots${pairs > 1 ? `, two at a time` : ""}${open % 2 ? ", the last one alone" : ""}.`, "gamble", pairs + (open % 2));
    } else if (open > 0) step("Exalted Orb", `Fills the ${open} open slot${open > 1 ? "s" : ""} with random mods.`, "gamble", open);
    const full = plan.prefixes.length >= 3 && plan.suffixes.length >= 3;
    if (full && wants.some((w) => !has(w) && !planned.some((p) => wantedRow(data, base, w, ilvl)?.group === p.row.group))) {
      if (budget === "cheap") plan.notes.push("It's full and still misses a mod: a Chaos Orb could swap one, but they are rare in the campaign.");
      else {
        if (budget === "best") step("Omen of Whittling", "Right-click it first: the next Chaos Orb removes the lowest-level mod instead of a random one.", "safe");
        step("Chaos Orb", "Full: removes a mod and adds a random one. Only if a mod is useless.", "risky");
      }
    }
  }
  const q = craftKind(item.itemClass ?? base.type, item.baseType);
  if (q && q !== "jewellery" && (item.quality ?? 0) < 20) step(QUALITY[q], `Quality to 20% (now ${item.quality ?? 0}%): more of the base's stats.`, "safe", Math.ceil((20 - (item.quality ?? 0)) / 5));

  // Rares have 3 + 3 room (the plan ends rare); flasks and charms stay magic with 1 + 1.
  const max = /Flask|Charm/.test(item.itemClass ?? base.type ?? "") ? 1 : 3;
  plan.maxPrefix = plan.maxSuffix = max;
  for (const side of [plan.prefixes, plan.suffixes] as const)
    while (side.length < max) side.push({ affix: side === plan.prefixes ? "prefix" : "suffix", state: "open", text: "open" });
  if (crafted) plan.notes.push("It already has a crafted mod: no essence can be used on it.");
  return plan;
}
