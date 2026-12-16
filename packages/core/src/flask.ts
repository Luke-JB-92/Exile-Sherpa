import type { Build, Item } from "./types.js";

/** Base numbers from PoB: [life or mana recovered (0 for charms), seconds, charges per use, max charges]. */
export type FlaskBase = { subType?: string; f: readonly number[] };

/** A flask or charm compared with what you wear: the slot it goes in, how much better it is, and why. */
export interface FlaskJudgement {
  slot: string;
  gain: number;
  reasons: string[];
}

/**
 * Charms by general use when the guide has none: ailment and stun immunities first, then resistances while active,
 * then rarity. shortcut: a fixed order, not build-aware; a guide that lists charms overrides it.
 */
const CHARM_ORDER = ["Thawing Charm", "Stone Charm", "Staunching Charm", "Antidote Charm", "Dousing Charm", "Grounding Charm", "Amethyst Charm", "Ruby Charm", "Sapphire Charm", "Topaz Charm", "Silver Charm", "Cleansing Charm", "Golden Charm"];
const CHARM_WHAT: Record<string, string> = {
  "Thawing Charm": "freeze",
  "Stone Charm": "stun",
  "Staunching Charm": "bleeding",
  "Antidote Charm": "poison",
  "Dousing Charm": "ignite",
  "Grounding Charm": "shock",
  "Amethyst Charm": "chaos res",
  "Ruby Charm": "fire res",
  "Sapphire Charm": "cold res",
  "Topaz Charm": "lightning res",
  "Silver Charm": "slows",
  "Cleansing Charm": "curses",
  "Golden Charm": "rarity",
};

const sum = (it: Item, re: RegExp) => it.mods.filter((m) => re.test(m.template)).reduce((s, m) => s + (m.values[0] ?? 0), 0);
const has = (it: Item, re: RegExp) => it.mods.some((m) => re.test(m.template));

