import type { Build, Item, PriceIndex, Thresholds } from "./types.js";
import { DEFAULT_THRESHOLDS } from "./types.js";
import { STAT_LABEL, itemContributions, modContributions, sameStat, type StatKey } from "./mods.js";
import { modWeight, formatEx } from "./rank.js";
import { slotsForItem } from "./trade.js";

export type VerdictKind = "Equip" | "Sell" | "Craft base" | "Salvage";

export interface Verdict {
  verdict: VerdictKind;
  /** Slot compared against, if the item is equippable. */
  slot?: string;
  /** Short headline, for example "UPGRADE: Ring 2". */
  headline: string;
  /** Reason lines; "+" for gains, "-" for losses, plain for notes. */
  reasons: string[];
  priceEx?: number;
}

export interface VerdictContext {
  character?: Build;
  stageBuild?: Build;
  stageLabel?: string;
  prices?: PriceIndex;
  thresholds?: Partial<Thresholds>;
  /** Item class of a base type, from game data, when the item text lacks "Item Class". */
  baseClass?: string;
  /** Base damage of an attack weapon base: [phys min, phys max, ele+chaos min, max, attacks per second]. */
  weaponBase?: (baseType: string) => readonly number[] | undefined;
}

/**
 * Weapon damage per second from its base, quality and local mods (as the game's tooltip computes it:
 * quality and "% increased Physical Damage" scale the physical part, attack speed scales everything).
 */
