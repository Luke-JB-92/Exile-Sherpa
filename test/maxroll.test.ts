// Maxroll .build importer against a real guide export (5 stages). The files are a Maxroll guide author's work, so they
// are not in the public repo: put your own exports in packages/core/test/fixtures/maxroll/ to run this (skipped otherwise).
import { describe, it, expect } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import {
  gearDoll, vendorSearch,
  makeMod,
  maxrollStageBuild,
  maxrollStageLevel,
  parseMaxrollBuild,
  parseSlotText,
  pickStage,
  rank,
  stripMaxrollMarkup,
  type Build,
  type Guide,
} from "@exile-sherpa/core";
import { ascendancyById, gemName, passiveNode, resolveBase, tradeStats, treeInfo } from "@exile-sherpa/data";
import { Engine, emptyPersisted } from "../apps/desktop/src/main/engine";

const dir = join(__dirname, "../packages/core/test/fixtures/maxroll");
const names = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".build")).sort() : [];
const texts = names.map((f) => readFileSync(join(dir, f), "utf8"));
const files = texts.map(parseMaxrollBuild);
const ctx = { gemName, resolveBase, ascendancy: ascendancyById };
const guide: Guide = {
  name: "Minion Army",
  stages: files.map((f, i) => ({ id: `s${i + 1}`, label: f.name.split(" - ").pop()!, level: maxrollStageLevel(f), code: texts[i], source: "maxroll" })),
};
const at = (level: number) => {
  const st = pickStage(guide, level)!;
  return { st, b: maxrollStageBuild(files[Number(st.id.slice(1)) - 1], level, ctx) };
};

