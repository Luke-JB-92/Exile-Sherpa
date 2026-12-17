// Reads a PoE2 loot filter and works out how the game would show one drop: hidden or shown, and the label's look.
// Follows the game's rules: blocks are checked top to bottom, the first match decides, except that a matching block
// with Continue applies its actions and checking goes on (later matches override those actions).

export type Rgba = [number, number, number, number];

export interface FilterStyle {
  /** Filter font size (18-45; the game's default is 32). */
  fontSize: number;
  text?: Rgba;
  border?: Rgba;
  background?: Rgba;
  /** Minimap icon: size 0 (largest) to 2, colour and shape names as in the filter ("Yellow", "Star"). */
  icon?: { size: number; colour: string; shape: string };
  /** Light beam colour; temp: only while the item drops. */
  beam?: { colour: string; temp: boolean };
  /** Alert sound id (or the custom sound file), volume, and the action that set it (PlayAlertSound, CustomAlertSound, ...). */
  sound?: { id: string; volume: number; via: string };
  dropSound: boolean;
}

export interface FilterVerdict {
  shown: boolean;
  style: FilterStyle;
  /** Comment of the block that decided (text after "Show" / "Hide"), "" when no block matched. */
  block: string;
  /** Line of that block in the filter (1-based), 0 when none matched. */
  line: number;
}

/** A dropped item as the filter sees it. Unknown properties don't match numeric or text conditions. */
export interface FilterItem {
  class: string;
  baseType: string;
  rarity: "Normal" | "Magic" | "Rare" | "Unique";
  itemLevel?: number;
  areaLevel: number;
  gemLevel?: number;
  stackSize?: number;
  waystoneTier?: number;
  quality?: number;
  sockets?: number;
  width?: number;
  height?: number;
  /** Base armour, evasion, energy shield. */
  defences?: readonly number[];
  unidentifiedItemTier?: number;
  corrupted?: boolean;
  identified?: boolean;
  mirrored?: boolean;
  /** Items the game always shows (its own flag, "AlwaysShow True"). */
  alwaysShow?: boolean;
  /** Visible explicit mod names (prefix/suffix names); dropped unidentified items have none. */
  mods?: string[];
}

interface Cond {
  key: string;
  op: string;
  values: string[];
  /** HasExplicitMod >=N "a" "b": how many listed mods must match. */
  count?: { op: string; n: number };
}
export interface FilterBlock {
  show: boolean;
  comment: string;
  line: number;
  conds: Cond[];
  actions: Record<string, string[]>;
  cont: boolean;
}

