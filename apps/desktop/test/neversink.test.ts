import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { evaluateFilter, parseFilter, type FilterItem } from "@exile-sherpa/core";

// The bundled NeverSink filter through our evaluator: outcomes checked by hand against its blocks.
const blocks = parseFilter(readFileSync(join(__dirname, "../src/main/neversink-regular.filter.txt"), "utf8"));
const at = (i: Omit<FilterItem, "areaLevel">, areaLevel: number) => evaluateFilter(blocks, { ...i, areaLevel });
const hood: Omit<FilterItem, "areaLevel"> = { class: "Helmets", baseType: "Shabby Hood", rarity: "Normal", itemLevel: 80, defences: [0, 20, 0], width: 2, height: 2 };

describe("NeverSink's Regular filter", () => {
  it("parses every block", () => expect(blocks.length).toBeGreaterThan(400));
  it("hides normal gear in maps but shows it while levelling", () => {
    expect(at(hood, 80)).toMatchObject({ shown: false, block: "$type->hidelayer $tier->normalmagicendgame" });
    expect(at({ ...hood, itemLevel: 10 }, 10).shown).toBe(true);
  });
  it("gives a Divine Orb its top style and an uncut level 19 gem a beam", () => {
    expect(at({ class: "Stackable Currency", baseType: "Divine Orb", rarity: "Normal", stackSize: 1 }, 80).style).toMatchObject({ fontSize: 45, beam: { colour: "Red" }, icon: { shape: "Star" } });
    expect(at({ class: "Uncut Skill Gems", baseType: "Uncut Skill Gem", rarity: "Normal", gemLevel: 19 }, 80).style.beam?.colour).toBe("Cyan");
  });
  it("applies the rare decorator (Continue) before the rare's own block", () => {
    const v = at({ ...hood, rarity: "Rare" }, 80);
    expect(v.shown).toBe(true);
    expect(v.style.border).toEqual([0, 0, 0, 255]);
  });
});
