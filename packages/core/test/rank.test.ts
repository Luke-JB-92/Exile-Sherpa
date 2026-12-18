import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { coreBuild, parsePobCode, rank, detectGaps, pickStage, type Guide, type TreeInfo } from "../src/index.js";
import { fixture } from "./helpers.js";

const treeJson = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../../data/generated/tree.json"), "utf8"));
const tree: TreeInfo = {
  ascendancyNodes: Object.fromEntries(Object.entries(treeJson.ascendancies).map(([k, v]: [string, any]) => [k, v.nodes])),
  classStarts: treeJson.classStarts,
};

const guide: Guide = {
  name: "Test Deadeye",
  stages: [1, 2, 3].map((n) => {
    const code = fixture(`pob/guide-stage-${n}.txt`);
    return { id: `s${n}`, label: `Stage ${n}`, level: parsePobCode(code).level, code };
  }),
};
const character = parsePobCode(fixture("pob/character.txt"));

describe("stage picking", () => {
  it("picks the first stage at or above the character level", () => {
    expect(pickStage(guide, 58)?.id).toBe("s2");
    expect(pickStage(guide, 10)?.id).toBe("s1");
    expect(pickStage(guide, 30)?.id).toBe("s1");
    expect(pickStage(guide, 95)?.id).toBe("s3");
  });
  it("honours a manual override", () => {
    expect(pickStage(guide, 58, "s3")?.id).toBe("s3");
    expect(pickStage(guide, 58, "missing")?.id).toBe("s2");
  });
  it("returns undefined for an empty guide", () => {
    expect(pickStage({ name: "x", stages: [] }, 10)).toBeUndefined();
  });
});

describe("gap detection per tier", () => {
  const stage = guide.stages[1];
  const gaps = detectGaps({ character, stage, stageBuild: parsePobCode(stage.code), tree });
  const kinds = gaps.map((g) => `${g.tier}:${g.kind}`);
  it("tier 1: resist under cap and life >15% below guide", () => {
    expect(kinds).toContain("1:resist");
    expect(kinds).toContain("1:life");
    const res = gaps.find((g) => g.kind === "resist")!;
    expect(res.reason).toBe("cold res 14% under cap");
    expect(gaps.filter((g) => g.kind === "resist")).toHaveLength(1);
  });
  it("tier 2: ascendancy points behind", () => {
    const a = gaps.find((g) => g.kind === "ascendancy")!;
    expect(a.tier).toBe(2);
    expect(a.note).toContain("2 points behind");
  });
  it("tier 3: missing support, gem level gap, unspent and off-path passives", () => {
    expect(kinds).toContain("3:missing-support");
    expect(gaps.find((g) => g.kind === "gem-level" && g.reason.includes("Lightning Arrow"))).toMatchObject({ reason: "Level Lightning Arrow to 16", note: "now 13" });
    expect(gaps.find((g) => g.kind === "unspent-passives")?.reason).toContain("Spend 2 passive");
    expect(gaps.find((g) => g.kind === "off-path-passives")?.reason).toContain("Refund 3");
  });
  it("tier 4: target mods missing per slot, and guide uniques", () => {
    const boots = gaps.find((g) => g.kind === "target-mods" && g.slot === "Boots")!;
    expect(boots.reason).toContain("low movement speed (10 vs 30)");
    expect(gaps.find((g) => g.kind === "unique" && g.slot === "Belt")?.reason).toBe("guide uses Headhunter");
  });
  it("does not flag life when within 15%", () => {
    const close = { ...character, stats: { ...character.stats, life: 1500 } };
    expect(detectGaps({ character: close, stage, stageBuild: parsePobCode(stage.code), tree }).some((g) => g.kind === "life")).toBe(false);
  });
});