export function weaponDps(item: Item | undefined, base: readonly number[] | undefined): number | undefined {
  if (!item || !base) return undefined;
  let [pMin, pMax, eMin, eMax, aps] = base;
  let incPhys = item.quality ?? 0;
  let ias = 0;
  for (const m of item.mods) {
    const t = m.template.toLowerCase();
    if (t === "adds # to # physical damage") [pMin, pMax] = [pMin + m.values[0], pMax + m.values[1]];
    else if (/^adds # to # (fire|cold|lightning|chaos) damage$/.test(t)) [eMin, eMax] = [eMin + m.values[0], eMax + m.values[1]];
    else if (t === "#% increased physical damage") incPhys += m.values[0];
    else if (t === "#% increased attack speed") ias += m.values[0];
  }
  const q = 1 + incPhys / 100; // the tooltip rounds each scaled number: Crude Bow 6-9 at 9% quality shows 7-10
  return ((Math.round(pMin * q) + Math.round(pMax * q)) / 2 + (eMin + eMax) / 2) * aps * (1 + ias / 100);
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

/** Uncapped resistance when PoB saved the overcap, else the capped value. */
function uncapped(ch: Build, k: StatKey): number | undefined {
  const v = ch.stats[k as "fireRes"];
  if (v === undefined) return undefined;
  return v + (ch.stats[`${k}OverCap` as "fireResOverCap"] ?? 0);
}

/** Value of an item for this character: weighted stats, resistances only count up to the cap. */
function itemValue(item: Item | undefined, ch: Build | undefined, target: Item | undefined, cap: number, without?: Item): number {
  if (!item) return 0;
  const c = itemContributions(item);
  const base = itemContributions(without);
  let v = 0;
  for (const [k, val] of Object.entries(c) as [StatKey, number][]) {
    let useful = val;
    if (RES_KEYS.includes(k) && ch && uncapped(ch, k) !== undefined) {
      // Resist the character would have without the currently equipped item.
      const others = (uncapped(ch, k) ?? 0) - (base[k] ?? 0);
      useful = Math.max(0, Math.min(val, cap - others));
      v += (val - useful) * 0.1; // overcap is worth a little
    }
    const w = k === "life" ? 0.12 : k === "energyShield" ? 0.08 : k === "mana" ? 0.03 : k === "spirit" ? 0.3 : k === "movementSpeed" ? 1.5 : k === "skillLevels" ? 8 : k === "lifePct" || k === "esPct" ? 1 : ["strength", "dexterity", "intelligence"].includes(k) ? 0.1 : 0.5;
    v += useful * w;
  }
  // Mods the guide target wants that have no stat mapping: flat bonus per match.
  if (target) {
    for (const m of item.mods) {
      if (Object.keys(modContributions(m)).length) continue;
      if (target.mods.some((t) => sameStat(t, m))) v += 6 * modWeight(m);
    }
  }
  if (target?.rarity === "Unique" && item.name === target.name) v += 50;
  return v;
}

function diffReasons(newItem: Item, old: Item | undefined, ch: Build | undefined, target: Item | undefined, cap: number, wb?: VerdictContext["weaponBase"]): string[] {
  const a = itemContributions(newItem);
  const b = itemContributions(old);
  const keys = new Set([...Object.keys(a), ...Object.keys(b)] as StatKey[]);
  const out: { w: number; line: string }[] = [];
  for (const k of keys) {
    const d = (a[k] ?? 0) - (b[k] ?? 0);
    if (Math.abs(d) < 1) continue;
    const pct = k.endsWith("Res") || k.endsWith("Pct") || k === "movementSpeed" ? "%" : "";
    let note = "";
    if (RES_KEYS.includes(k) && ch && uncapped(ch, k) !== undefined) {
      const after = (uncapped(ch, k) ?? 0) + d;
      if (d > 0 && (uncapped(ch, k) ?? 0) < cap) note = after >= cap ? ", cap reached" : `, still ${Math.round(cap - after)}% under cap`;
      if (d < 0) note = after >= cap ? " (still capped)" : ` (${Math.round(cap - after)}% under cap after)`;
      if (d > 0 && !note) note = " (already capped)";
    }
    if (k === "life" && target) {
      const tl = itemContributions(target).life;
      if (tl) note = ` (guide target ${tl}+)`;
    }
    const label = STAT_LABEL[k];
    if (d > 0) {
      const verb = RES_KEYS.includes(k) && note.includes("cap") && !note.includes("already") ? `fills ${label} gap (+${Math.round(d)}${pct}${note})` : `adds ${Math.round(d)}${pct} ${label}${note}`;
      out.push({ w: Math.abs(d) * (STAT_WEIGHT_REASON[k] ?? 0.5), line: `+ ${verb}` });
    } else {
      out.push({ w: Math.abs(d) * (STAT_WEIGHT_REASON[k] ?? 0.5), line: `- loses ${Math.round(-d)}${pct} ${label}${note}` });
    }
  }
  const dps = wb && dpsReason(weaponDps(newItem, wb(newItem.baseType)), old && weaponDps(old, wb(old.baseType)));
  if (dps) out.push(dps);
  out.sort((x, y) => y.w - x.w);
  return out.slice(0, 4).map((o) => o.line);
}

const STAT_WEIGHT_REASON: Partial<Record<StatKey, number>> = { life: 0.3, energyShield: 0.2, fireRes: 1, coldRes: 1, lightningRes: 1, chaosRes: 0.5, movementSpeed: 3, skillLevels: 10, spirit: 0.5 };

/** Gives an Equip / Sell / Craft base / Salvage verdict for a copied item. */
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

  if (item.rarity === "Currency" || item.rarity === "Gem" || item.rarity === "Other") {
    const slots0 = slotsForItem(item, ctx.baseClass);
    if (!slots0.length) {
      if (totalPrice !== undefined && totalPrice >= t.sellMinEx)
        return { verdict: "Sell", headline: `SELL: ~${formatEx(totalPrice)}`, reasons: [`${item.baseType}${stack > 1 ? ` x${stack}` : ""} is worth about ${formatEx(totalPrice)} (poe.ninja)`], priceEx: totalPrice };
      if (totalPrice !== undefined)
        return { verdict: "Salvage", headline: "LOW VALUE", reasons: [`Worth about ${formatEx(totalPrice)}, under your sell threshold of ${formatEx(t.sellMinEx)}`], priceEx: totalPrice };
      return { verdict: "Sell", headline: "SELL OR KEEP", reasons: [`Not gear; no price known${ctx.prices ? "" : " (offline)"}. Check its value before vendoring.`] };
    }
  }

  const slots = slotsForItem(item, ctx.baseClass);
  const reqNote = ch && item.requiredLevel && item.requiredLevel > Math.max(ch.level, 0) ? `Requires level ${item.requiredLevel} (you are ${ch.level})` : undefined;

  // Pick the slot to compare: the one where the new item gains the most.
  let best: { slot: string; gain: number; newV: number; oldV: number } | undefined;
  for (const slot of slots) {
    const old = ch?.items[slot];
    const target = gd?.items[slot];
    const oldV = itemValue(old, ch, target, t.resCap, old);
    const newV = itemValue(item, ch, target, t.resCap, old);
    const wb = ctx.weaponBase;
    const gain = newV - oldV + (wb ? dpsScore(weaponDps(item, wb(item.baseType)), old && weaponDps(old, wb(old.baseType))) : 0);
    if (!best || gain > best.gain) best = { slot, gain, newV, oldV };
  }

  const guideBaseSlot = gd ? Object.entries(gd.items).find(([, it]) => it.rarity !== "Unique" && it.baseType === item.baseType)?.[0] : undefined;

  if (item.unidentified) {
    if (guideBaseSlot && (item.itemLevel ?? 0) >= t.craftBaseMinItemLevel)
      return { verdict: "Craft base", slot: guideBaseSlot, headline: `CRAFT BASE: ${guideBaseSlot}`, reasons: [`${item.baseType} is the guide's base for ${guideBaseSlot}`, `Item level ${item.itemLevel}; identify it first, it may already be good`] };
    if (totalPrice !== undefined && totalPrice >= t.sellMinEx)
      return { verdict: "Sell", headline: `SELL: ~${formatEx(totalPrice)}`, reasons: [`${item.name ?? item.baseType} sells for about ${formatEx(totalPrice)} (poe.ninja)`], priceEx: totalPrice };
    return { verdict: "Salvage", headline: "IDENTIFY, THEN DECIDE", reasons: ["Unidentified: mods unknown. Identify it and copy it again for a real verdict.", "If you don't want to identify it: salvage"] };
  }

  if (best && ch && best.gain > Math.max(2, best.oldV * 0.05)) {
    const old = ch.items[best.slot];
    const target = gd?.items[best.slot];
    const reasons = diffReasons(item, old, ch, target, t.resCap, ctx.weaponBase);
    if (target?.rarity === "Unique" && item.name === target.name) reasons.unshift(`+ guide target unique for ${best.slot}`);
    if (!old) reasons.unshift(`+ fills an empty ${best.slot} slot`);
    if (reqNote) reasons.push(reqNote);
    return { verdict: "Equip", slot: best.slot, headline: `UPGRADE: ${best.slot}`, reasons: reasons.length ? reasons : ["+ better for your build overall"], priceEx: totalPrice };
  }

  const reasons: string[] = [];
  if (best && ch) {
    const old = ch.items[best.slot];
    const diff = diffReasons(item, old, ch, gd?.items[best.slot], t.resCap, ctx.weaponBase).filter((l) => l.startsWith("-")).slice(0, 2);
    reasons.push(`Not an upgrade over your ${best.slot}${old ? ` (${old.name ?? old.baseType})` : ""}`);
    reasons.push(...diff);
  } else if (!ch) {
    reasons.push("No character loaded: copy your PoB code to compare");
  }

  if (totalPrice !== undefined && totalPrice >= t.sellMinEx) {
    return { verdict: "Sell", slot: best?.slot, headline: `SELL: ~${formatEx(totalPrice)}`, reasons: [...reasons, `${item.name} sells for about ${formatEx(totalPrice)} (poe.ninja)`], priceEx: totalPrice };
  }

  const valuable = item.mods.filter((m) => m.kind !== "implicit" && m.kind !== "rune" && modWeight(m) >= 1);
  if (item.rarity === "Rare" && valuable.length >= 3) {
    return { verdict: "Sell", slot: best?.slot, headline: "SELL: price-check it", reasons: [...reasons, `${valuable.length} sought-after mods (life, res, speed, skill levels); may sell on trade`] };
  }

  if (guideBaseSlot && (item.itemLevel ?? 0) >= t.craftBaseMinItemLevel && (item.rarity === "Normal" || item.rarity === "Magic" || !item.corrupted)) {
    if (!item.corrupted)
      return { verdict: "Craft base", slot: guideBaseSlot, headline: `CRAFT BASE: ${guideBaseSlot}`, reasons: [`${item.baseType} is the guide's base for ${guideBaseSlot}`, `Item level ${item.itemLevel} (min ${t.craftBaseMinItemLevel})`, ...reasons.slice(0, 1)] };
  }

  const salvageNote = (item.quality ?? 0) > 0 || item.sockets ? `Salvage for its ${[(item.quality ?? 0) > 0 ? "quality" : "", item.sockets ? "sockets" : ""].filter(Boolean).join(" and ")}` : "No use for your build and no known value";
  if (totalPrice !== undefined) reasons.push(`Worth about ${formatEx(totalPrice)} (under your sell threshold)`);
  return { verdict: "Salvage", slot: best?.slot, headline: "SALVAGE", reasons: [...reasons, salvageNote] };
}
