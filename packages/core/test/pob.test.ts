import { describe, it, expect } from "vitest";
import { decodePobCode, encodePobCode, isPobCode, parsePobCode, parsePobItem, parsePobXml } from "../src/index.js";
import { fixture } from "./helpers.js";

describe("PoB codes", () => {
  it("decodes a URL-safe base64 zlib code to XML", () => {
    const xml = decodePobCode(fixture("pob/character.txt"));
    expect(xml).toContain("<PathOfBuilding2>");
    expect(xml).toBe(fixture("pob/character.xml"));
  });
  it("round-trips encode/decode and tolerates whitespace and missing padding", () => {
    const xml = "<PathOfBuilding2><Build level=\"3\" className=\"Witch\"/></PathOfBuilding2>";
    const code = encodePobCode(xml);
    expect(decodePobCode(`  ${code.replace(/=+$/, "")}\n`)).toBe(xml);
  });
  it("recognises PoB codes and rejects other text", () => {
    expect(isPobCode(fixture("pob/guide-stage-1.txt"))).toBe(true);
    expect(isPobCode("hello world")).toBe(false);
    expect(isPobCode("A".repeat(200))).toBe(false);
    expect(isPobCode(fixture("items/ring-upgrade.txt"))).toBe(false);
  });
});

describe("PoB XML parsing", () => {
  const b = parsePobCode(fixture("pob/character.txt"));
  it("reads class, ascendancy, level and passives", () => {
    expect(b.className).toBe("Ranger");
    expect(b.ascendancy).toBe("Deadeye");
    expect(b.level).toBe(58);
    expect(b.passives.length).toBe(57);
  });
  it("reads saved stat totals", () => {
    expect(b.statsFromPob).toBe(true);
    expect(b.stats).toMatchObject({ life: 1250, coldRes: 61, fireRes: 75, lightningRes: 75, chaosRes: -12, spirit: 100 });
  });
  it("reads skills with supports and levels", () => {
    expect(b.mainSkill).toBe("Lightning Arrow");
    const main = b.skills[0];
    expect(main.gems[0]).toMatchObject({ name: "Lightning Arrow", level: 13, support: false });
    expect(main.gems[1]).toMatchObject({ name: "Chain", support: true });
  });
  it("reads items per slot with mods", () => {
    expect(Object.keys(b.items)).toContain("Ring 2");
    const ring = b.items["Ring 2"];
    expect(ring).toMatchObject({ rarity: "Rare", name: "Ghoul Band", baseType: "Ruby Ring", itemLevel: 50 });
    expect(ring.mods[0]).toMatchObject({ kind: "implicit", template: "#% to Fire Resistance", values: [25] });
    expect(ring.mods.map((m) => m.template)).toContain("#% to Chaos Resistance");
  });
  it("handles a unique item and PoB mod tags, ranges and variants", () => {
    const it = parsePobItem(`Rarity: UNIQUE
Test Unique
Heavy Belt
Variant: Old
Variant: Current
Selected Variant: 2
Item Level: 80
Quality: 20
Implicits: 1
{tags:attribute}{range:0.5}+(20-30) to Strength
{variant:1}+10 to maximum Life
{variant:2}{range:1}+(50-70) to maximum Life
{crafted}+15% to Cold Resistance
{enchant}Allocates Cooked
Corrupted`);
    expect(it.rarity).toBe("Unique");
    expect(it.name).toBe("Test Unique");
    expect(it.quality).toBe(20);
    expect(it.corrupted).toBe(true);
    expect(it.mods.map((m) => m.text)).toEqual(["+25 to Strength", "+70 to maximum Life", "+15% to Cold Resistance", "Allocates Cooked"]);
    expect(it.mods.map((m) => m.kind)).toEqual(["implicit", "unique", "crafted", "enchant"]);
  });
  it("tolerates a minimal or older document", () => {
    const b2 = parsePobXml(`<?xml version="1.0"?><PathOfBuilding><Build level="12" className="Monk" ascendClassName="None"/></PathOfBuilding>`);
    expect(b2).toMatchObject({ className: "Monk", ascendancy: undefined, level: 12, passives: [], skills: [], items: {}, statsFromPob: false });
  });
});
