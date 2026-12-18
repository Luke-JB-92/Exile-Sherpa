import { describe, it, expect } from "vitest";
import { gearDoll, parseItemText, type Build, type RankContext } from "../src/index.js";

const item = (cls: string, base: string, mods: string[] = []) =>
  parseItemText(`Item Class: ${cls}\nRarity: Magic\n${base}\n--------\nItem Level: 40\n--------\n${mods.join("\n")}\n`, { resolveBase: (n) => n });
const build = (items: Build["items"]): Build => ({ className: "Ranger", level: 40, passives: [], skills: [], items, stats: {}, statsFromPob: false });
const doll = (mine: Build["items"], guide: Build["items"]) =>
  gearDoll({ character: build(mine), stageBuild: build(guide), stage: { id: "s", label: "s", level: 50, code: "" } } as RankContext, [], []);

describe("flasks and charms on the gear doll", () => {
  it("a charm counts when you wear that type in any charm slot", () => {
    const d = doll({ "Charm 2": item("Charms", "Thawing Charm") }, { "Charm 1": item("Charms", "Thawing Charm"), "Charm 2": item("Charms", "Stone Charm") });
    expect(d.find((x) => x.slot === "Charm 1")?.state).toBe("ok");
    expect(d.find((x) => x.slot === "Charm 2")).toMatchObject({ state: "mods", short: "Stone Charm" });
    expect(d.find((x) => x.slot === "Charm 3")?.state).toBe("ok"); // no guide charm there
  });
  it("a flask misses the guide flask's mods, or the flask itself", () => {
    const guide = { "Flask 1": item("Life Flasks", "Medium Life Flask", ["40% increased Amount Recovered"]) };
    const d1 = doll({ "Flask 1": item("Life Flasks", "Medium Life Flask") }, guide).find((x) => x.slot === "Flask 1");
    expect(d1).toMatchObject({ state: "mods", item: "Medium Life Flask" });
    expect(d1?.bars[0]?.vals).toBe("0 of 40%");
    expect(doll({}, guide).find((x) => x.slot === "Flask 1")).toMatchObject({ state: "mods", short: "guide: Medium Life Flask" });
    expect(doll({ "Flask 1": item("Life Flasks", "Medium Life Flask", ["45% increased Amount Recovered"]) }, guide).find((x) => x.slot === "Flask 1")?.state).toBe("ok");
  });
});
