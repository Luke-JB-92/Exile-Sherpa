import { describe, expect, it } from "vitest";
import { evaluateFilter, parseFilter, type FilterStyle } from "../src/filterEval.js";
import { filterCatalog, lookBlocks, styleActions, type ItemLook } from "../src/filterLooks.js";

const style: FilterStyle = {
  fontSize: 45,
  text: [255, 0, 0, 255],
  border: [255, 0, 0, 255],
  background: [255, 255, 255, 255],
  icon: { size: 0, colour: "Red", shape: "Star" },
  beam: { colour: "Red", temp: true },
  sound: { id: "6", volume: 300, via: "PlayAlertSound" },
  dropSound: false,
};

describe("item looks", () => {
  it("writes a style the parser reads back the same", () => {
    const [b] = parseFilter(`Show\n${styleActions(style).map((a) => `\t${a}`).join("\n")}`);
    expect(evaluateFilter([b], { class: "X", baseType: "Y", rarity: "Normal", areaLevel: 1 }).style).toEqual(style);
  });
  it("leaves out values the game doesn't take, so nothing can add a line", () => {
    const bad = {
      fontSize: 99,
      text: [300, 0, 0, 255],
      icon: { size: 5, colour: "Red", shape: "Star" },
      beam: { colour: "Red\nShow", temp: false },
      sound: { id: '1"\nHide', volume: 50, via: "PlayAlertSound" },
      dropSound: true,
    } as unknown as FilterStyle;
    expect(styleActions(bad)).toEqual(["SetFontSize 45"]);
    const looks = { 'Divine Orb"\nHide': { style }, "Exalted Orb": { hide: true, rarity: "Rare\n" }, Gold: { hide: true } } as unknown as Record<string, ItemLook>;
    expect(lookBlocks(looks)).toBe('Hide # You hid: Gold\n\tBaseType == "Gold"\n');
  });
  it("the user's blocks win: a hidden item, a rarity-only look", () => {
    const f = parseFilter(
      `${lookBlocks({ "Orb of Transmutation": { hide: true, style }, "Vaal Regalia": { rarity: "Rare", style } })}\nShow\n\tSetFontSize 30`,
    );
    const item = (baseType: string, rarity: "Normal" | "Rare" = "Normal") => evaluateFilter(f, { class: "X", baseType, rarity, areaLevel: 80 });
    expect(item("Orb of Transmutation").shown).toBe(false);
    expect(item("Vaal Regalia", "Rare").style.fontSize).toBe(45);
    expect(item("Vaal Regalia").style.fontSize).toBe(30);
  });
  it("catalog: classes the base filter agrees on, gear from the data, extras", () => {
    const f = parseFilter(
      'Show\n\tClass == "Incubators" "Stackable Currency"\n\tBaseType == "Chaos Orb" "Some Incubator"\nShow\n\tClass == "Incubators"\n\tBaseType == "Some Incubator"\nShow\n\tBaseType == "Mystery"',
    );
    const c = filterCatalog(f, [{ name: "Vaal Regalia", cls: "Body Armours" }]);
    const by = (n: string) => c.find((i) => i.name === n);
    expect(by("Chaos Orb")).toEqual({ name: "Chaos Orb", cls: "Stackable Currency", group: "Currency" });
    expect(by("Some Incubator")?.cls).toBe("Incubators");
    expect(by("Mystery")).toEqual({ name: "Mystery", cls: "", group: "Other" });
    expect(by("Vaal Regalia")?.group).toBe("Gear bases");
    expect(by("Waystone (Tier 16)")?.group).toBe("Waystones");
    expect(by("Uncut Skill Gem")?.group).toBe("Gems");
  });
});