describe("ranking", () => {
  const stage = guide.stages[1];
  const stageBuild = parsePobCode(stage.code);
  it("puts higher tiers first and caps each panel at 3", () => {
    const r = rank({ character, stage, stageBuild, tree, league: "Standard", prices: { uniques: { Headhunter: 4000 }, currency: {} } });
    expect(r.activities.length).toBeLessThanOrEqual(3);
    expect(r.gear.length).toBeLessThanOrEqual(3);
    for (const list of [r.activities, r.gear]) for (let i = 1; i < list.length; i++) expect(list[i].tier).toBeGreaterThanOrEqual(list[i - 1].tier);
    expect(r.gear[0].tier).toBe(1);
    expect(r.activities[0].tier).toBe(2);
  });
  it("gear lines have a how line with a trade link", () => {
    const r = rank({ character, stage, stageBuild, tree, league: "Conquerors of Wraeclast" });
    for (const g of r.gear) {
      expect(g.how).toBeTruthy();
      expect(g.url).toMatch(/^https:\/\/www\.pathofexile\.com\/trade2\/search\/poe2\/Conquerors%20of%20Wraeclast\?q=/);
    }
  });
  it("adds a farm activity when an upgrade costs currency you don't have", () => {
    const r = rank({ character, stage: guide.stages[2], stageBuild: parsePobCode(guide.stages[2].code), tree, prices: { uniques: { Headhunter: 12 }, currency: {} }, thresholds: { currencyOnHandEx: 4 }, maxPerPanel: 20 });
    expect(r.activities.some((a) => a.title === "Farm about 8 ex" && a.note === "for the Belt upgrade")).toBe(true);
  });
  it("tier 5: suggests the next stage when the current stage is done", () => {
    const stage1 = guide.stages[0];
    const b1 = parsePobCode(stage1.code);
    const r = rank({ character: b1, stage: stage1, stageBuild: b1, nextStage: guide.stages[1], tree });
    expect(r.gear).toHaveLength(0);
    expect(r.activities[0].tier).toBe(5);
    expect(r.activities[0].title).toContain('push to "Stage 2"');
  });
});

describe("resistances in the campaign (PoB's penalty setting)", () => {
  const stage = guide.stages[0];
  const stageBuild = parsePobCode(stage.code);
  // Real case: level 1 Ranger, PoB shows -50% everywhere because its penalty defaults to the endgame value.
  const fresh = { ...character, level: 1, stats: { ...character.stats, fireRes: -50, coldRes: -50, lightningRes: -50 } };
  const resGaps = (ch: typeof fresh, act?: number) =>
    detectGaps({ character: ch, stage, stageBuild, tree, act }).filter((g) => g.kind === "resist").map((g) => g.reason);

  it("skips resistance gaps in the campaign when PoB doesn't say which penalty it used", () => {
    expect(resGaps(fresh, 1)).toEqual([]);
  });
  it("swaps PoB's penalty for the act's own when PoB says it", () => {
    // PoB set to Endgame (-60): -50 shown means +10 raw; in Act 2 (-10) that is 0%.
    const r = resGaps({ ...fresh, resPenalty: -60 }, 2);
    expect(r.some((x) => x.includes("fire res"))).toBe(true);
    expect(r.join(" ")).not.toMatch(/125|135/);
  });
  it("keeps PoB's totals when no act is known (endgame or no log)", () => {
    expect(resGaps(fresh).length).toBeGreaterThan(0);
  });
});

describe("jewels", () => {
  const stage = guide.stages[1];
  const stageBuild = parsePobCode(stage.code);
  const target = (sockets: number, socketed = 0, uniques: string[] = []) => ({
    base: "Emerald" as const, wants: [{ template: "a", text: "9–12% increased Damage with Bows", affix: "prefix" as const, weight: 3 }, { template: "b", text: "2–4% increased Attack Speed", affix: "suffix" as const, weight: 3 }],
    weights: {}, keywords: [], sockets, guideSockets: sockets, uniques,
    socketed: Array.from({ length: socketed }, (_, i) => ({ node: i, item: character.items["Ring 1"], score: 1 })),
  });
  const reasons = (jewel: ReturnType<typeof target>) => detectGaps({ character, stage, stageBuild, tree, jewel }).filter((g) => /jewel/.test(g.kind)).map((g) => `${g.reason}: ${g.note}`);
  it("an empty jewel socket becomes an activity with the jewel to look for", () => {
    expect(reasons(target(2, 1))).toEqual(["Fill 1 empty jewel socket: an Emerald with 9–12% increased Damage with Bows or 2–4% increased Attack Speed"]);
    expect(reasons(target(1, 1))).toEqual([]);
  });
  it("a unique jewel the guide sockets and the character lacks", () => {
    expect(reasons(target(0, 0, ["Grand Spectrum"]))).toEqual(["Get Grand Spectrum: unique jewel your guide sockets"]);
  });
});

describe("core build", () => {
  const stage = guide.stages[1];
  const stageBuild = parsePobCode(stage.code);
  it("shows the main skill's level, or the skill gems owned when the guide names no levels", () => {
    expect(coreBuild({ character, stage, stageBuild, tree }).map((c) => c.label)).toContain("Lightning Arrow");
    const noLevels = { ...stageBuild, skills: stageBuild.skills.map((s) => ({ ...s, gems: s.gems.map((g) => ({ ...g, level: 1 })) })) };
    const gems = coreBuild({ character, stage, stageBuild: noLevels, tree })[2];
    expect(gems.label).toBe("Skill gems");
    expect(gems.have).toBeLessThanOrEqual(gems.want);
  });
});
