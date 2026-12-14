import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Engine, emptyPersisted } from "../src/main/engine";
import { overlayText } from "../src/renderer/overlayText";

const demo = (f: string) => readFileSync(join(__dirname, "../demo", f), "utf8");

describe("overlay text", () => {
  it("empty app: asks for guide and character, no chip", () => {
    const e = new Engine(emptyPersisted(), { save: () => {}, emit: () => {} });
    expect(overlayText(e.view())).toEqual({ gaps: "", next: "Load your guide and character in the app", rows: [] });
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
    expect(t.rows.map((r) => r.label)).toEqual(["UPGRADE", "DO NEXT", "LAST ITEM"]);
    expect(t.rows[0].more).toMatch(/^\+\d+ more upgrades? in the app$/);
    expect(t.rows[2]).toMatchObject({ tone: "green", text: "EQUIP · Storm Spiral → Ring 2, fills cold res gap (+62%, cap reached)" });
  });
});
