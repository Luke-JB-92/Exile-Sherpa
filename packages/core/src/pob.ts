import { unzlibSync, inflateSync, zlibSync, strToU8, strFromU8 } from "fflate";
import { XMLParser } from "fast-xml-parser";
import type { Build, Gem, Item, Mod, Rarity, SkillGroup, StatTotals } from "./types.js";
import { makeMod, resolvePobRanges } from "./mods.js";

function b64ToBytes(b64: string): Uint8Array {
  if (typeof atob === "function") {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  return new Uint8Array(Buffer.from(b64, "base64"));
}

function bytesToB64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

/** Decodes a PoB build code (URL-safe base64 of zlib-compressed XML) to XML. */
export function decodePobCode(code: string): string {
  let b64 = code.trim().replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
  while (b64.length % 4 !== 0) b64 += "=";
  const bytes = b64ToBytes(b64);
  let out: Uint8Array;
  try {
    out = unzlibSync(bytes);
  } catch {
    out = inflateSync(bytes);
  }
  return strFromU8(out);
}

/** Encodes XML to a PoB code. Used for fixtures and round-trip tests. */
export function encodePobCode(xml: string): string {
  return bytesToB64(zlibSync(strToU8(xml), { level: 9 })).replace(/\+/g, "-").replace(/\//g, "_");
}

/** Cheap test: does this clipboard text look like a PoB code that decodes to a build? */
export function isPobCode(text: string): boolean {
  const t = text.trim();
  if (t.length < 60 || t.length > 2_000_000) return false;
  if (!/^[A-Za-z0-9+/=_-]+$/.test(t)) return false;
  try {
    const xml = decodePobCode(t);
    return /<PathOfBuilding/.test(xml.slice(0, 500));
  } catch {
    return false;
  }
}

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "",
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: true,
  textNodeName: "#text",
  isArray: (name) =>
    ["PlayerStat", "Spec", "SkillSet", "Skill", "Gem", "Item", "ItemSet", "Slot", "ModRange", "ConfigSet", "Input", "Socket"].includes(name),
});

const RARITY: Record<string, Rarity> = {
  NORMAL: "Normal",
  MAGIC: "Magic",
  RARE: "Rare",
  UNIQUE: "Unique",
  RELIC: "Unique",
};

const POB_KEY_LINE =
  /^(Unique ID|Item Level|Quality|Sockets|Rune|LevelReq|Implicits|Base Type Id|Charm Slots|Spirit|Armour|Evasion|Energy Shield|Runic Ward|Ward|League|Unreleased|Crafted|Prefix|Suffix|Catalyst|CatalystQuality|Talisman Tier|Variant|Selected Variant|Selected Variant Group|Has Alt Variant.*|Selected Alt Variant.*|Version|Selected Version|Base Variant|Selected Base Variant|Allow Duplicate Variants|Radius|Limited to|Item Class|Requires Level|Requires|Cluster Jewel Skill|Cluster Jewel Node Count|Has Variants|Evasion Rating|Item Level Requirement):/;

