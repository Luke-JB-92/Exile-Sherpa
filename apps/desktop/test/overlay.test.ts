import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Engine, emptyPersisted } from "../src/main/engine";
import { overlayText } from "../src/renderer/overlayText";

const demo = (f: string) => readFileSync(join(__dirname, "../demo", f), "utf8");

describe("overlay text", () => {
  it("empty app: asks for guide and character, no chip", () => {
    const e = new Engine(emptyPersisted(), { save: () => {}, emit: () => {} });
    expect(overlayText(e.view())).toEqual({
      gaps: "",
      next: "Load your guide and character in the app",
      rows: [],
      keys: "Ctrl+Shift+D card · Ctrl+Shift+G gear check · Ctrl+Shift+S hide",
      who: "",
      cols: [],
      last: undefined,
    });
  });
  it("demo: next step in the pill, upgrade / do next / last item in the card", () => {
    const e = new Engine(emptyPersisted(), { save: () => {}, emit: () => {} });
    [1, 2, 3].forEach((n) => e.useCode(demo(`guide-stage-${n}.txt`), "stage"));
    e.useCode(demo("character.txt"), "character");
    e.checkItem(demo("ring-upgrade.txt"));
    const v = e.view();
    const t = overlayText(v);
    expect(t.next).toBe(v.ranking!.activities[0].title);
    expect(t.next).not.toMatch(/^Next:/);
    expect(t.gaps).toMatch(/^\d+ gaps$/);
    expect(t.rows.map((r) => r.label)).toEqual(["HOW", "UPGRADE", "THEN UPGRADE", "DO NEXT", "LAST ITEM"]);
    expect(t.rows[0].text).toBe(v.ranking!.activities[0].how);
    expect(t.rows[2].more).toMatch(/^\+\d+ more upgrades? in the app$/);
    expect(t.rows[4]).toMatchObject({ tone: "green", text: "EQUIP · Storm Spiral → Ring 2, fills cold res gap (+62%, cap reached)" });
    // docked layout: three columns and the last item for the one-line view
    expect(t.cols.map((c) => c.label)).toEqual(["Do next", "Upgrade", "Last item"]);
    expect(t.cols[0]).toMatchObject({ text: v.ranking!.activities[0].title, sub: v.ranking!.activities[0].how });
    expect(t.cols[1].sub).toBe(`Then: ${v.ranking!.gear[1].title}`);
    expect(t.cols[2]).toMatchObject({ text: "EQUIP · Storm Spiral → Ring 2", sub: "fills cold res gap (+62%, cap reached)", tone: "green" });
    expect(t.last).toEqual({ text: "EQUIP · Storm Spiral → Ring 2", tone: "green" });
    expect(t.who).toMatch(/^Lv \d+ · /);
  });
  it("gear check: shows what was recorded", () => {
    const e = new Engine(emptyPersisted(), { save: () => {}, emit: () => {} });
    e.useCode(demo("character.txt"), "character");
    e.command({ type: "gear:toggle" });
    e.onClipboard(demo("ring-upgrade.txt"));
    expect(overlayText(e.view()).rows[0]).toMatchObject({ label: "GEAR CHECK", text: "Recorded: Ring 1", more: "Ctrl+Shift+G when done" });
  });
});
