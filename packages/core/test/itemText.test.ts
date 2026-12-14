import { describe, it, expect } from "vitest";
import { parseItemText, looksLikeItemText } from "../src/index.js";
import { fixture } from "./helpers.js";

describe("Ctrl+C item text parser", () => {
  it("detects item text", () => {
    expect(looksLikeItemText(fixture("items/ring-upgrade.txt"))).toBe(true);
    expect(looksLikeItemText("just text")).toBe(false);
  });
  it("parses a rare ring with implicit and explicit mods", () => {
    const it = parseItemText(fixture("items/ring-upgrade.txt"));
    expect(it).toMatchObject({ itemClass: "Rings", rarity: "Rare", name: "Storm Spiral", baseType: "Sapphire Ring", itemLevel: 74, requiredLevel: 52 });
    expect(it.mods.map((m) => [m.kind, m.template, m.values[0]])).toEqual([
      ["implicit", "#% to Cold Resistance", 24],
      ["explicit", "# to maximum Life", 68],
      ["explicit", "#% to Cold Resistance", 38],
      ["explicit", "# to Dexterity", 21],
    ]);
  });
  it("parses the advanced (Ctrl+Alt+C) format and strips roll ranges", () => {
    const it = parseItemText(fixture("items/ring-advanced.txt"));
    expect(it.mods.map((m) => [m.kind, m.text])).toEqual([
      ["implicit", "+8% to all Elemental Resistances"],
      ["explicit", "+143 to Evasion Rating"],
      ["explicit", "+12 to Strength"],
      ["explicit", "+15% to Cold Resistance"],
    ]);
  });
  it("resolves a magic item's base with a resolver and reads sockets", () => {
    const it = parseItemText(fixture("items/boots-magic.txt"), { resolveBase: (n) => (n.includes("Laced Boots") ? "Laced Boots" : undefined) });
    expect(it).toMatchObject({ rarity: "Magic", baseType: "Laced Boots", name: "Runner's Laced Boots of the Squall", sockets: "S", itemLevel: 66 });
    expect(it.properties["Evasion Rating"]).toBe("98");
    expect(it.mods).toHaveLength(2);
  });
  it("parses a corrupted unique and skips flavour text", () => {
    const it = parseItemText(fixture("items/unique-belt.txt"));
    expect(it).toMatchObject({ rarity: "Unique", name: "Headhunter", baseType: "Heavy Belt", corrupted: true });
    expect(it.mods).toHaveLength(5);
    expect(it.mods[0].kind).toBe("implicit");
    expect(it.mods.slice(1).every((m) => m.kind === "unique")).toBe(true);
    expect(it.mods.some((m) => m.text.includes("Lavianga"))).toBe(false);
  });
  it("parses currency with stack size", () => {
    const it = parseItemText(fixture("items/currency.txt"));
    expect(it).toMatchObject({ rarity: "Currency", baseType: "Exalted Orb", mods: [] });
    expect(it.properties["Stack Size"]).toBe("7/20");
  });
  it("parses unidentified items", () => {
    const it = parseItemText(fixture("items/unid-body.txt"));
    expect(it).toMatchObject({ unidentified: true, rarity: "Rare", baseType: "Quilted Vest", itemLevel: 82, mods: [] });
  });
  it("reads quality, rune, implicit and crafted mods on a weapon", () => {
    const it = parseItemText(fixture("items/weapon-runes.txt"));
    expect(it.quality).toBe(20);
    expect(it.sockets).toBe("S S S");
    expect(it.mods.map((m) => m.kind)).toEqual(["rune", "implicit", "explicit", "explicit", "explicit", "crafted"]);
    expect(it.mods[1]).toMatchObject({ template: "#% increased Projectile Range", values: [-50] });
  });
  it("is robust to unknown lines and junk", () => {
    const it = parseItemText(fixture("items/junk-gloves.txt"));
    expect(it.corrupted).toBe(true);
    expect(it.quality).toBe(12);
    const all = [...it.mods.map((m) => m.text), ...(it.unknownLines ?? [])];
    expect(all).toContain("Some future mod line that the parser has never seen");
    expect(() => parseItemText("Item Class: Weird\nRarity: Mythic\nThing\n--------\n???\n--------\n:::")).not.toThrow();
    expect(() => parseItemText("")).toThrow();
  });
  it("handles Windows line endings", () => {
    const it = parseItemText(fixture("items/ring-upgrade.txt").replace(/\n/g, "\r\n"));
    expect(it.mods).toHaveLength(4);
  });
});