/** Parses the raw item text that PoB stores in its XML. */
export function parsePobItem(raw: string): Item {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  const item: Item = {
    rarity: "Normal",
    baseType: "",
    properties: {},
    mods: [],
    corrupted: false,
    unidentified: false,
  };
  let i = 0;
  const rarityLine = /^Rarity:\s*(\w+)/i.exec(lines[0] ?? "");
  if (rarityLine) {
    item.rarity = RARITY[rarityLine[1].toUpperCase()] ?? "Normal";
    i = 1;
  }
  const names: string[] = [];
  while (i < lines.length && names.length < 2 && !POB_KEY_LINE.test(lines[i]) && !lines[i].startsWith("{")) {
    names.push(lines[i]);
    i++;
    if (item.rarity === "Normal" || item.rarity === "Magic") break;
  }
  if (names.length === 2) {
    item.name = names[0];
    item.baseType = names[1];
  } else {
    item.baseType = names[0] ?? "";
  }
  let implicitCount = 0;
  let selectedVariant: string | undefined;
  const modLines: string[] = [];
  let seenImplicits = false;
  for (; i < lines.length; i++) {
    const l = lines[i];
    const kv = /^([A-Za-z' ]+):\s*(.*)$/.exec(l);
    if (!seenImplicits && kv && POB_KEY_LINE.test(l)) {
      const [, k, v] = kv;
      if (k === "Implicits") {
        implicitCount = parseInt(v, 10) || 0;
        seenImplicits = true;
      } else if (k === "Item Level") item.itemLevel = parseInt(v, 10);
      else if (k === "Quality") item.quality = parseInt(v, 10);
      else if (k === "Sockets") item.sockets = v;
      else if (k === "LevelReq") item.requiredLevel = parseInt(v, 10);
      else if (k === "Selected Variant") selectedVariant = v;
      else item.properties[k] = v;
      continue;
    }
    if (!seenImplicits && kv && /^[A-Z][A-Za-z ]+$/.test(kv[1]) && !l.startsWith("{") && !/\d/.test(kv[1])) {
      // Unknown "Key: value" header line before the mods; keep as property.
      item.properties[kv[1]] = kv[2];
      continue;
    }
    modLines.push(l);
  }
  let modIndex = 0;
  for (const original of modLines) {
    let l = original;
    if (l === "Corrupted") {
      item.corrupted = true;
      continue;
    }
    if (l === "Mirrored") {
      item.mirrored = true;
      continue;
    }
    // Variant filtering.
    const variant = /^\{variant:([\d,]+)\}/.exec(l);
    if (variant && selectedVariant && !variant[1].split(",").includes(selectedVariant)) {
      modIndex++;
      continue;
    }
    let kind: Mod["kind"] = modIndex < implicitCount ? "implicit" : item.rarity === "Unique" ? "unique" : "explicit";
    let range = 0.5;
    let skip = false;
    l = l.replace(/\{([a-zA-Z]+)(?::([^}]*))?\}/g, (_m, tag: string, val?: string) => {
      if (tag === "range" && val) range = Number(val);
      else if (tag === "enchant") kind = "enchant";
      else if (tag === "rune") kind = "rune";
      else if (tag === "crafted") kind = "crafted";
      else if (tag === "fractured") kind = "fractured";
      else if (tag === "desecrated") kind = "desecrated";
      else if (tag === "disabled") skip = true;
      return "";
    });
    modIndex++;
    if (skip || !l.trim()) continue;
    item.mods.push(makeMod(resolvePobRanges(l, range), kind));
  }
  return item;
}

const STAT_MAP: Record<string, keyof StatTotals> = {
  Life: "life",
  EnergyShield: "energyShield",
  Mana: "mana",
  Spirit: "spirit",
  SpiritUnreserved: "spiritFree",
  ReqStr: "reqStrength",
  ReqDex: "reqDexterity",
  ReqInt: "reqIntelligence",
  FireResist: "fireRes",
  ColdResist: "coldRes",
  LightningResist: "lightningRes",
  ChaosResist: "chaosRes",
  FireResistOverCap: "fireResOverCap",
  ColdResistOverCap: "coldResOverCap",
  LightningResistOverCap: "lightningResOverCap",
  Str: "strength",
  Dex: "dexterity",
  Int: "intelligence",
  Armour: "armour",
  Evasion: "evasion",
};

function arr<T>(v: T | T[] | undefined): T[] {
  if (v === undefined || v === null) return [];
  return Array.isArray(v) ? v : [v];
}

function itemText(node: unknown): string {
  if (typeof node === "string") return node;
  if (node && typeof node === "object" && "#text" in node) return String((node as Record<string, unknown>)["#text"]);
  return "";
}

function isSupportGem(g: Record<string, string>): boolean {
  const id = `${g.gemId ?? ""} ${g.skillId ?? ""}`;
  if (/Support/i.test(id)) return true;
  return /\bSupport$/i.test(g.nameSpec ?? "");
}

/** PoB's "Elemental Resistance penalty" config (0 for Act 1 ... -60 endgame), if the user set it. */
function resistancePenalty(config: any): number | undefined {
  const inputs = [...arr<any>(config?.Input), ...arr<any>(config?.ConfigSet).flatMap((c) => arr<any>(c?.Input))];
  const v = inputs.find((i) => i?.name === "resistancePenalty")?.number;
  return v === undefined || Number.isNaN(Number(v)) ? undefined : Number(v);
}

/** Parses PoB XML into a Build. Tolerant of missing sections. */
export function parsePobXml(xml: string): Build {
  const doc = parser.parse(xml) as Record<string, any>;
  const root = doc.PathOfBuilding2 ?? doc.PathOfBuilding;
  if (!root) throw new Error("Not a Path of Building XML document");
  const b = root.Build ?? {};
  const stats: StatTotals = {};
  let statsFromPob = false;
  for (const s of arr<Record<string, string>>(b.PlayerStat)) {
    const key = STAT_MAP[s.stat];
    if (key && s.value !== undefined && !Number.isNaN(Number(s.value))) {
      stats[key] = Number(s.value);
      statsFromPob = true;
    }
  }

  // Tree
  const tree = root.Tree ?? {};
  const specs = arr<Record<string, any>>(tree.Spec);
  const activeSpec = specs[(parseInt(tree.activeSpec ?? "1", 10) || 1) - 1] ?? specs[0];
  const passives = String(activeSpec?.nodes ?? "")
    .split(",")
    .map((s) => parseInt(s, 10))
    .filter((n) => !Number.isNaN(n));

  // Skills
  const skillsRoot = root.Skills ?? {};
  const sets = arr<Record<string, any>>(skillsRoot.SkillSet);
  let skillNodes: Record<string, any>[];
  if (sets.length) {
    const active = sets.find((s) => s.id === skillsRoot.activeSkillSet) ?? sets[0];
    skillNodes = arr(active.Skill);
  } else {
    skillNodes = arr(skillsRoot.Skill);
  }
  const skills: SkillGroup[] = skillNodes.map((s) => ({
    label: s.label || undefined,
    slot: s.slot || undefined,
    enabled: s.enabled !== "false",
    gems: arr<Record<string, string>>(s.Gem).map(
      (g): Gem => ({
        name: g.nameSpec ?? g.skillId ?? "?",
        level: parseInt(g.level ?? "1", 10) || 1,
        quality: parseInt(g.quality ?? "0", 10) || 0,
        support: isSupportGem(g),
        enabled: g.enabled !== "false",
        skillId: g.skillId,
      }),
    ),
  }));
  const mainIdx = (parseInt(b.mainSocketGroup ?? "1", 10) || 1) - 1;
  const mainGroup = skills[mainIdx];
  const mainSkill = mainGroup?.gems.find((g) => !g.support && g.enabled)?.name;

  // Items
  const itemsRoot = root.Items ?? {};
  const byId = new Map<string, Item>();
  for (const it of arr<Record<string, any>>(itemsRoot.Item)) {
    try {
      byId.set(String(it.id), parsePobItem(itemText(it)));
    } catch {
      /* skip unparsable item */
    }
  }
  const itemSets = arr<Record<string, any>>(itemsRoot.ItemSet);
  const activeSet = itemSets.find((s) => s.id === itemsRoot.activeItemSet) ?? itemSets[0];
  const slots = activeSet ? arr<Record<string, string>>(activeSet.Slot) : arr<Record<string, string>>(itemsRoot.Slot);
  const items: Record<string, Item> = {};
  for (const sl of slots) {
    if (!sl.itemId || sl.itemId === "0") continue;
    if (/Swap|Abyssal Socket|Jewel/i.test(sl.name)) continue;
    const it = byId.get(sl.itemId);
    if (it) items[sl.name] = it;
  }
  // Jewels sit in passive tree sockets: Tree > Spec > Sockets > Socket nodeId / itemId.
  const jewels = arr<Record<string, string>>(activeSpec?.Sockets?.Socket)
    .map((s) => ({ node: parseInt(s.nodeId, 10), item: byId.get(s.itemId)! }))
    .filter((j) => j.item && !Number.isNaN(j.node));

  return {
    className: b.className ?? "Unknown",
    ascendancy: b.ascendClassName && b.ascendClassName !== "None" ? b.ascendClassName : undefined,
    level: parseInt(b.level ?? "1", 10) || 1,
    passives,
    skills,
    items,
    ...(jewels.length ? { jewels } : {}),
    stats,
    mainSkill,
    statsFromPob,
    resPenalty: resistancePenalty(root.Config),
  };
}

export function parsePobCode(code: string): Build {
  return parsePobXml(decodePobCode(code));
}
