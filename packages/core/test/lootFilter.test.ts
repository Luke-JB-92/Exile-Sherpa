import { describe, expect, it } from "vitest";
import { DEFAULT_FILTER_RULES, filterBands, lootFilterBlocks, lootFilterFile, type Build, type Guide, type Item } from "../src/index.js";

const item = (baseType: string, rarity: Item["rarity"] = "Rare") => ({ baseType, rarity, mods: [] }) as unknown as Item;
const build = (items: Record<string, Item>, mainSkill?: string) => ({ items, mainSkill }) as unknown as Build;
const data = {
  defenceBase: (b: string) => ({ "Silk Robe": [0, 0, 60], "Wrapped Cap": [0, 0, 20], "Leather Vest": [0, 40, 0] })[b],
  skillWeapons: (s: string) => ({ "Ice Shot": ["Bow"], Spark: undefined })[s],
  classOf: (b: string) => ({ "Gemini Bow": "Bow", "Withered Wand": "Wand" })[b],
};
const stage = (id: string, level: number, source?: "maxroll") => ({ id, label: id, level, code: "", source });

describe("loot filter", () => {
  it("bands: PoB stages run up to their level, one stage from area 65 on (the current one)", () => {
    const g: Guide = { name: "g", stages: [stage("a", 30), stage("b", 60), stage("c", 80), stage("d", 95)] };
    const b = filterBands(g);
    expect(b.map((x) => [x.stage.id, x.min, x.max])).toEqual([["a", 1, 30], ["b", 31, 60], ["c", 61, 64], ["c", 65, undefined]]);
    expect(filterBands(g, g.stages[3]).at(-1)).toMatchObject({ min: 65, stage: { id: "d" } });
  });
  it("bands: Maxroll stages start at their level", () => {
    const g: Guide = { name: "g", stages: [stage("a", 1, "maxroll"), stage("b", 20, "maxroll"), stage("c", 70, "maxroll")] };
    expect(filterBands(g).map((x) => [x.stage.id, x.min, x.max])).toEqual([["a", 1, 19], ["b", 20, 64], ["b", 65, undefined]]);
    expect(filterBands(g, g.stages[2]).at(-1)?.stage.id).toBe("c");
  });
  it("blocks: guide bases, craft bases by defence type, weapon class, jewel colour", () => {
    const b = build({ "Body Armour": item("Silk Robe"), Helmet: item("Wrapped Cap"), Gloves: item("Skull Gloves", "Unique"), "Weapon 1": item("Gemini Bow") }, "Ice Shot");
    const out = lootFilterBlocks([{ label: "Act 2", min: 15, max: 30, build: b, jewel: "Sapphire" }], DEFAULT_FILTER_RULES, data);
    expect(out).toContain('BaseType == "Silk Robe" "Wrapped Cap" "Gemini Bow"');
    expect(out).not.toContain("Skull Gloves");
    expect(out).toContain('Class == "Body Armours"');
    expect(out).toMatch(/Class == "Gloves"[^]*BaseArmour 0\n\tBaseEvasion 0\n\tBaseEnergyShield > 0/);
    expect(out).toContain('Class == "Bows"');
    expect(out).toContain("ItemLevel >= 10");
    expect(out).toContain("AreaLevel >= 15\n\tAreaLevel <= 30");
    expect(out).toContain('BaseType == "Sapphire"');
    expect(out).not.toMatch(/^Hide/m);
  });
  it("blocks: spells fall back to the guide's weapon class; maps need the craft item level; rules can be off", () => {
    const b = build({ "Weapon 1": item("Withered Wand") }, "Spark");
    const out = lootFilterBlocks([{ label: "Maps", min: 65, build: b }], { ...DEFAULT_FILTER_RULES, guideBases: false }, data, 80);
    expect(out).toContain('Class == "Wands"');
    expect(out).toContain("ItemLevel >= 80");
    expect(out).not.toContain("AreaLevel <=");
    expect(out).not.toContain("BaseType ==");
  });
  it("file: Augury's blocks go above the base filter", () => {
    const f = lootFilterFile("Show # x", "Show # base", "guide");
    expect(f.indexOf("Show # x")).toBeLessThan(f.indexOf("Show # base"));
  });
});
