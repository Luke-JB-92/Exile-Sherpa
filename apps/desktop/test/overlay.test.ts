import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Engine, emptyPersisted } from "../src/main/engine";
import { FRESH_MS, overlayText, shortStep } from "../src/renderer/overlayText";

const demo = (f: string) => readFileSync(join(__dirname, "../demo", f), "utf8");

describe("overlay text", () => {
  it("empty app: asks for guide and character, no chip", () => {
    const e = new Engine(emptyPersisted(), { save: () => {}, emit: () => {} });
    expect(overlayText(e.view())).toEqual({
      gaps: "",
      next: "Load your guide and character in the app",
      who: "",
      town: undefined,
      item: undefined,
      rows: [],
      notice: undefined,
    });
  });
  it("demo: next step in one line, do next / upgrade / last item when expanded", () => {
    const e = new Engine(emptyPersisted(), { save: () => {}, emit: () => {} });
    [1, 2, 3].forEach((n) => e.useCode(demo(`guide-stage-${n}.txt`), "stage"));
    e.useCode(demo("character.txt"), "character");
    e.checkItem(demo("ring-upgrade.txt"));
    const v = e.view();
    const t = overlayText(v);
    expect(t.next).toBe(shortStep(v.ranking!.activities[0].title));
    expect(t.gaps).toMatch(/^\d+ gaps$/);
    expect(t.rows.map((r) => r.label)).toEqual(["Next", "Upgrade"]);
    expect(t.rows[1].sub).toBe(`then ${shortStep(v.ranking!.gear[1].title)}`);
    // a fresh Ctrl+C leads the card; after FRESH_MS it is a quiet last line
    expect(t.item).toEqual({ kind: "EQUIP", name: "Storm Spiral → Ring 2", why: "fills cold res gap (+62%, cap reached)", tone: "green", fresh: true });
    expect(overlayText(v, v.verdict!.at + FRESH_MS + 1).item?.fresh).toBe(false);
    expect(t.who).toMatch(/^Lv \d+ · /);
  });
  it("short steps for the overlay", () => {
    expect(shortStep('Ascendancy trial: 2 points behind guide stage "Campaign"')).toBe("Ascendancy trial · 2 points behind");
    expect(shortStep("Weapon 1: no skill levels, no increased Physical Damage +1 more")).toBe("Weapon 1 · needs skill levels, increased Physical Damage +1");
    expect(shortStep("Helmet: no life (guide: 40), low evasion (20 vs 60)")).toBe("Helmet · life, low evasion".replace("life", "needs life"));
  });
  it("town: a PoB reminder until the character is refreshed", () => {
    const e = new Engine(emptyPersisted(), { save: () => {}, emit: () => {} });
    e.useCode(demo("character.txt"), "character");
    e.onLogEvents([{ type: "zone", zoneId: "G1_town", areaLevel: 15, isTown: true, isHideout: false }], true);
    expect(overlayText(e.view()).town?.text).toBe("In town: refresh your PoB code");
    e.onLogEvents([{ type: "zone", zoneId: "G1_2", areaLevel: 15, isTown: false, isHideout: false }], true);
    expect(overlayText(e.view()).town).toBeUndefined();
    e.onLogEvents([{ type: "zone", zoneId: "G1_town", areaLevel: 15, isTown: true, isHideout: false }], true);
    e.useCode(demo("character.txt"), "character");
    expect(overlayText(e.view()).town).toBeUndefined();
  });
  it("gear check: shows what was recorded", () => {
    const e = new Engine(emptyPersisted(), { save: () => {}, emit: () => {} });
    e.useCode(demo("character.txt"), "character");
    e.command({ type: "gear:toggle" });
    e.onClipboard(demo("ring-upgrade.txt"));
    expect(overlayText(e.view()).notice).toEqual({ title: "Gear check", text: "Recorded: Ring 1", more: "Ctrl+Shift+G when done" });
  });
});
