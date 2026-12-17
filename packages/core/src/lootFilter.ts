import type { Build, Guide, GuideStage } from "./types.js";
import type { JewelBase } from "./jewel.js";

/** Area level where maps start: higher stages can't be told apart by area level (maps stop near 80). */
export const ENDGAME_AREA = 65;

export interface FilterBand {
  stage: GuideStage;
  /** Area levels the stage's rules apply in; no max = and above. */
  min: number;
  max?: number;
}

/**
 * Area-level band per guide stage, with the same meaning of a stage's level as pickStage. Campaign
 * stages get their own band, so one filter file covers the whole campaign without a reload. From area 65
 * on, one stage only: the current one, else the first that reaches maps.
 */
export function filterBands(guide: Guide, current?: GuideStage): FilterBand[] {
  const s = [...guide.stages].sort((a, b) => a.level - b.level);
  const starts = s.some((x) => x.source === "maxroll");
  const bands: FilterBand[] = s.map((stage, i) =>
    starts
      ? { stage, min: i ? stage.level : 1, max: s[i + 1] ? s[i + 1].level - 1 : undefined }
      : { stage, min: i ? s[i - 1].level + 1 : 1, max: i < s.length - 1 ? stage.level : undefined },
  );
  const camp = bands.filter((b) => b.min < ENDGAME_AREA && (b.max ?? b.min) >= b.min).map((b) => ({ ...b, max: Math.min(b.max ?? ENDGAME_AREA - 1, ENDGAME_AREA - 1) }));
  const end = bands.filter((b) => b.max === undefined || b.max >= ENDGAME_AREA);
  const pick = end.find((b) => b.stage.id === current?.id) ?? end[0];
  return pick ? [...camp, { stage: pick.stage, min: ENDGAME_AREA }] : camp;
}

export interface LootFilterRules {
  guideBases: boolean;
  craftBases: boolean;
  weapons: boolean;
  jewels: boolean;
}
export const DEFAULT_FILTER_RULES: LootFilterRules = { guideBases: true, craftBases: true, weapons: true, jewels: true };

export interface LootFilterStage {
  label: string;
  min: number;
  max?: number;
  build: Build;
  jewel?: JewelBase;
}

export interface LootFilterData {
  /** Base defences: [armour, evasion, energy shield]. */
  defenceBase: (baseType: string) => readonly number[] | undefined;
  /** Weapon types (PoB names) the skill needs, undefined for spells. */
  skillWeapons: (skill: string) => readonly string[] | undefined;
  /** PoB base type of a base ("Crude Bow" -> "Bow"). */
  classOf: (baseType: string) => string | undefined;
}

const ARMOUR_CLASS: Record<string, string> = { Helmet: "Helmets", "Body Armour": "Body Armours", Gloves: "Gloves", Boots: "Boots" };
const DEF_COND = ["BaseArmour", "BaseEvasion", "BaseEnergyShield"];
// PoE2 filter class names (as in NeverSink's filter); weapon types without a known class are skipped, an unknown class can break the filter.
const WEAPON_CLASS: Record<string, string[]> = {
  Bow: ["Bows"], Crossbow: ["Crossbows"], Dagger: ["Daggers"], Spear: ["Spears"], Staff: ["Staves", "Quarterstaves"], Talisman: ["Talismans"],
  Wand: ["Wands"], Sceptre: ["Sceptres"], "One Hand Mace": ["One Hand Maces"], "Two Hand Mace": ["Two Hand Maces"], "One Hand Sword": ["One Hand Swords"], "Two Hand Sword": ["Two Hand Swords"],
};
const GUIDE_STYLE = ["SetFontSize 42", "SetBorderColor 224 184 102 255", "SetBackgroundColor 20 22 26 240", "PlayEffect Yellow", "MinimapIcon 1 Yellow Star"];
const FIT_STYLE = ["SetFontSize 38", "SetBorderColor 124 207 128 255", "SetBackgroundColor 20 22 26 240", "MinimapIcon 2 Green Circle"];

