// The user's own looks for items, set in the Loot filter tab: written as the first blocks of the filter file, so they win
// over Augury's and the base filter's. Settings come from the renderer (and a state file anyone can edit), so the writer
// only lets through values the game accepts: nothing in a look can add a line to the file.
import type { FilterBlock, FilterItem, FilterStyle } from "./filterEval.js";

export const FILTER_COLOURS = ["Red", "Green", "Blue", "Brown", "White", "Yellow", "Cyan", "Grey", "Orange", "Pink", "Purple"] as const;
export const ICON_SHAPES = ["Circle", "Diamond", "Hexagon", "Square", "Star", "Triangle", "Cross", "Moon", "Raindrop", "Kite", "Pentagon", "UpsideDownHouse"] as const;
const RARITIES = ["Normal", "Magic", "Rare", "Unique"];

/** The look for one item name: shown with this style, or hidden; for every rarity or one. */
export interface ItemLook {
  hide?: boolean;
  rarity?: FilterItem["rarity"];
  style: FilterStyle;
}

/** Comments that mark the user's blocks (the preview tells them apart by these). */
export const LOOK_COMMENT = "Your look:";
export const HIDE_COMMENT = "You hid:";

const byte = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 255;
const colour = (c: unknown): string | undefined => (Array.isArray(c) && c.length === 4 && c.every(byte) ? c.join(" ") : undefined);
const okName = (n: string) => /^[^"\r\n#]{1,80}$/.test(n) && n.trim() === n;

/** Filter actions for a style, each value checked. */
export function styleActions(st: FilterStyle): string[] {
  const out: string[] = [];
  if (Number.isFinite(st.fontSize)) out.push(`SetFontSize ${Math.round(Math.min(45, Math.max(1, st.fontSize)))}`);
  const text = colour(st.text);
  const border = colour(st.border);
  const bg = colour(st.background);
  if (text) out.push(`SetTextColor ${text}`);
  if (border) out.push(`SetBorderColor ${border}`);
  if (bg) out.push(`SetBackgroundColor ${bg}`);
  const i = st.icon;
  if (i && [0, 1, 2].includes(i.size) && (FILTER_COLOURS as readonly string[]).includes(i.colour) && (ICON_SHAPES as readonly string[]).includes(i.shape))
    out.push(`MinimapIcon ${i.size} ${i.colour} ${i.shape}`);
  const b = st.beam;
  if (b && (FILTER_COLOURS as readonly string[]).includes(b.colour)) out.push(`PlayEffect ${b.colour}${b.temp ? " Temp" : ""}`);
  const s = st.sound;
  const vol = Math.round(Math.min(300, Math.max(0, Number(s?.volume) || 0)));
  if (s && /^(1[0-6]|[1-9])$/.test(s.id)) out.push(`${s.via === "PlayAlertSoundPositional" ? "PlayAlertSoundPositional" : "PlayAlertSound"} ${s.id} ${vol}`);
  else if (s && /^[\w .()-]{1,60}\.(mp3|wav|ogg)$/i.test(s.id)) out.push(`${s.via === "CustomAlertSound" ? "CustomAlertSound" : "CustomAlertSoundOptional"} "${s.id}" ${vol}`);
  if (st.dropSound === false) out.push("DisableDropSound");
  return out;
}

/** The user's looks as filter blocks (invalid names and rarities are left out). */
export function lookBlocks(looks: Record<string, ItemLook> | undefined): string {
  const out: string[] = [];
  for (const [name, look] of Object.entries(looks ?? {}).sort(([a], [b]) => a.localeCompare(b))) {
    // a bad rarity skips the look: without it, a hide would reach every rarity
    if (!okName(name) || !look || typeof look !== "object" || (look.rarity !== undefined && !RARITIES.includes(look.rarity))) continue;
    const rarity = look.rarity ? [`\tRarity == ${look.rarity}`] : [];
    if (look.hide) out.push(`Hide # ${HIDE_COMMENT} ${name}`, `\tBaseType == "${name}"`, ...rarity, "");
    else if (look.style && typeof look.style === "object")
      out.push(`Show # ${LOOK_COMMENT} ${name}`, `\tBaseType == "${name}"`, ...rarity, ...styleActions(look.style).map((a) => `\t${a}`), "");
  }
  return out.join("\n");
}

export interface CatalogItem {
  name: string;
  /** The filter's item class ("" when the base filter names the item without one). */
  cls: string;
  group: string;
}

const GROUP: Record<string, string> = {
  "Stackable Currency": "Currency",
  Incubators: "Currency",
  "Vault Keys": "Currency",
  Augment: "Runes and soul cores",
  Omen: "Omens",
  Waystones: "Waystones",
  "Skill Gems": "Gems",
  "Support Gems": "Gems",
  "Uncut Skill Gems": "Gems",
  "Uncut Support Gems": "Gems",
  "Uncut Spirit Gems": "Gems",
  "Life Flasks": "Flasks and charms",
  "Mana Flasks": "Flasks and charms",
  Charms: "Flasks and charms",
  Jewels: "Jewels",
};
export const CATALOG_GROUPS = ["Currency", "Runes and soul cores", "Omens", "Waystones", "Gems", "Flasks and charms", "Jewels", "Gear bases", "Other"];

/** Every item a look can be set for: the names the base filter lists and the gear bases. An item's class is what every
 *  block that lists it with a Class line agrees on (Stackable Currency when that is one of what's left). Sorted by group,
 *  then name. */
export function filterCatalog(blocks: FilterBlock[], gear: { name: string; cls: string }[]): CatalogItem[] {
  const cand = new Map<string, string[] | undefined>();
  for (const b of blocks) {
    const c = b.conds.find((x) => x.key === "Class" && (x.op === "==" || x.op === "="));
    for (const bt of b.conds.filter((x) => x.key === "BaseType" && x.op === "=="))
      for (const n of bt.values) {
        if (!okName(n)) continue;
        const had = cand.get(n);
        cand.set(n, !c ? had : had ? had.filter((k) => c.values.includes(k)) : [...c.values]);
      }
  }
  const cls = new Map<string, string>([...cand].map(([n, ks]) => [n, ks?.includes("Stackable Currency") ? "Stackable Currency" : (ks?.[0] ?? "")]));
  // what the base filter matches by part of the name or by property, under the names they drop with
  cls.set("Gold", "Gold");
  for (const g of ["Skill", "Support", "Spirit"]) cls.set(`Uncut ${g} Gem`, `Uncut ${g} Gems`);
  for (let t = 1; t <= 16; t++) cls.set(`Waystone (Tier ${t})`, "Waystones");
  const gearCls = new Set(gear.map((g) => g.cls));
  for (const g of gear) cls.set(g.name, g.cls);
  const group = (c: string) => GROUP[c] ?? (gearCls.has(c) ? "Gear bases" : "Other");
  return [...cls]
    .map(([name, c]) => ({ name, cls: c, group: name === "Gold" ? "Currency" : group(c) }))
    .sort((a, b) => CATALOG_GROUPS.indexOf(a.group) - CATALOG_GROUPS.indexOf(b.group) || a.name.localeCompare(b.name));
}
