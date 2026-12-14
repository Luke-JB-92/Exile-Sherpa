import treeJson from "../generated/tree.json";
import basesJson from "../generated/bases.json";
import tradeStatsJson from "../generated/trade-stats.json";
import campaignJson from "../generated/campaign-bonuses.json";
import gemsJson from "../generated/gems.json";
import iconsJson from "../generated/icons.json";
import type { TreeInfo, TradeStatMap } from "@exile-sherpa/core";

export * from "./ninja.js";

export const ATTRIBUTION = [
  "Passive tree, item base and gem data: Path of Building Community (PoE2), MIT licence, https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2. Game data (c) Grinding Gear Games.",
  "Trade stat ids and item picture links: Exiled Exchange 2, MIT licence, https://github.com/Kvan7/Exiled-Exchange-2. Item pictures (c) Grinding Gear Games, loaded from web.poecdn.com.",
  "Prices: poe.ninja, https://poe.ninja.",
];

const icons = iconsJson as Record<string, string>;
/** Inventory size (cells) of a unique or base, read from its picture link; 1x1 when unknown. */
export function itemSize(name: string | undefined, baseType: string | undefined): { w: number; h: number } {
  const path = (name && icons[name]) || (baseType && (icons[baseType] ?? icons[resolveBase(baseType) ?? ""]));
  try {
    // "gen/image/<base64url JSON>/..." -> [25, 14, { f, w, h, ... }]
    const seg = path ? path.split("/")[2] : "";
    const json = JSON.parse(atob(seg.replace(/-/g, "+").replace(/_/g, "/")));
    const o = json[2] ?? {};
    if (Number.isInteger(o.w) && Number.isInteger(o.h)) return { w: o.w, h: o.h };
  } catch {
    /* no picture or another link format */
  }
  return { w: 1, h: 1 };
}
/** Picture link for an item: the unique's own picture, else its base type's. */
export function itemIcon(name: string | undefined, baseType: string | undefined): string | undefined {
  const path = (name && icons[name]) || (baseType && icons[baseType]);
  return path ? `https://web.poecdn.com/${path}` : undefined;
}

interface TreeJson {
  ascendancies: Record<string, { start: number | null; nodes: number[]; notables: number[] }>;
  classes: Record<string, string[]>;
  notables: Record<string, string>;
  classStarts: number[];
  ids: Record<string, number>;
}
const tree = treeJson as unknown as TreeJson;

export const treeInfo: TreeInfo = {
  ascendancyNodes: Object.fromEntries(Object.entries(tree.ascendancies).map(([k, v]) => [k, v.nodes])),
  classStarts: tree.classStarts,
};
export const classes: Record<string, string[]> = tree.classes;

/** PoB node id for a passive's string id ("auras1"), as Client.txt and Maxroll .build files name them. */
export function passiveNode(stringId: string): number | undefined {
  return tree.ids[stringId];
}

export interface BaseInfo {
  type: string;
  subType?: string;
  level?: number;
  implicit?: string;
  /** Attack weapons: [physical min, max, elemental + chaos min, max, attacks per second]. */
  w?: [number, number, number, number, number, number];
  /** Armour pieces: base [armour, evasion, energy shield]. */
  d?: [number, number, number];
}
export const bases: Record<string, BaseInfo> = (basesJson as unknown as { bases: Record<string, BaseInfo> }).bases;
export const tradeStats: TradeStatMap = tradeStatsJson as TradeStatMap;

const baseNamesByLength = Object.keys(bases).sort((a, b) => b.length - a.length);

/** Finds the base type inside a magic/normal item name ("Crackling Temple Maul of the Brute" -> "Temple Maul"). */
export function resolveBase(nameLine: string): string | undefined {
  const n = nameLine.replace(/^Superior\s+/, "");
  if (bases[n]) return n;
  for (const b of baseNamesByLength) {
    const i = n.indexOf(b);
    if (i >= 0 && (i === 0 || n[i - 1] === " ") && (i + b.length === n.length || n[i + b.length] === " ")) return b;
  }
  return undefined;
}

/** Base damage of an attack weapon, or undefined (not a weapon, or a caster staff/wand/sceptre). */
export function weaponBase(baseType: string): BaseInfo["w"] {
  // PoB stores normal and magic items under their full name ("Superior Crude Bow", "Heavy Crude Bow of Skill")
  return bases[baseType]?.w ?? bases[resolveBase(baseType) ?? ""]?.w;
}

/** Base defences of an armour piece, or undefined. */
export function defenceBase(baseType: string): BaseInfo["d"] {
  return bases[baseType]?.d ?? bases[resolveBase(baseType) ?? ""]?.d;
}

/** PoB base "type" ("Ring", "Body Armour", ...) for an item base, used when item text has no Item Class. */
export function baseClass(baseType: string): string | undefined {
  return bases[baseType]?.type;
}

export interface CampaignAct {
  act: number;
  label: string;
  bonuses: string[];
}
export const campaignActs: CampaignAct[] = (campaignJson as { acts: CampaignAct[] }).acts;

/**
 * Expected number of permanent bonuses for acts fully passed (act < highestAct).
 * Returns undefined when no act is complete yet.
 */
export function expectedCampaignBonuses(highestAct: number): { expected: number; throughAct: string } | undefined {
  const done = campaignActs.filter((a) => a.act < Math.floor(highestAct));
  if (!done.length) return undefined;
  return { expected: done.reduce((s, a) => s + a.bonuses.length, 0), throughAct: done[done.length - 1].label };
}

const gems: Record<string, string> = (gemsJson as { gems: Record<string, string> }).gems;

/** Gem name for a metadata id ("Metadata/Items/Gem/SupportGemRageThree" -> "Rage III"). */
export function gemName(id: string): string | undefined {
  const seg = id.split("/").pop() ?? id;
  const sup = /^SupportGem(.+?)(Two|Three|Four)?$/.exec(seg); // PoB keys some supports as SkillGem<X>Support<Tier>
  return gems[seg] ?? (sup ? gems[`SkillGem${sup[1]}Support${sup[2] ?? ""}`] : undefined);
}

/** Internal ascendancy id from Maxroll ("Huntress2") -> class and ascendancy name (PoB's class order). */
export function ascendancyById(id: string): { className: string; ascendancy?: string } | undefined {
  const m = /^([A-Za-z]+?)(\d+)?$/.exec(id);
  const cls = m && Object.keys(classes).find((c) => c.toLowerCase() === m[1].toLowerCase());
  if (!cls) return undefined;
  return { className: cls, ascendancy: m![2] ? classes[cls][Number(m![2]) - 1] : undefined };
}