const q = (xs: Iterable<string>) => [...xs].map((x) => `"${x.replace(/"/g, "")}"`).join(" ");
function block(why: string, conds: string[], style: string[]): string {
  return [`Show # Exile's Augury: ${why}`, ...[...conds, ...style].map((l) => `\t${l}`)].join("\n");
}

/** Show blocks for every stage, to go above a base filter (the first matching block wins). Never hides anything. */
export function lootFilterBlocks(stages: LootFilterStage[], rules: LootFilterRules, data: LootFilterData, craftMinItemLevel = 75): string {
  const out: string[] = [];
  for (const st of stages) {
    const area = [`AreaLevel >= ${st.min}`, ...(st.max !== undefined ? [`AreaLevel <= ${st.max}`] : [])];
    const tag = `${st.label} (area ${st.min}${st.max !== undefined ? `-${st.max}` : "+"})`;
    // Campaign drops come from zones near your level; in maps a base needs the item level for top mods.
    const ilvl = `ItemLevel >= ${st.min >= ENDGAME_AREA ? craftMinItemLevel : Math.max(1, st.min - 5)}`;
    const items = Object.entries(st.build.items).filter(([slot]) => !/^(Flask|Charm|Jewel)/.test(slot));
    if (rules.guideBases) {
      const bases = new Set(items.filter(([, i]) => i.rarity !== "Unique").map(([, i]) => i.baseType));
      if (bases.size) out.push(block(`guide bases, ${tag}`, [...area, "Rarity Normal Magic Rare", `BaseType == ${q(bases)}`], GUIDE_STYLE));
    }
    if (rules.craftBases) {
      const types = (slot: string) => {
        const d = st.build.items[slot] && data.defenceBase(st.build.items[slot].baseType);
        return d ? DEF_COND.filter((_, i) => (d[i] ?? 0) > 0) : [];
      };
      const all = [...new Set(Object.keys(ARMOUR_CLASS).flatMap(types))];
      for (const [slot, cls] of Object.entries(ARMOUR_CLASS)) {
        const want = types(slot).length ? types(slot) : all;
        if (!want.length) continue;
        const def = DEF_COND.map((k) => (want.includes(k) ? `${k} > 0` : `${k} 0`));
        out.push(block(`${slot.toLowerCase()} bases to craft on, ${tag}`, [...area, `Class == "${cls}"`, "Rarity Normal Magic", ilvl, ...def], FIT_STYLE));
      }
    }
    if (rules.weapons) {
      const gated = st.build.mainSkill ? data.skillWeapons(st.build.mainSkill) : undefined;
      const held = st.build.items["Weapon 1"] && data.classOf(st.build.items["Weapon 1"].baseType);
      const types = gated?.length && !gated.includes("None") ? gated : held ? [held] : [];
      const classes = new Set(types.flatMap((t) => WEAPON_CLASS[t] ?? []));
      if (classes.size) out.push(block(`weapons for ${st.build.mainSkill ?? "your build"}, ${tag}`, [...area, `Class == ${q(classes)}`, "Rarity Normal Magic Rare", ilvl], FIT_STYLE));
    }
    if (rules.jewels && st.jewel) out.push(block(`${st.jewel} jewels, ${tag}`, [...area, "Rarity Magic Rare", `BaseType == "${st.jewel}"`], FIT_STYLE));
  }
  return out.join("\n\n");
}

/** The whole filter file: a header, Augury's blocks, then the base filter unchanged. */
export function lootFilterFile(blocks: string, base: string, about: string): string {
  const head = ["#", `# Exile's Augury loot filter: ${about}`, "# Written by Exile's Augury. Edits here are overwritten: change the base filter or the app's settings.", "#"];
  return `${head.join("\n")}\n\n${blocks}\n\n${base}`;
}