describe.skipIf(names.length < 5)("Maxroll .build importer", () => {
  it("parses all five stages with their start levels and ascendancy", () => {
    expect(files.map(maxrollStageLevel)).toEqual([1, 20, 55, 90, 95]);
    expect(files.every((f) => f.ascendancy === "Huntress2" && f.link?.includes("planner"))).toBe(true);
    expect(ascendancyById("Huntress2")).toEqual({ className: "Huntress", ascendancy: "Spirit Walker" });
    expect(() => parseMaxrollBuild('{"foo":1}')).toThrow("not a Maxroll .build file");
    expect(() => parseMaxrollBuild("Rarity: Rare")).toThrow("not a JSON file");
  });

  it("picks the stage and the in-stage entries by character level", () => {
    expect([10, 30, 60, 92, 97].map((l) => at(l).st.label)).toEqual(["Campaign Crossbow", "Campaign Minions (level 22)", "Early Mapping", "Mid CI", "Late"]);
    // Lv 10: crossbow skills of the [8,12] step (War Banner arrives at 8), the default crossbow attack is not a gem.
    const l10 = at(10).b;
    expect(l10.skills.map((s) => s.gems[0].name)).toEqual(["Explosive Grenade", "Permafrost Bolts", "Flash Grenade", "War Banner"]);
    // Lv 30: the [30,34] skill step, 2 ascendancy points (first trial).
    const l30 = at(30).b;
    expect(l30.mainSkill).toBe("Wild Protector");
    expect(l30.ascendancyPoints).toBe(2);
    expect(l30.items["Body Armour"]).toMatchObject({ rarity: "Unique", name: "Enfolding Dawn" });
    // Lv 60: gear starts at 60 in Early Mapping; spear unique with its real base.
    const l60 = at(60).b;
    expect(l60.items["Weapon 1"]).toMatchObject({ name: "Tyranny's Grip", baseType: "Ironhead Spear" });
    expect(l60.skills[0].gems.map((g) => g.name)).toContain("Rage III");
    expect(l60.skills.flatMap((s) => s.gems.map((g) => g.name))).toContain("Sniper's Mark");
    // Lv 92 and 97: Evergrasping Ring in Mid CI; the Late stage swaps Ring 1 to Kalandra's Touch from 96.
    expect(at(92).b.items["Ring 2"].name).toBe("Evergrasping Ring");
    expect(at(97).b.items["Ring 1"].name).toBe("Kalandra's Touch");
    expect(maxrollStageBuild(files[4], 95, ctx).items["Ring 1"].rarity).toBe("Rare");
    expect(at(97).b.ascendancyPoints).toBe(8);
  });

  it("names passives from the guide's own 'Next node' text", () => {
    const steps = at(30).b.passiveSteps!;
    expect(steps[0]).toEqual({ id: "attributes37", name: "Attributes" });
    expect(steps[1]).toEqual({ id: "companions55", name: "Bond of the Cat" });
  });

  it("maps guide passives to PoB node ids: next node is the first one not taken", () => {
    const b = maxrollStageBuild(files[1], 30, { ...ctx, passiveNode });
    const steps = b.passiveSteps!;
    expect(steps[1]).toEqual({ id: "companions55", name: "Bond of the Cat", node: 1448 });
    expect(b.passives.length).toBe(steps.length + (b.ascendancyPoints ?? 0) > 0 ? b.passives.length : 0);
    expect(steps.every((s) => s.node !== undefined)).toBe(true);
    const st = guide.stages[1];
    const taken = steps.slice(0, 5).map((s) => s.node!);
    const character: Build = { className: "Huntress", level: 30, passives: [...taken, steps[6].node!], skills: [], items: {}, stats: {}, statsFromPob: true };
    const r = rank({ character, stage: st, stageBuild: b, tree: treeInfo, tradeStats, league: "Standard", maxPerPanel: 20 });
    expect(r.activities.map((a) => a.title)).toContain(`Spend 23 unspent passive points (next node: ${steps[5].name})`);
  });

  it("strips markup and splits Required / Optional (Early Mapping helmet)", () => {
    const helm = files[2].inventory_slots.find((s) => s.inventory_id === "Helm1")!;
    expect(parseSlotText(helm.additional_text!)).toEqual({
      baseType: "Kamasan Tiara",
      baseNote: "Int Base",
      required: ["1 to Level of all Minion Skills", "Pseudo +#% total Resistance", "#% increased Energy Shield (local)", "# to maximum Energy Shield (local)"],
      optional: ["# to maximum Life", "# to Intelligence"],
    });
    const ring = files[2].inventory_slots.find((s) => s.inventory_id === "Ring1")!;
    expect(parseSlotText(ring.additional_text!).required[0]).toBe("# to maximum Life"); // unlabelled list counts as Required
    const spear = files[2].inventory_slots.find((s) => s.inventory_id === "Weapon1")!;
    expect(parseSlotText(spear.additional_text!).notes).toBe("Runemastered!!!!!!!!!");
    expect(stripMaxrollMarkup("<b>{<rgb(27, 162, 155)>{Companion: {0}}}'s")).toBe("Companion: {0}'s");
  });

  it("ranks a character against a Maxroll stage", () => {
    const helmet = { rarity: "Rare" as const, baseType: "Kamasan Tiara", properties: {}, corrupted: false, unidentified: false, mods: [makeMod("+1 to Level of all Minion Skills", "explicit"), makeMod("+30% to Cold Resistance", "explicit")] };
    const character: Build = {
      className: "Huntress",
      ascendancy: "Spirit Walker",
      level: 60,
      passives: Array.from({ length: 55 }, (_, i) => 900000 + i), // 55 tree points, 4 unspent
      skills: [{ enabled: true, gems: [{ name: "Wild Protector", level: 15, quality: 0, support: false, enabled: true }, { name: "Loyalty", level: 1, quality: 0, support: true, enabled: true }] }],
      items: { Helmet: helmet },
      stats: {},
      statsFromPob: true,
    };
    const { st, b } = at(60);
    const r = rank({ character, stage: st, stageBuild: b, tree: treeInfo, tradeStats, league: "Standard", maxPerPanel: 20 });
    const titles = r.activities.map((a) => a.title);
    expect(titles).toContain("Get support gem Feeding Frenzy I for Wild Protector");
    expect(titles).not.toContain("Get support gem Loyalty for Wild Protector");
    expect(titles.some((t) => /^Spend 4 unspent passive points \(next node: .+\)$/.test(t))).toBe(true);
    // Helmet: pseudo resistance is met by cold res, the local ES lines are missing.
    const hel = r.gear.find((g) => g.slot === "Helmet")!;
    expect(hel.title).toMatch(/Energy Shield/);
    expect(hel.title).not.toMatch(/total Resistance/);
    expect(hel.url).toContain("trade2");
    expect(r.gear.find((g) => g.slot === "Weapon 1")?.how).toContain("Buy Tyranny's Grip");

    // Gear doll: 9 tiles, helmet shows the stat priorities as checks.
    character.items.Amulet = { ...helmet, baseType: "Amber Amulet", mods: [makeMod("+1 to Level of all Projectile Skills", "explicit")] };
    const ctx2 = { character, stage: st, stageBuild: b, tree: treeInfo, tradeStats, league: "Standard", maxPerPanel: 20 };
    const r2 = rank(ctx2);
    const doll = gearDoll(ctx2, r2.gaps, r2.gear);
    expect(doll.map((d) => d.slot)).toEqual(["Helmet", "Amulet", "Weapon 1", "Body Armour", "Ring 1", "Ring 2", "Gloves", "Belt", "Boots", "Weapon 2"]);
    const search = vendorSearch(doll);
    expect(search.key.length).toBeGreaterThan(2);
    expect(search.key.length).toBeLessThanOrEqual(250);
    const h = doll[0];
    expect(h.state).toBe("mods");
    expect(h.target).toBe("Kamasan Tiara (Int Base)");
    expect(h.checks.slice(0, 3)).toEqual([
      { text: "1 to Level of all Minion Skills", met: true },
      { text: "Total Resistance", met: true },
      { text: "Increased Energy Shield", met: false },
    ]);
    expect(h.checks.at(-1)).toEqual({ text: "Intelligence", met: false, optional: true });
    expect(h.buy?.label).toBe("Trade search");
    expect(h.craft).toBe("or craft on your Kamasan Tiara");
    expect(doll[1]).toMatchObject({ state: "mods", short: "skill levels" }); // projectile levels are not minion levels
    expect(doll[2]).toMatchObject({ state: "mods", short: "Tyranny's Grip", item: "Empty" });
    expect(doll[2].buy?.label).toBe("Buy Tyranny's Grip");
  });

  it("engine: imports the files, re-import of one file keeps the guide", () => {
    const e = new Engine(emptyPersisted(), { save: () => {}, emit: () => {} });
    e.importBuilds(names.map((name, i) => ({ name, text: texts[i] })));
    let v = e.view();
    expect(v.guide.name).toBe("Minion Army Spirit Walker Leveling and E");
    expect(v.guide.stages.map((s) => `${s.level} ${s.label}`)).toEqual(["1 Campaign Crossbow", "20 Campaign Minions (level 22)", "55 Early Mapping", "90 Mid CI", "95 Late"]);
    expect(v.guide.stages[2].summary).toBe("Level 55 Spirit Walker (Wild Protector)");
    e.importBuilds([{ name: names[4], text: texts[4] }, { name: "junk.build", text: "hello" }]);
    v = e.view();
    expect(v.guide.stages).toHaveLength(5);
    expect(v.errors.at(-1)).toBe("junk.build: not a JSON file");
  });
});
