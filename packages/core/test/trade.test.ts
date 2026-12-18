import { describe, it, expect } from "vitest";
import { buildTradeUrl, filterForMod, makeMod, parseItemText, similarItemUrl } from "../src/index.js";
import { resolveBase, tradeCategory, tradeStats } from "@exile-sherpa/data";

const query = (url: string) => JSON.parse(new URL(url).searchParams.get("q")!).query;
const filter = (text: string) => filterForMod(makeMod(text, "explicit"), tradeStats)!;

describe("trade searches", () => {
  it("includes instant buyout, skips uniques and items above the character's level", () => {
    const q = query(buildTradeUrl({ league: "Standard", slot: "Belt", filters: [filter("+50 to maximum Life")], maxLevel: 45 }));
    expect(q.status.option).toBe("available");
    expect(q.filters.type_filters.filters).toEqual({ rarity: { option: "nonunique" }, category: { option: "accessory.belt" } });
    expect(q.filters.req_filters.filters.lvl).toEqual({ max: 45 });
    expect(q.stats[0]).toMatchObject({ type: "and", filters: [{ value: { min: 40 } }] });
  });

  it("offers both ids of a mod that can be local, and counts it once", () => {
    const evasion = filter("15% increased Evasion Rating");
    expect(evasion.alt).toBeDefined();
    const q = query(buildTradeUrl({ league: "Standard", slot: "Amulet", filters: [evasion, filter("+50 to maximum Life")] }));
    expect(q.stats[0]).toMatchObject({ type: "count", value: { min: 2 } });
    expect(q.stats[0].filters).toHaveLength(3);
  });

  it("asks for all of 3 mods, but not for every one of 4 or more", () => {
    const four = ["+50 to maximum Life", "+50 to maximum Mana", "+20% to Fire Resistance", "+20% to Cold Resistance"].map(filter);
    expect(query(buildTradeUrl({ league: "Standard", slot: "Belt", filters: four.slice(0, 3) })).stats[0].type).toBe("and");
    expect(query(buildTradeUrl({ league: "Standard", slot: "Belt", filters: four })).stats[0].value).toEqual({ min: 3 });
  });

  it("compares added damage by its average", () => {
    expect(filter("Adds 10 to 20 Cold Damage").min).toBe(12);
    expect(filter("Adds 1 to 1 Cold Damage").min).toBeUndefined();
  });

  it("similar items: the weapon's category, without its downsides", () => {
    const bow = parseItemText(
      ["Item Class: Bows", "Rarity: Rare", "Doom Song", "Cultist Bow", "--------", "Item Level: 50", "--------", "68% increased Physical Damage", "Adds 10 to 20 Cold Damage", "15% reduced Attribute Requirements", "+30 to Accuracy Rating"].join("\n"),
      { resolveBase },
    )!;
    const q = query(similarItemUrl(bow, { league: "Standard", slot: "Weapon 1", category: tradeCategory(bow.baseType) }, tradeStats));
    expect(q.filters.type_filters.filters.category.option).toBe("weapon.bow");
    expect(q.type).toBeUndefined();
    expect(q.stats[0]).toMatchObject({ type: "count", value: { min: 2 } });
    expect(q.stats[0].filters.map((f: { id: string }) => f.id)).not.toContain(tradeStats["#% increased Attribute Requirements"].explicit);
  });

  it("trade categories for weapons and off hands only", () => {
    expect(["Crude Bow", "Sacral Quiver", "Stone Charm"].map(tradeCategory)).toEqual(["weapon.bow", "armour.quiver", undefined]);
  });
});
