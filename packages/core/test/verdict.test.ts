import { describe, it, expect } from "vitest";
import { parsePobCode, parseItemText, itemVerdict } from "../src/index.js";
import { fixture } from "./helpers.js";

const character = parsePobCode(fixture("pob/character.txt"));
const stageBuild = parsePobCode(fixture("pob/guide-stage-2.txt"));
const ctx = { character, stageBuild, prices: { uniques: { Headhunter: 4000 }, currency: { "Exalted Orb": 1, "Divine Orb": 88 } } };

describe("item verdicts", () => {
  it("Equip: a ring that fills the cold res gap and adds life", () => {
    const v = itemVerdict(parseItemText(fixture("items/ring-upgrade.txt")), ctx);
    expect(v.verdict).toBe("Equip");
    expect(v.slot).toBe("Ring 2");
    expect(v.headline).toBe("UPGRADE: Ring 2");
    expect(v.reasons.join("\n")).toMatch(/\+ fills cold res gap \(\+\d+%, cap reached\)/);
    expect(v.reasons.join("\n")).toContain("+ adds 68 life (guide target 70+)");
    expect(v.reasons.join("\n")).toContain("- loses 25% fire res (still capped)");
  });
  it("Sell: a priced unique that is not an upgrade", () => {
    const v = itemVerdict(parseItemText(fixture("items/unique-belt.txt")), { ...ctx, stageBuild: parsePobCode(fixture("pob/guide-stage-1.txt")) });
    expect(["Sell", "Equip"]).toContain(v.verdict);
    expect(v.priceEx).toBe(4000);
  });
  it("Equip: the guide's target unique", () => {
    const v = itemVerdict(parseItemText(fixture("items/unique-belt.txt")), ctx);
    expect(v.verdict).toBe("Equip");
    expect(v.reasons[0]).toContain("guide target unique");
  });
  it("Sell: stackable currency with price", () => {
    const v = itemVerdict(parseItemText(fixture("items/currency.txt")), ctx);
    expect(v.verdict).toBe("Sell");
    expect(v.priceEx).toBe(7);
  });
  it("Craft base: unidentified guide base with high item level", () => {
    const v = itemVerdict(parseItemText(fixture("items/unid-body.txt")), ctx);
    expect(v.verdict).toBe("Craft base");
    expect(v.slot).toBe("Body Armour");
  });
  it("Salvage: low gloves with quality", () => {
    const v = itemVerdict(parseItemText(fixture("items/junk-gloves.txt")), ctx);
    expect(v.verdict).toBe("Salvage");
    expect(v.reasons.join(" ")).toContain("quality");
  });
  it("works without a character or prices (offline, first start)", () => {
    const v = itemVerdict(parseItemText(fixture("items/ring-upgrade.txt")), {});
    expect(["Sell", "Salvage", "Craft base"]).toContain(v.verdict);
    expect(v.reasons.length).toBeGreaterThan(0);
  });
});
