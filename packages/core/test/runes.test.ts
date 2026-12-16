import { describe, it, expect } from "vitest";
import { parseItemText, parsePobCode, runeSockets, runeStep, type CraftData } from "../src/index.js";
import { fixture } from "./helpers.js";
import crafting from "../../data/generated/crafting.json";

const data = crafting as unknown as CraftData;
const character = { ...parsePobCode(fixture("pob/character.txt")), level: 31 };
const weaponBase = (b: string) => (b === "Dualstring Bow" ? [19, 35, 0, 0, 1.15, 6.45] : undefined);
const defenceBase = (b: string) => (b === "Rhoahide Coat" ? [0, 106, 0] : undefined);
const ctx = { character, weaponBase, defenceBase, baseClass: "Bow" };

// Lukas's bow (16 Dec 2026), two empty rune sockets.
const bow = (runes = "") =>
  parseItemText(
    `Item Class: Bows\nRarity: Rare\nBlood Mark\nDualstring Bow\n--------\nPhysical Damage: 52-94\n--------\nSockets: S S \n--------\nItem Level: 31\n--------\n${runes}30% increased Physical Damage\n+66 to Accuracy Rating\n69% increased Physical Damage\nAdds 7 to 12 Physical Damage\n+12% to Critical Damage Bonus\n29% increased Critical Hit Chance\n`,
    { resolveBase: (n) => n },
  );

describe("rune advisor", () => {
  it("reads rune sockets", () => expect(runeSockets(bow())).toBe(2));

  it("bow: flat physical (Tempered) wins on a 99% increased physical bow; of the counted runes, Lesser Iron beats Lesser Glacial", () => {
    const s = runeStep(bow(), "Weapon 1", ctx, data, { "Lesser Iron Rune": 4, "Lesser Glacial Rune": 3 });
    expect(s).toMatchObject({ currency: "Greater Tempered Rune", count: 2, risk: "safe" });
    expect(s?.text).toMatch(/^One in each of the 2 rune sockets: \+\d+% weapon DPS/);
    expect(s?.text).toContain("Of the runes you counted, Lesser Iron Rune is best (+14%)");
  });

  it("below the level of normal runes: Lesser runes only; soul cores only when owned", () => {
    const low = { ...ctx, character: { ...character, level: 12 } };
    expect(runeStep(bow(), "Weapon 1", low, data)?.currency).toBe("Lesser Tempered Rune");
    expect(runeStep(bow(), "Weapon 1", low, data, { "Lesser Iron Rune": 1 })?.text).toContain("Of the runes you counted, Lesser Iron Rune is best (+14%)");
    expect(runeStep(bow(), "Weapon 1", low, data)?.text).not.toMatch(/Soul Core/);
  });

  it("no step once the best runes are in, and none without sockets", () => {
    expect(runeStep(bow("Adds 9 to 12 Physical Damage (rune)\nAdds 9 to 12 Physical Damage (rune)\n"), "Weapon 1", ctx, data)).toBeUndefined();
    const noSockets = { ...bow(), sockets: undefined };
    expect(runeStep(noSockets, "Weapon 1", ctx, data)).toBeUndefined();
  });

  it("names the guide's stat when the guide's weapon has the rune's stat", () => {
    const guide = { ...character, items: { "Weapon 1": parseItemText("Item Class: Bows\nRarity: Rare\nG\nDualstring Bow\n--------\nItem Level: 80\n--------\nAdds 20 to 30 Physical Damage\n", { resolveBase: (n) => n }) } };
    expect(runeStep(bow(), "Weapon 1", { ...ctx, stageBuild: guide }, data)?.text).toContain("Your guide's Weapon 1 has added Physical Damage too, so it counts extra.");
    expect(runeStep(bow(), "Weapon 1", ctx, data)?.text).not.toContain("Your guide's");
  });

  it("armour: a resistance rune where the character lacks resistance, an armour line otherwise", () => {
    const coat = parseItemText("Item Class: Body Armours\nRarity: Rare\nCorruption Skin\nRhoahide Coat\n--------\nEvasion Rating: 180\n--------\nSockets: S \n--------\nItem Level: 22\n--------\n+10 to maximum Life\n", { resolveBase: (n) => n });
    const s = runeStep(coat, "Body Armour", { ...ctx, baseClass: "Body Armour" }, data);
    expect(s?.count).toBe(1);
    expect(s?.text).toMatch(/^In the rune socket: /);
  });
});
