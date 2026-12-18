import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { evaluateFilter, parseFilter } from "../src/filterEval.js";
import { DEFAULT_FILTER_RULES, filterBands, lootFilterBlocks, lootFilterFile, lootFilterRules, composeByArea, neverSinkVersion, compareVersions, type Build, type Guide, type Item } from "../src/index.js";

const item = (baseType: string, rarity: Item["rarity"] = "Rare") => ({ baseType, rarity, mods: [] }) as unknown as Item;
const build = (items: Record<string, Item>, mainSkill?: string, gemLevel = 0) =>
  ({ items, mainSkill, skills: gemLevel ? [{ enabled: true, gems: [{ name: mainSkill, level: gemLevel, enabled: true, support: false }] }] : [] }) as unknown as Build;
const data = {
  defenceBase: (b: string) => ({ "Silk Robe": [0, 0, 60], "Wrapped Cap": [0, 0, 20], "Leather Vest": [0, 40, 0] })[b],
  skillWeapons: (s: string) => ({ "Ice Shot": ["Bow"], Spark: undefined })[s],
  // Every name is a real base here except a unique's own name.
  classOf: (b: string) => ({ "Gemini Bow": "Bow", "Withered Wand": "Wand" })[b] ?? (b === "Hyrri's Ire" ? undefined : "Other"),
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
    expect(out).not.toMatch(/Rarity Normal Magic Rare\n\tBaseType == [^\n]*Skull Gloves/);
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
  it("blocks: quarterstaff skills get quarterstaves only, spells with a staff caster staves only", () => {
    const d = { ...data, classOf: (b: string) => (/Staff|Quarterstaff/.test(b) ? "Staff" : "Other"), skillWeapons: (s: string) => (s === "Tempest Flurry" ? ["Staff"] : undefined) };
    const classes = (base: string, skill: string) => /Class == ("(?:Staves|Quarterstaves)".*)/.exec(lootFilterBlocks([{ label: "Maps", min: 65, build: build({ "Weapon 1": item(base) }, skill) }], DEFAULT_FILTER_RULES, d))?.[1];
    expect(classes("Wrapped Quarterstaff", "Tempest Flurry")).toBe('"Quarterstaves"');
    expect(classes("Ashen Staff", "Fireball")).toBe('"Staves"');
  });
  it("blocks: unique bases, flasks and charms, uncut gems at the main skill's level, runes", () => {
    const b = build({ Gloves: item("Skull Gloves", "Unique"), "Flask 1": item("Medium Life Flask", "Magic"), "Charm 1": item("Thawing Charm", "Normal") }, "Ice Shot", 11);
    const out = lootFilterBlocks([{ label: "Act 2", min: 15, max: 30, build: b, runes: ["Storm Rune", "Storm Rune", "Iron Rune"] }], DEFAULT_FILTER_RULES, data);
    expect(out).toMatch(/Rarity Unique\n\tBaseType == "Skull Gloves"/);
    expect(out).toContain('BaseType == "Medium Life Flask" "Thawing Charm"');
    expect(out).toContain('BaseType == "Uncut Skill Gem"\n\tGemLevel >= 11');
    expect(out).toContain('Class == "Augment"\n\tBaseType == "Storm Rune" "Iron Rune"');
  });
  it("blocks: skip names that aren't real bases (a guide giving a unique's own name)", () => {
    const b = build({ "Body Armour": item("Hyrri's Ire", "Unique"), Helmet: item("Hyrri's Ire"), Gloves: item("Skull Gloves", "Unique") });
    const out = lootFilterBlocks([{ label: "Maps", min: 65, build: b }], DEFAULT_FILTER_RULES, data);
    expect(out).not.toContain("Hyrri's Ire");
    expect(out).toMatch(/Rarity Unique\n\tBaseType == "Skull Gloves"/);
  });
  it("rules: preview examples come from the guide, gold for what it names", () => {
    const b = build({ "Body Armour": item("Silk Robe"), Belt: item("Heavy Belt", "Unique") }, "Ice Shot", 9);
    const r = lootFilterRules({ label: "x", min: 1, max: 30, build: b, runes: ["Storm Rune"] }, DEFAULT_FILTER_RULES, data);
    expect(r.map((x) => [x.rule, x.example.name, x.example.kind, x.guide])).toEqual([
      ["guideBases", "Silk Robe", "Rare", true],
      ["craftBases", "Helmet", "Normal", false],
      ["craftBases", "Body Armour", "Normal", false],
      ["craftBases", "Gloves", "Normal", false],
      ["craftBases", "Boots", "Normal", false],
      ["weapons", "Bow", "Rare", false],
      ["uniques", "Heavy Belt", "Unique", true],
      ["gems", "Uncut Skill Gem (Level 9)", "Gem", false],
      ["runes", "Storm Rune", "Currency", false],
    ]);
  });
  it("rules: preview examples skip the guide's own bases and match the defence type", () => {
    const d = { ...data, basesOfType: (t: string) => ({ "Body Armour": ["Silk Robe", "Leather Vest", "Plain Robe"], Bow: ["Gemini Bow", "Crude Bow"] })[t] ?? [] };
    d.defenceBase = (b: string) => ({ "Silk Robe": [0, 0, 60], "Leather Vest": [0, 40, 0], "Plain Robe": [0, 0, 30] })[b];
    const b = build({ "Body Armour": item("Silk Robe"), "Weapon 1": item("Gemini Bow") }, "Ice Shot");
    const r = lootFilterRules({ label: "x", min: 1, max: 30, build: b }, DEFAULT_FILTER_RULES, d);
    expect(r.find((x) => x.why.startsWith("body armour"))?.example.name).toBe("Plain Robe");
    expect(r.find((x) => x.rule === "weapons")?.example.name).toBe("Crude Bow");
  });
  it("gems, runes, uniques: keep the base filter's beam and sound, split where they change", () => {
    const base = parseFilter(`Show
\tGemLevel >= 18
\tBaseType "Uncut Skill Gem"
\tPlayEffect Red
\tCustomAlertSound "drop.mp3" 200
Show
\tRarity Unique
\tPlayAlertSound 3 300
\tPlayEffect Brown`);
    const b = build({ Belt: item("Heavy Belt", "Unique") }, "Ice Shot", 16);
    const blocks = lootFilterBlocks([{ label: "x", min: 1, max: 30, build: b, runes: ["Storm Rune"] }], DEFAULT_FILTER_RULES, data, 75, base);
    const gems = blocks.split("\n\n").filter((x) => x.includes("Uncut Skill Gem"));
    expect(gems).toHaveLength(2);
    expect(gems[0]).toMatch(/level 16-17,[^]*GemLevel >= 16\n\tGemLevel <= 17\n[^]*MinimapIcon 2 Green Circle$/);
    expect(gems[1]).toMatch(/level 18\+,[^]*GemLevel >= 18\n[^]*\tPlayEffect Red\n\tCustomAlertSound "drop.mp3" 200$/);
    // the guide's own gold beam stays; only the sound comes from the base filter
    expect(blocks).toMatch(/BaseType == "Heavy Belt"[^]*PlayEffect Yellow[^]*PlayAlertSound 3 300/);
    expect(blocks).not.toContain("PlayEffect Brown");
  });
  it("composeByArea: ranges per part, impossible blocks and comments dropped, equal neighbours merged", () => {
    const a = "# head\nShow # all\n\tRarity Rare\n#\tcommented\n\nShow # maps\n\tAreaLevel >= 65\n\tSetFontSize 40\n#Show # off\n#\tRarity Normal";
    const b = "Hide # strict\n\tRarity Normal\nShow # campaign\n\tAreaLevel <= 64";
    expect(composeByArea([{ text: a, label: "A", min: 1, max: 64 }, { text: a, label: "A", min: 65 }])).toBe(a);
    const out = composeByArea([{ text: a, label: "Regular", min: 1, max: 64 }, { text: b, label: "Strict", min: 65 }]);
    expect(out).toContain("Show # all\n\tAreaLevel <= 64\n\tRarity Rare\n");
    expect(out).not.toContain("Show # maps"); // AreaLevel >= 65 can't match in 1-64
    expect(out).not.toContain("commented");
    expect(out).toContain("# Strict, area 65+");
    expect(out).toContain("Hide # strict\n\tAreaLevel >= 65\n\tRarity Normal");
    expect(out).not.toContain("Show # campaign");
    // parses and evaluates as one filter
    const f = parseFilter(out);
    expect(evaluateFilter(f, { class: "Rings", baseType: "Iron Ring", rarity: "Normal", areaLevel: 70 }).shown).toBe(false);
    expect(evaluateFilter(f, { class: "Rings", baseType: "Iron Ring", rarity: "Normal", areaLevel: 20 }).shown).toBe(true);
  });
  it("neverSinkVersion accepts only a whole NeverSink filter of the right strictness", () => {
    const ns = readFileSync(join(__dirname, "../../../apps/desktop/src/main/neversink-strict.filter.txt"), "utf8");
    expect(neverSinkVersion(ns, "strict")).toMatch(/^\d+\.\d+/);
    expect(neverSinkVersion(ns, "regular")).toBeUndefined();
    expect(neverSinkVersion(ns.slice(0, 90_000), "strict")).toBeUndefined();
    expect(neverSinkVersion("<html>404: Not Found</html>", "strict")).toBeUndefined();
    expect([compareVersions("1.0.10", "1.0.9"), compareVersions("1.0.1a", "1.0.1b"), compareVersions("1.0.1", "1.0.1")]).toEqual([1, -1, 0]);
  });
  it("file: Augury's blocks go above the base filter", () => {
    const f = lootFilterFile("Show # x", "Show # base", "guide");
    expect(f.indexOf("Show # x")).toBeLessThan(f.indexOf("Show # base"));
  });
});
