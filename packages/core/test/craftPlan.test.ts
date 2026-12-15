import { describe, expect, it } from "vitest";
import { craftPlan, parseItemText, type CraftData } from "../src/index.js";
import crafting from "../../data/generated/crafting.json";

const data = crafting as unknown as CraftData;
const hoodBase = { type: "Helmet", subType: "Evasion", tags: (crafting.baseTags as Record<string, string[]>)["Shabby Hood"] };
const hood = parseItemText(`Item Class: Helmets
Rarity: Magic
Hale Shabby Hood of the Seal
--------
Evasion Rating: 19
--------
Item Level: 14
--------
+17 to maximum Life
+9% to Cold Resistance
`, { resolveBase: () => "Shabby Hood" });

describe("crafting planner", () => {
  it("shows slots with tiers (1 = best) and plans the missing mods", () => {
    const p = craftPlan(hood, hoodBase, [{ stat: "fireRes", required: true }, { template: "#% increased Evasion Rating", required: false }], data);
    expect(p.prefixes[0]).toMatchObject({ state: "have", name: "Hale", tier: 10, tiers: 10, best: 9 });
    expect(p.suffixes[0]).toMatchObject({ state: "have", name: "of the Seal", tier: 8, tiers: 8 });
    expect(p.suffixes[1]).toMatchObject({ state: "planned", step: 1 });
    expect(p.prefixes[1]).toMatchObject({ state: "planned", name: "Shade's", step: 2 });
    expect(p.steps.map((s) => s.currency)).toEqual(["Lesser Essence of Insulation", "Exalted Orb", "Exalted Orb", "Armourer's Scrap"]);
    expect(p.steps[2].count).toBe(2);
  });
  it("the budget changes the steps: cheap leaves slots open, best adds omen steps", () => {
    const wants = [{ stat: "fireRes" as const, required: true }, { template: "#% increased Evasion Rating", required: false }];
    const cheap = craftPlan(hood, hoodBase, wants, data, "cheap").steps.map((s) => s.currency);
    expect(cheap).toEqual(["Lesser Essence of Insulation", "Exalted Orb", "Armourer's Scrap"]);
    const best = craftPlan(hood, hoodBase, wants, data, "best");
    expect(best.steps.map((s) => s.currency)).toEqual(["Lesser Essence of Insulation", "Omen of Sinistral Exaltation", "Exalted Orb", "Omen of Greater Exaltation", "Exalted Orb", "Armourer's Scrap"]);
    expect(best.prefixes[1]).toMatchObject({ name: "Shade's", step: 3 });
  });
  it("reads the game's tier and side from Ctrl+Alt+C", () => {
    const adv = parseItemText(`Item Class: Helmets
Rarity: Magic
Hale Shabby Hood
--------
Item Level: 14
--------
{ Prefix Modifier "Hale" (Tier: 13) — Life }
+17(10-19) to maximum Life
`, { resolveBase: () => "Shabby Hood" });
    expect(adv.mods[0]).toMatchObject({ affix: "prefix", tier: 13, header: 1 });
    const p = craftPlan(adv, hoodBase, [], data);
    expect(p.steps[0].currency).toBe("Orb of Augmentation");
  });
  it("blocks corrupted and unique items, identifies first", () => {
    expect(craftPlan({ ...hood, corrupted: true }, hoodBase, [], data).blocked).toMatch(/^Corrupted/);
    expect(craftPlan({ ...hood, rarity: "Unique" }, hoodBase, [], data).blocked).toMatch(/^Unique/);
    expect(craftPlan({ ...hood, unidentified: true }, hoodBase, [], data).steps[0].currency).toBe("Scroll of Wisdom");
  });
});
