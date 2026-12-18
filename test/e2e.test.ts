// End-to-end: guide stage PoB codes + character PoB code -> both ranked panels, then an item verdict.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parsePobCode, pickStage, nextStage, rank, parseItemText, itemVerdict, isPobCode, looksLikeItemText, type Guide } from "@exile-sherpa/core";
import { treeInfo, tradeStats, resolveBase } from "@exile-sherpa/data";

const fx = (p: string) => readFileSync(join(__dirname, "../packages/core/test/fixtures", p), "utf8");

describe("end to end", () => {
  const codes = [1, 2, 3].map((n) => fx(`pob/guide-stage-${n}.txt`));
  const charCode = fx("pob/character.txt");

  it("ranks both panels from PoB codes alone", () => {
    expect(codes.every(isPobCode) && isPobCode(charCode)).toBe(true);
    const guide: Guide = {
      name: "Deadeye test guide",
      stages: codes.map((code, i) => ({ id: `s${i}`, label: ["Leveling", "Early maps", "Endgame"][i], level: parsePobCode(code).level, code })),
    };
    const character = parsePobCode(charCode);
    const stage = pickStage(guide, character.level)!;
    expect(stage.label).toBe("Early maps");
    const result = rank({
      character,
      stage,
      stageBuild: parsePobCode(stage.code),
      nextStage: nextStage(guide, stage),
      tree: treeInfo,
      tradeStats,
      league: "Conquerors of Wraeclast",
      prices: { uniques: { Headhunter: 3900 }, currency: {} },
    });
    const print = (title: string, list: { title: string; how?: string }[]) =>
      `${title}\n` + list.map((r, i) => `${i + 1}. ${r.title}${r.how ? `\n   How: ${r.how}` : ""}`).join("\n");
    const out = `${print("NEXT BEST ACTIVITY", result.activities)}\n\n${print("NEXT BEST GEAR SLOT", result.gear)}`;
    console.log(out);

    expect(result.activities).toHaveLength(3);
    expect(result.gear).toHaveLength(3);
    expect(result.activities[0]).toMatchObject({ title: "Run an ascendancy trial", note: "2 points behind the guide" });
    expect(result.gear[0].title).toMatch(/cold res 14% under cap|life \d+% below guide/);
    expect(result.gear.every((g) => g.url?.startsWith("https://www.pathofexile.com/trade2/search/poe2/"))).toBe(true);
    // the trade link carries real filters
    const q = JSON.parse(decodeURIComponent(result.gear[0].url!.split("?q=")[1]));
    expect(q.query.stats[0].filters.length).toBeGreaterThan(0);
  });

  it("gives a verdict for copied item text against the character and stage", () => {
    const character = parsePobCode(charCode);
    const stageBuild = parsePobCode(codes[1]);
    const text = fx("items/ring-upgrade.txt");
    expect(looksLikeItemText(text)).toBe(true);
    const v = itemVerdict(parseItemText(text, { resolveBase }), { character, stageBuild });
    expect(v.verdict).toBe("Equip");
    expect(v.slot).toBe("Ring 2");
  });
});
