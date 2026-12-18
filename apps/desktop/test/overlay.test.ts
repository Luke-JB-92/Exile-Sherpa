import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Engine, emptyPersisted } from "../src/main/engine";
import { gearTitle, overlayText } from "../src/renderer/overlayText";

const demo = (f: string) => readFileSync(join(__dirname, "../demo", f), "utf8");

describe("overlay text", () => {
  it("empty app: asks for guide and character, no chip", () => {
    const e = new Engine(emptyPersisted(), { save: () => {}, emit: () => {} });
    expect(overlayText(e.view())).toEqual({
      gaps: 0,
      next: { text: "Load your guide and character in the app" },
      who: "",
      town: undefined,
      item: undefined,
      rows: [],
      notice: undefined,
    });
  });
  it("demo: the most urgent item in one line, do / gear / skill when expanded", () => {
    const e = new Engine(emptyPersisted(), { save: () => {}, emit: () => {} });
    [1, 2, 3].forEach((n) => e.useCode(demo(`guide-stage-${n}.txt`), "stage"));
    e.useCode(demo("character.txt"), "character");
    e.checkItem(demo("ring-upgrade.txt"));
    const v = e.view();
    const t = overlayText(v);
    expect(t.next).toEqual({ text: "Ring 2: cold resistance and life", price: undefined }); // survival comes first; no price typed yet
    expect(t.gaps).toBe(6);
    expect(t.rows.map((r) => r.label)).toEqual(["Do", "Gear", "Skill"]);
    expect(t.rows[2]).toEqual({ label: "Skill", text: "Get Lightning Penetration", sub: "support gem for Lightning Arrow" });
    // the copied item goes to the item pill
    expect(t.item).toEqual({ kind: "Equip", name: "Storm Spiral", why: "Ring 2: fills cold res gap (+62%, cap reached), adds 68 life (guide target 70+)", tone: "green" });
    const later = { ...v, verdict: { ...v.verdict!, headline: "UPGRADE LATER: Ring 2", reasons: ["Requires level 60 (you are 58)", "+ adds 68 life"] } };
    expect(overlayText(later).item!.why).toBe("Ring 2: Requires level 60 (you are 58)");
    expect(t.who).toBe("Level 58 of 65");
  });
  it("gear titles: two missing stats by name, more as a count", () => {
    const doll = (missing: string[]) => [{ slot: "Weapon 1", missing }] as never;
    expect(gearTitle({ slot: "Weapon 1", title: "x" }, doll(["life", "evasion"]))).toBe("Weapon: life and evasion");
    expect(gearTitle({ slot: "Weapon 1", title: "x" }, doll(["a", "b", "c", "d"]))).toBe("Weapon: a, b and 2 more");
    expect(gearTitle({ slot: "Weapon 1", title: "x" }, doll([]))).toBe("x");
    expect(gearTitle({ slot: "Weapon 1", title: "x" }, doll(["cold resistance", "fire resistance"]))).toBe("Weapon: cold and fire resistance");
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
