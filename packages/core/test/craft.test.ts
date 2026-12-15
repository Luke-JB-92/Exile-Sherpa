import { describe, expect, it } from "vitest";
import { craftKind, craftSteps, makeMod, type Item } from "../src/index.js";

const item = (rarity: Item["rarity"], mods: number, extra: Partial<Item> = {}): Item => ({
  rarity,
  baseType: "Leather Vest",
  properties: {},
  mods: Array.from({ length: mods }, () => makeMod("+# to maximum Life", "explicit")),
  corrupted: false,
  unidentified: false,
  ...extra,
});

describe("crafting assistant", () => {
  it("knows the item kind", () => {
    expect(craftKind("Weapon 1", "Long Quarterstaff")).toBe("weapon");
    expect(craftKind("Wands", "Acrid Wand")).toBe("caster");
    expect(craftKind("Ring 1", "Ruby Ring")).toBe("jewellery");
    expect(craftKind("Body Armour", "Leather Vest")).toBe("armour");
  });
  it("steps by rarity and mod count", () => {
    expect(craftSteps(item("Normal", 0), "armour")[0]).toMatch(/^Orb of Transmutation/);
    expect(craftSteps(item("Magic", 1), "armour")[0]).toMatch(/^Orb of Augmentation/);
    expect(craftSteps(item("Magic", 2), "armour")[0]).toMatch(/^Regal Orb/);
    expect(craftSteps(item("Rare", 4), "armour")[0]).toBe("Exalted Orb: adds a mod (room for 2 more).");
    expect(craftSteps(item("Rare", 6), "armour")[0]).toMatch(/^Full/);
    expect(craftSteps(item("Rare", 6, { corrupted: true }), "armour")).toEqual(["Corrupted: it can't be changed any more."]);
    expect(craftSteps(item("Unique", 4), "armour")).toEqual([]);
  });
  it("an essence for a missing resistance, on armour and jewellery only; quality last", () => {
    const s = craftSteps(item("Magic", 2, { quality: 5 }), "armour", ["coldRes"]);
    expect(s[0]).toMatch(/^Essence of Thawing/);
    expect(s.at(-1)).toBe("Armourer's Scrap: quality to 20% (now 5%).");
    expect(craftSteps(item("Magic", 2), "weapon", ["coldRes"])[0]).toMatch(/^Regal Orb/);
  });
});
