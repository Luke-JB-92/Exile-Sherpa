// The gear "paper doll" of the main window: one entry per slot, built from the ranker's gaps.
import type { Mod } from "./types.js";
import { DEFAULT_THRESHOLDS } from "./types.js";
import { STAT_LABEL, modContributions, modLabel, type StatKey } from "./mods.js";
import { craftKind, craftSteps } from "./craft.js";
import { findStatMod, formatEx, meetsTarget, type Gap, type RankContext, type Recommendation } from "./rank.js";
import { priorityMod } from "./maxroll.js";

/** Doll order, 3x3: Helmet, Amulet, Weapon / Body, Ring 1, Ring 2 / Gloves, Belt, Boots. */
export const DOLL_SLOTS = ["Helmet", "Amulet", "Weapon 1", "Body Armour", "Ring 1", "Ring 2", "Gloves", "Belt", "Boots", "Weapon 2"];

export interface DollSlot {
  slot: string;
  /** survival: tier 1 gap (red); mods: guide mods or unique missing (green); ok: on target (grey). */
  state: "survival" | "mods" | "ok";
  /** One short line for the tile ("cold res, life", "Headhunter", "on target"). */
  short: string;
  item: string;
  target?: string;
  /** Number gaps: totals for survival gaps, target mod values. pct 0..100. */
  bars: { label: string; vals: string; pct: number }[];
  /** Guide stat lines without numbers (Maxroll stat priorities), met or not. */
  checks: { text: string; met: boolean; optional?: boolean }[];
  notes?: string;
  /** Picture link (set by the app): the equipped item's, or the guide target's when the slot is empty. */
  icon?: { url: string; target: boolean };
  /** The equipped item as the game shows it, for the hover tooltip. */
  tooltip?: { name: string; rarity: string; lines: { text: string; kind: string }[] };
  buy?: { label: string; url: string };
  craft?: string;
  /** Crafting assistant: next currency steps on the equipped item, when it falls short and can be crafted. */
  craftSteps?: string[];
  /** What this slot still misses, for the vendor search: survival stats, or guide mod templates. */
  wants?: { template?: string; stat?: StatKey; required: boolean }[];
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const pct = (have: number, want: number) => (want > 0 ? Math.max(0, Math.min(100, Math.round((have / want) * 100))) : 0);
const shortPart = (t: string) => t.replace(/^(no|low) /, "").replace(/^to /, "").replace(/\s*\(.*\)$/, "");
/** A guide stat line without placeholders: "#% increased Evasion Rating" -> "Increased Evasion Rating". */
const lineText = (l: string) =>
  cap(
    l
      .replace(/^Pseudo\s+/i, "")
      .replace(/\s*\(local\)$/i, "")
      .replace(/^\+?#%?\s+(to\s+)?/, "")
      .replace(/ # to #/, ""),
  );

export function gearDoll(ctx: RankContext, gaps: Gap[], gear: Recommendation[]): DollSlot[] {
  const t = { ...DEFAULT_THRESHOLDS, ...ctx.thresholds };
  const ch = ctx.character;
  const gd = ctx.stageBuild;
  return DOLL_SLOTS.map((slot) => {
    const mine = ch.items[slot];
    const target = gd.items[slot];
    const guide = gd.slotGuides?.[slot];
    const slotGaps = gaps.filter((g) => g.slot === slot && g.panel === "gear");
    const survival = slotGaps.filter((g) => g.tier === 1);
    const mods = slotGaps.filter((g) => g.tier === 4);
    const state: DollSlot["state"] = survival.length ? "survival" : mods.length ? "mods" : "ok";

    let short = "on target";
    if (survival.length) short = [...new Set(survival.flatMap((g) => g.stats ?? []).map((k) => STAT_LABEL[k]))].join(", ");
    else if (mods.some((g) => g.kind === "unique")) short = target?.name ?? "guide unique";
    else if (mods.length) short = (mods[0].parts ?? []).slice(0, 2).map((p) => shortPart(p.text)).join(", ") || "guide mods";

    const bars: DollSlot["bars"] = [];
    for (const g of survival) {
      for (const k of g.stats ?? []) {
        const key = k as "fireRes" | "coldRes" | "lightningRes" | "life" | "energyShield";
        const have = ch.stats[key] ?? 0;
        const isRes = key.endsWith("Res");
        const want = isRes ? Math.min(t.resCap, gd.stats[key] ?? t.resCap) : (gd.stats[key] ?? 0);
        bars.push({ label: `${cap(STAT_LABEL[k as StatKey])} (total)`, vals: `${Math.round(have)} / ${Math.round(want)}${isRes ? "%" : ""}`, pct: pct(have, want) });
      }
    }
    const wants: NonNullable<DollSlot["wants"]> = survival.flatMap((g) => (g.stats ?? []).map((stat) => ({ stat, required: true })));
    const missingStats = new Set<StatKey>(survival.flatMap((g) => g.stats ?? []));
    const wantMod = (m: Mod, required = true) => {
      wants.push({ template: m.template, required });
      if (required) for (const k of Object.keys(modContributions(m)) as StatKey[]) missingStats.add(k);
    };
    const checks: DollSlot["checks"] = [];
    if (target?.rarity === "Unique") checks.push({ text: `Guide unique: ${target.name}`, met: mine?.name === target.name });
    if (guide && !guide.unique) {
      for (const l of guide.required) {
        const m = priorityMod(l);
        if (m) checks.push({ text: lineText(l), met: meetsTarget(mine, m) });
        if (m && !meetsTarget(mine, m)) wantMod(m);
      }
      for (const l of guide.optional) {
        const m = priorityMod(l);
        checks.push({ text: lineText(l), met: !!m && meetsTarget(mine, m), optional: true });
        if (m && !meetsTarget(mine, m)) wantMod(m, false);
      }
    } else if (target && target.rarity !== "Unique") {
      for (const m of target.mods.filter((x: Mod) => x.kind !== "enchant" && x.kind !== "rune" && (x.values[0] ?? 0) > 0)) {
        const have = findStatMod(mine, m)?.values[0] ?? 0;
        const want = m.values[0];
        if (have >= want) continue;
        wantMod(m);
        bars.push({ label: `${cap(modLabel(m))} on this slot`, vals: `${have} / ${want}${m.template.includes("%") ? "%" : ""}`, pct: pct(have, want) });
      }
    }

    const rec = gear.find((r) => r.slot === slot);
    const wantsUnique = target?.rarity === "Unique" && mine?.name !== target.name;
    const buy =
      state !== "ok" && rec?.url
        ? { label: wantsUnique ? `Buy ${target!.name}${rec.priceEx !== undefined ? `, ~${formatEx(rec.priceEx)}` : ""}` : "Trade search", url: rec.url }
        : undefined;
    const craftable = !wantsUnique && mine && target && (mine.baseType === target.baseType || mine.rarity === "Normal" || mine.rarity === "Magic");

    return {
      slot,
      state,
      short,
      item: mine ? (mine.name ? `${mine.name}, ${mine.baseType}` : mine.baseType) : "Empty",
      target: target ? (target.rarity === "Unique" ? target.name : `${target.baseType}${guide?.baseNote ? ` (${guide.baseNote})` : ""}`) : undefined,
      bars,
      checks,
      notes: guide?.notes,
      tooltip: mine
        ? {
            name: mine.name ? `${mine.name}\n${mine.baseType}` : mine.baseType,
            rarity: mine.rarity,
            lines: mine.mods.map((m) => ({ text: m.text, kind: m.kind })),
          }
        : undefined,
      buy,
      wants,
      craft: state !== "ok" && craftable ? `or craft on your ${mine!.baseType}` : undefined,
      craftSteps: state !== "ok" && mine && !wantsUnique ? craftSteps(mine, craftKind(slot, mine.baseType), [...missingStats]) : undefined,
    };
  });
}
