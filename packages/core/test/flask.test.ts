import { describe, expect, it } from "vitest";
import { itemVerdict, parseItemText, parsePobCode, type Build, type Item } from "../src/index.js";
import basesJson from "../../data/generated/bases.json";
import { fixture } from "./helpers.js";

const bases = (basesJson as { bases: Record<string, { type: string; subType?: string; f?: number[] }> }).bases;
const flaskBase = (t: string) => (bases[t]?.f ? { subType: bases[t].subType, f: bases[t].f! } : undefined);
const base = parsePobCode(fixture("pob/character.txt"));
const item = (cls: string, baseType: string, mods: string[], q = 0) =>
  parseItemText(`Item Class: ${cls}\nRarity: Magic\n${baseType}\n--------\n${q ? `Quality: +${q}% (augmented)\n--------\n` : ""}Item Level: 30\n--------\n${mods.join("\n")}\n`, { resolveBase: () => baseType });
const wearing = (items: Record<string, Item>): Build => ({ ...base, items: { ...Object.fromEntries(Object.entries(base.items).filter(([s]) => !/^(Flask|Charm)/.test(s))), ...items } });
const judge = (it: Item, ch: Build, gd?: Build) => itemVerdict(it, { character: ch, stageBuild: gd, baseClass: bases[it.baseType].type, flaskBase });

describe("flasks", () => {
  const old = item("Life Flasks", "Medium Life Flask", []);
  it("more life per use is an upgrade to Flask 1, with the numbers", () => {
    const v = judge(item("Life Flasks", "Greater Life Flask", ["40% increased Amount Recovered"]), wearing({ "Flask 1": old }));
    expect(v.verdict).toBe("Equip");
    expect(v.slot).toBe("Flask 1");
    expect(v.reasons[0]).toMatch(/^\+ recovers \d+ life per use \(yours \d+\)$/);
  });
  it("a mana flask goes to Flask 2; fewer uses for the same amount is not an upgrade", () => {
    expect(judge(item("Mana Flasks", "Medium Mana Flask", []), wearing({ "Flask 1": old })).slot).toBe("Flask 2");
    const v = judge(item("Life Flasks", "Medium Life Flask", ["40% increased Charges per use"]), wearing({ "Flask 1": old }));
    expect(v.verdict).not.toBe("Equip");
    expect(v.reasons.join("\n")).toContain("- 4 uses per fill (yours 6)");
  });
  it("a mod the guide's flask has tips a close call", () => {
    const instant = item("Life Flasks", "Medium Life Flask", ["20% of Recovery applied Instantly"]);
    const guide = wearing({ "Flask 1": instant });
    expect(judge(instant, wearing({ "Flask 1": old }), guide).reasons).toContain("+ guide flask mod: 20% of Recovery applied Instantly");
  });
});

describe("charms", () => {
  const golden = item("Charms", "Golden Charm", []);
  it("empty slot: any charm fills it", () => {
    expect(judge(item("Charms", "Stone Charm", []), wearing({})).reasons[0]).toBe("+ fills your empty charm slot (stun)");
  });
  it("no guide charms: the general order decides (freeze beats rarity)", () => {
    const v = judge(item("Charms", "Thawing Charm", []), wearing({ "Charm 1": golden }));
    expect(v.verdict).toBe("Equip");
    expect(v.reasons[0]).toBe("+ Thawing Charm (freeze) is generally more useful than your Golden Charm");
    expect(judge(golden, wearing({ "Charm 1": item("Charms", "Thawing Charm", []) })).verdict).not.toBe("Equip");
  });
  it("the guide's charm types win over the general order", () => {
    const guide = wearing({ "Charm 1": golden });
    expect(judge(golden, wearing({ "Charm 1": item("Charms", "Thawing Charm", []) }), guide).verdict).toBe("Equip");
  });
  it("same type: compared on duration and uses", () => {
    const v = judge(item("Charms", "Thawing Charm", ["30% increased Duration"]), wearing({ "Charm 1": item("Charms", "Thawing Charm", []) }));
    expect(v.verdict).toBe("Equip");
    expect(v.reasons[0]).toBe("+ lasts 3.9s (yours 3.0s)");
  });
});
