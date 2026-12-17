import { describe, expect, it } from "vitest";
import { evaluateFilter, parseFilter, type FilterItem } from "../src/filterEval.js";

const ring: FilterItem = { class: "Rings", baseType: "Iron Ring", rarity: "Rare", itemLevel: 70, areaLevel: 70 };

describe("filter evaluation", () => {
  it("first match wins; Continue adds its actions and keeps going; later blocks override", () => {
    const b = parseFilter(`
Show # deco
\tRarity Rare
\tSetBorderColor 0 0 0 255
\tSetTextColor 1 2 3
\tContinue
Show # rings # second comment ignored
\tClass == "Rings"
\tSetTextColor 9 9 9 200
\tMinimapIcon 1 Yellow Star
\tPlayEffect Red Temp
Show # never reached
\tSetFontSize 45`);
    const v = evaluateFilter(b, ring);
    expect(v).toMatchObject({ shown: true, block: "rings # second comment ignored", line: 7 });
    expect(v.style).toMatchObject({ fontSize: 32, border: [0, 0, 0, 255], text: [9, 9, 9, 200], icon: { size: 1, colour: "Yellow", shape: "Star" }, beam: { colour: "Red", temp: true } });
  });
  it("Hide, no match and a Continue chain that ends without a final block", () => {
    expect(evaluateFilter(parseFilter("Hide\n\tAreaLevel >= 65\n\tDisableDropSound True"), ring)).toMatchObject({ shown: false, style: { dropSound: false } });
    expect(evaluateFilter(parseFilter("Hide\n\tAreaLevel < 65"), ring)).toMatchObject({ shown: true, line: 0 });
    expect(evaluateFilter(parseFilter("Hide\n\tRarity Rare\n\tContinue"), ring).shown).toBe(false);
  });
  it("conditions: rarity order, == exact vs part of the name, numbers, booleans, mod counts", () => {
    const hit = (cond: string, i: Partial<FilterItem> = {}) => evaluateFilter(parseFilter(`Hide\n\t${cond}`), { ...ring, ...i }).shown === false;
    expect(hit("Rarity >= Magic")).toBe(true);
    expect(hit("Rarity < Rare")).toBe(false);
    expect(hit("Rarity Normal Magic")).toBe(false);
    expect(hit('BaseType "Ring"')).toBe(true);
    expect(hit('BaseType == "Ring"')).toBe(false);
    expect(hit('Class != "Rings" "Belts"')).toBe(false);
    expect(hit("ItemLevel >= 70")).toBe(true);
    expect(hit("ItemLevel > 70")).toBe(false);
    expect(hit("GemLevel 16 17", { gemLevel: 17 })).toBe(true);
    expect(hit("StackSize >= 2")).toBe(false); // unknown property never matches
    expect(hit("Corrupted False")).toBe(true);
    expect(hit("BaseArmour 0")).toBe(true);
    expect(hit("BaseEvasion > 0", { defences: [0, 30, 0] })).toBe(true);
    expect(hit('HasExplicitMod >=2 "of the Sniper" "Merciless"', { mods: ["Merciless", "of the Sniper"] })).toBe(true);
    expect(hit('HasExplicitMod >=2 "of the Sniper" "Merciless"', { mods: ["Merciless"] })).toBe(false);
  });
});