/** Splits a line into tokens: quoted strings stay whole, a # outside quotes starts a comment. */
function tokens(line: string): { toks: string[]; comment: string } {
  const toks: string[] = [];
  let i = 0;
  while (i < line.length) {
    const c = line[i];
    if (c === " " || c === "\t") i++;
    else if (c === "#") return { toks, comment: line.slice(i + 1).trim() };
    else if (c === '"') {
      const j = line.indexOf('"', i + 1);
      toks.push(line.slice(i + 1, j < 0 ? line.length : j));
      i = j < 0 ? line.length : j + 1;
    } else {
      let j = i;
      while (j < line.length && !/[\s#"]/.test(line[j])) j++;
      toks.push(line.slice(i, j));
      i = j;
    }
  }
  return { toks, comment: "" };
}

const OP = /^(==|!=|!|<=|>=|<|>|=)$/;
// Conditions whose value is a list of text (matched as a part of the name unless ==).
const TEXT = new Set(["Class", "BaseType", "HasExplicitMod", "HasEnchantment"]);

export function parseFilter(text: string): FilterBlock[] {
  const out: FilterBlock[] = [];
  let cur: FilterBlock | undefined;
  text.split(/\r?\n/).forEach((raw, idx) => {
    const { toks, comment } = tokens(raw);
    if (!toks.length) return;
    const [key, ...rest] = toks;
    if (key === "Show" || key === "Hide" || key === "Minimal") {
      cur = { show: key !== "Hide", comment, line: idx + 1, conds: [], actions: {}, cont: false };
      out.push(cur);
      return;
    }
    if (!cur) return;
    if (key === "Continue") cur.cont = true;
    else if (/^(Set|Play|Minimap|Custom|Disable|Enable)/.test(key)) cur.actions[key] = rest;
    else {
      let op = "=";
      let vals = rest;
      let count: Cond["count"];
      // HasExplicitMod >=2 "a" "b": the number is glued to the operator
      const glued = vals[0]?.match(/^(==|!=|<=|>=|<|>|=)?(\d+)$/);
      if (TEXT.has(key) && glued && vals.length > 1) {
        count = { op: glued[1] ?? ">=", n: Number(glued[2]) };
        vals = vals.slice(1);
      } else if (vals[0] && OP.test(vals[0])) {
        op = vals[0];
        vals = vals.slice(1);
      }
      cur.conds.push({ key, op, values: vals, count });
    }
  });
  return out;
}

const RARITY = ["Normal", "Magic", "Rare", "Unique"];
const num = (i: FilterItem, key: string): number | undefined =>
  (
    ({
      ItemLevel: i.itemLevel,
      AreaLevel: i.areaLevel,
      GemLevel: i.gemLevel,
      StackSize: i.stackSize,
      WaystoneTier: i.waystoneTier,
      Quality: i.quality ?? 0,
      Sockets: i.sockets ?? 0,
      Width: i.width,
      Height: i.height,
      BaseArmour: i.defences ? i.defences[0] ?? 0 : 0,
      BaseEvasion: i.defences ? i.defences[1] ?? 0 : 0,
      BaseEnergyShield: i.defences ? i.defences[2] ?? 0 : 0,
      UnidentifiedItemTier: i.unidentifiedItemTier,
      Rarity: RARITY.indexOf(i.rarity),
    }) as Record<string, number | undefined>
  )[key];
const bool = (i: FilterItem, key: string): boolean | undefined =>
  (
    ({
      Corrupted: !!i.corrupted,
      TwiceCorrupted: false,
      Identified: !!i.identified,
      Mirrored: !!i.mirrored,
      AnyEnchantment: false,
      IsVaalUnique: false,
      HasVaalUniqueMod: false,
      AlwaysShow: !!i.alwaysShow,
      Fractured: false,
      Synthesised: false,
    }) as Record<string, boolean | undefined>
  )[key];

function cmp(a: number, op: string, b: number): boolean {
  switch (op) {
    case "<": return a < b;
    case "<=": return a <= b;
    case ">": return a > b;
    case ">=": return a >= b;
    case "!":
    case "!=": return a !== b;
    default: return a === b;
  }
}

function matches(c: Cond, i: FilterItem): boolean {
  if (c.key === "Rarity") {
    const r = RARITY.indexOf(i.rarity);
    const vals = c.values.map((v) => RARITY.indexOf(v)).filter((v) => v >= 0);
    if (c.op === "=" || c.op === "==") return vals.includes(r);
    if (c.op === "!" || c.op === "!=") return !vals.includes(r);
    return vals.length > 0 && cmp(r, c.op, vals[0]);
  }
  if (TEXT.has(c.key)) {
    const have = c.key === "Class" ? [i.class] : c.key === "BaseType" ? [i.baseType] : (i.mods ?? []);
    const hit = (v: string) => have.some((h) => (c.op === "==" ? h === v : h.includes(v)));
    if (c.count) return cmp(c.values.filter(hit).length, c.count.op, c.count.n);
    if (c.op === "!" || c.op === "!=") return !c.values.some(hit);
    return c.values.some(hit);
  }
  const b = bool(i, c.key);
  if (b !== undefined) return (c.values[0] ?? "True").toLowerCase() === String(b);
  const n = num(i, c.key);
  if (n === undefined) return false;
  // Several numbers (GemLevel 16 17) mean any of them.
  return c.values.some((v) => cmp(n, c.op, Number(v)));
}

function rgba(v: string[] | undefined): Rgba | undefined {
  const n = (v ?? []).map(Number);
  return n.length >= 3 && n.every(Number.isFinite) ? [n[0], n[1], n[2], n[3] ?? 255] : undefined;
}

function apply(style: FilterStyle, a: Record<string, string[]>) {
  if (a.SetFontSize) style.fontSize = Math.min(45, Math.max(1, Number(a.SetFontSize[0]) || 32));
  if (a.SetTextColor) style.text = rgba(a.SetTextColor);
  if (a.SetBorderColor) style.border = rgba(a.SetBorderColor);
  if (a.SetBackgroundColor) style.background = rgba(a.SetBackgroundColor);
  if (a.MinimapIcon) {
    const [size, colour, shape] = a.MinimapIcon;
    style.icon = Number(size) < 0 ? undefined : { size: Number(size), colour, shape };
  }
  if (a.PlayEffect) style.beam = a.PlayEffect[0] === "None" ? undefined : { colour: a.PlayEffect[0], temp: a.PlayEffect[1] === "Temp" };
  for (const k of ["PlayAlertSound", "PlayAlertSoundPositional", "CustomAlertSound", "CustomAlertSoundOptional"]) {
    if (a[k]) style.sound = a[k][0] === "None" ? undefined : { id: a[k][0], volume: Number(a[k][1] ?? 300), via: k };
  }
  if (a.DisableDropSound) style.dropSound = false;
  if (a.EnableDropSound) style.dropSound = true;
}

/** How the filter shows this drop. */
export function evaluateFilter(blocks: FilterBlock[], item: FilterItem): FilterVerdict {
  const style: FilterStyle = { fontSize: 32, dropSound: true };
  let last: FilterBlock | undefined;
  for (const b of blocks) {
    if (!b.conds.every((c) => matches(c, item))) continue;
    apply(style, b.actions);
    last = b;
    if (!b.cont) break;
  }
  return { shown: last?.show ?? true, style, block: last?.comment ?? "", line: last?.line ?? 0 };
}

/** The blocks that can match an item of this class and name, in file order: blocks with an exact BaseType (==) or exact
 *  Class (==) line are kept only for the items they name. Evaluating these gives the same verdict as all blocks, much
 *  faster when many items run through one filter. */
export function filterIndex(blocks: FilterBlock[]): (item: Pick<FilterItem, "class" | "baseType">) => FilterBlock[] {
  const byName = new Map<string, number[]>();
  const byClass = new Map<string, number[]>();
  const rest: number[] = [];
  const add = (m: Map<string, number[]>, k: string, i: number) => (m.get(k) ?? m.set(k, []).get(k)!).push(i);
  blocks.forEach((b, i) => {
    const name = b.conds.find((c) => c.key === "BaseType" && c.op === "==" && !c.count);
    const cls = b.conds.find((c) => c.key === "Class" && c.op === "==");
    if (name) name.values.forEach((v) => add(byName, v, i));
    else if (cls) cls.values.forEach((v) => add(byClass, v, i));
    else rest.push(i);
  });
  const memo = new Map<string, FilterBlock[]>();
  return (item) => {
    const k = `${item.class}\n${item.baseType}`;
    let out = memo.get(k);
    if (!out) {
      const ids = [...(byName.get(item.baseType) ?? []), ...(byClass.get(item.class) ?? []), ...rest].sort((a, b) => a - b);
      memo.set(k, (out = ids.map((i) => blocks[i])));
    }
    return out;
  };
}