function flaskStats(it: Item, b: FlaskBase) {
  const [amt, , used, max] = b.f;
  const amount = amt * (1 + sum(it, /^#% increased (Amount|Life|Mana) Recovered$/) / 100) * (1 + (it.quality ?? 0) / 100);
  const charges = max * (1 + sum(it, /^#% increased maximum Charges$/) / 100);
  const perUse = Math.max(1, used * (1 + sum(it, /^#% increased Charges per use$/) / 100));
  const instant = has(it, /^Instant Recovery$/) ? 100 : sum(it, /^#% of Recovery applied Instantly$/);
  const refill = sum(it, /^#% increased Charges gained$/) + 100 * sum(it, /^Gains # Charges per Second$/);
  return { amount, uses: Math.max(1, Math.floor(charges / perUse)), instant, refill };
}

function charmStats(it: Item, b: FlaskBase) {
  const [, dur, used, max] = b.f;
  const duration = dur * (1 + sum(it, /^#% increased Duration$/) / 100) * (1 + (it.quality ?? 0) / 100);
  const charges = max * (1 + sum(it, /^#% increased maximum Charges$/) / 100);
  const perUse = Math.max(1, used * (1 + sum(it, /^#% increased Charges per use$/) / 100));
  const recover = sum(it, /^Recover # (Life|Mana) when Used$/) + sum(it, /^Also grants # Guard$/);
  const refill = sum(it, /^#% increased Charges gained$/) + 100 * sum(it, /^Gains # Charges per Second$/);
  return { duration, uses: Math.max(1, Math.floor(charges / perUse)), recover, refill };
}

const r = (n: number) => Math.round(n);

/** Flasks: life to Flask 1, mana to Flask 2; scored by recovery per use, uses, instant part and refill, plus mods the guide's flask has. */
export function judgeFlask(item: Item, ch: Build | undefined, gd: Build | undefined, base: (t: string) => FlaskBase | undefined): FlaskJudgement | undefined {
  const b = base(item.baseType);
  if (!b || b.f[0] === 0) return undefined;
  const sub = b.subType ?? "Life";
  const slot = (["Flask 1", "Flask 2"] as const).find((s) => ch?.items[s] && base(ch.items[s].baseType)?.subType === sub) ?? (sub === "Mana" ? "Flask 2" : "Flask 1");
  const old = ch?.items[slot];
  const n = flaskStats(item, b);
  const ob = old && base(old.baseType);
  const guideMods = new Set(gd?.items[slot]?.mods.map((m) => m.template) ?? []);
  const guided = item.mods.filter((m) => guideMods.has(m.template) && !old?.mods.some((o) => o.template === m.template));
  const what = sub.toLowerCase();
  if (!old || !ob) return { slot, gain: 10, reasons: [`+ fills your empty ${slot} (${what})`, `+ recovers ${r(n.amount)} ${what} per use, ${n.uses} uses`] };
  const o = flaskStats(old, ob);
  const gain = 40 * Math.log(n.amount / o.amount) + 10 * Math.log(n.uses / o.uses) + 0.15 * (n.instant - o.instant) + 0.05 * (n.refill - o.refill) + 3 * guided.length;
  const reasons: string[] = [];
  const line = (d: number, up: string, down: string) => d && reasons.push(d > 0 ? `+ ${up}` : `- ${down}`);
  line(r(n.amount) - r(o.amount), `recovers ${r(n.amount)} ${what} per use (yours ${r(o.amount)})`, `recovers ${r(n.amount)} ${what} per use (yours ${r(o.amount)})`);
  line(n.uses - o.uses, `${n.uses} uses per fill (yours ${o.uses})`, `${n.uses} uses per fill (yours ${o.uses})`);
  line(n.instant - o.instant, `${r(n.instant)}% of it instant (yours ${r(o.instant)}%)`, `${r(n.instant)}% instant (yours ${r(o.instant)}%)`);
  for (const m of guided) reasons.push(`+ guide flask mod: ${m.text}`);
  return { slot, gain, reasons };
}

/**
 * Charms: the guide's charm types first (else CHARM_ORDER); a charm of a type you already wear is compared on its numbers.
 * Slots: as many as you wear charms, at least 1 (belts give the slots; PoB doesn't save the count).
 */
export function judgeCharm(item: Item, ch: Build | undefined, gd: Build | undefined, base: (t: string) => FlaskBase | undefined): FlaskJudgement | undefined {
  const b = base(item.baseType);
  if (!b) return undefined;
  const SLOTS = ["Charm 1", "Charm 2", "Charm 3"];
  const worn = SLOTS.filter((s) => ch?.items[s]).map((s) => ({ slot: s, item: ch!.items[s] }));
  const guide = new Set(SLOTS.map((s) => gd?.items[s]?.baseType).filter(Boolean) as string[]);
  const what = CHARM_WHAT[item.baseType] ? ` (${CHARM_WHAT[item.baseType]})` : "";
  const rank = (t: string) => (guide.size ? (guide.has(t) ? 0 : 1) : CHARM_ORDER.indexOf(t) < 0 ? CHARM_ORDER.length : CHARM_ORDER.indexOf(t));
  if (!worn.length) return { slot: "Charm 1", gain: 10, reasons: [`+ fills your empty charm slot${what}`] };
  const same = worn.find((w) => w.item.baseType === item.baseType);
  if (same) {
    const ob = base(same.item.baseType)!;
    const n = charmStats(item, b);
    const o = charmStats(same.item, ob);
    const gain = 25 * Math.log(n.duration / o.duration) + 10 * Math.log(n.uses / o.uses) + 0.05 * (n.recover - o.recover) + 0.05 * (n.refill - o.refill);
    const reasons: string[] = [];
    const line = (d: number, text: string) => d && reasons.push(`${d > 0 ? "+" : "-"} ${text}`);
    line(Math.round((n.duration - o.duration) * 10), `lasts ${n.duration.toFixed(1)}s (yours ${o.duration.toFixed(1)}s)`);
    line(n.uses - o.uses, `${n.uses} uses per fill (yours ${o.uses})`);
    line(r(n.recover) - r(o.recover), `recovers ${r(n.recover)} when used (yours ${r(o.recover)})`);
    return { slot: same.slot, gain, reasons };
  }
  // A different type: it replaces your least useful charm if it ranks higher.
  const worst = worn.reduce((a, w) => (rank(w.item.baseType) > rank(a.item.baseType) ? w : a));
  const better = rank(item.baseType) < rank(worst.item.baseType);
  const why = guide.size
    ? guide.has(item.baseType)
      ? `+ your guide uses a ${item.baseType}${what}; your ${worst.item.baseType} isn't in it`
      : `- your guide uses ${[...guide].join(", ")}, not this`
    : better
      ? `+ ${item.baseType}${what} is generally more useful than your ${worst.item.baseType}`
      : `- your charms are generally more useful (${worn.map((w) => w.item.baseType).join(", ")})`;
  return { slot: worst.slot, gain: better ? 10 : -10, reasons: [why] };
}
