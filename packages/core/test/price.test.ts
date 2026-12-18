import { describe, expect, it } from "vitest";
import { buyOrCraft, craftCost, craftPlan, formatEx, oddsText, parseItemText, type CraftData } from "../src/index.js";
import crafting from "../../data/generated/crafting.json";

const data = crafting as unknown as CraftData;
const ringBase = { type: "Ring", tags: (crafting.baseTags as Record<string, string[]>)["Ruby Ring"] };
const ring = parseItemText(`Item Class: Rings
Rarity: Rare
Ghoul Band
Ruby Ring
--------
Item Level: 58
--------
+24% to Fire Resistance (implicit)
--------
+18 to maximum Life
Adds 6 to 10 Cold damage to Attacks
+10% to Lightning Resistance
+14 to Dexterity
`, { resolveBase: () => "Ruby Ring" });
const wants = [
  { template: "# to maximum Life", required: true, min: 42 },
  { template: "#% to Cold Resistance", required: true, min: 18 },
  { template: "#% to Lightning Resistance", required: true, min: 10 },
];
const prices = { "Chaos Orb": 12, "Exalted Orb": 1 };

describe("craft odds and prices", () => {
  it("counts the mod families that can still roll: 13 + 18 on this ring, less what it has", () => {
    const p = craftPlan(ring, ringBase, wants, data);
    // life is there but too low: remove it (1 of 4), roll it again (1 of 28); then cold resistance (1 of 27)
    expect(p.steps.slice(0, 2)).toMatchObject([{ currency: "Chaos Orb", oneIn: 112, risk: "risky" }, { currency: "Exalted Orb", oneIn: 27 }]);
    expect(p.aims).toEqual([{ text: "life", step: 1 }, { text: "cold resistance", step: 2 }]);
    expect(p.prefixes[0]).toMatchObject({ low: true, step: 1 });
    expect(craftCost(p, prices)).toMatchObject({ sure: false, oneIn: 112 * 27, ex: 13, lucky: 2, best: { currency: "Exalted Orb", oneIn: 27, text: "cold resistance", only: true } });
  });
  it("an essence on a magic item is a sure craft with an exact price", () => {
    const magic = parseItemText("Item Class: Rings\nRarity: Magic\nRuby Ring of the Fox\n--------\nItem Level: 60\n--------\n+14 to Dexterity\n", { resolveBase: () => "Ruby Ring" });
    const p = craftPlan(magic, ringBase, [wants[1]], data);
    const essence = p.steps[p.aims[0].step! - 1].currency;
    expect(craftCost(p, { [essence]: 3.4 })).toMatchObject({ sure: true, ex: 3.4, lucky: 0 });
    expect(craftCost(p, {})).toMatchObject({ sure: true, ex: undefined });
  });
  it("buys when the tries cost more than the item", () => {
    const c = craftCost(craftPlan(ring, ringBase, wants, data), prices);
    expect(buyOrCraft(c, 30, formatEx, "this ring")).toEqual({ pick: "buy", head: "Buy it for 30 ex.", text: "Don't spend orbs on this ring." });
    expect(buyOrCraft(c, 1e6, formatEx).pick).toBe("craft");
    expect(buyOrCraft(c, undefined, formatEx).pick).toBe("look");
    expect(buyOrCraft({ sure: true, ex: 0.9, lucky: 0 }, 5, formatEx).head).toBe("Craft it for 0.9 ex.");
  });
  it("formats odds and divines", () => {
    expect([27, 112, 3024].map(oddsText)).toEqual(["1 in 27", "1 in 112", "1 in 3,000"]);
    expect([0.89, 3.26, 45, 91000].map((x) => formatEx(x, 254))).toEqual(["0.9 ex", "3.3 ex", "45 ex", "358 div"]);
  });
});
