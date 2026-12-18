import { vi, describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { decodePobCode } from "@exile-sherpa/core";
import { Engine, emptyPersisted, sanitizePersisted, type Persisted } from "../src/main/engine";

const demo = (f: string) => readFileSync(join(__dirname, "../demo", f), "utf8");

function setup(p: Persisted = emptyPersisted()) {
  const saved: Persisted[] = [];
  const e = new Engine(p, { save: (x) => saved.push(structuredClone(x)), emit: () => {} });
  return { e, saved };
}
const loadGuide = (e: Engine) => [1, 2, 3].forEach((n) => e.useCode(demo(`guide-stage-${n}.txt`), "stage"));

describe("Path of Building saved file as the character", () => {
  it("takes the saved XML as the character, once per change", () => {
    const { e, saved } = setup();
    loadGuide(e);
    const xml = decodePobCode(demo("character.txt"));
    e.usePobXml(xml, "Icy main.xml");
    const v = e.view();
    expect(v.character?.summary).toMatch(/Deadeye/);
    expect(v.hint).toContain("Icy main.xml");
    expect(v.pob.lastRead).toBeTypeOf("number");
    const n = saved.length;
    e.usePobXml(xml, "Icy main.xml"); // same content (e.g. a save without changes): nothing new
    expect(saved.length).toBe(n);
  });
  it("warns when the saved build has no items or skills (PoB import not done)", () => {
    const { e } = setup();
    const empty = '<PathOfBuilding2><Build className="Ranger" level="1"/><Skills><SkillSet id="1"/></Skills><Items/><Tree activeSpec="1"><Spec nodes="50459"/></Tree></PathOfBuilding2>';
    e.usePobXml(empty, "ranger_1.0.xml");
    const v = e.view();
    expect(v.pob.warning).toMatch(/ranger_1\.0\.xml has no items and no skills/);
    expect(v.hint).toBe(v.pob.warning);
    e.usePobXml(decodePobCode(demo("character.txt")), "ranger_1.0.xml");
    expect(e.view().pob.warning).toBeUndefined();
  });
  it("reports an unreadable file without dropping the character", () => {
    const { e } = setup();
    e.useCode(demo("character.txt"), "character");
    e.usePobXml("<not pob/>", "broken.xml");
    expect(e.view().pob.error).toMatch(/broken\.xml/);
    expect(e.view().character).toBeDefined();
  });
});

describe("gear check", () => {
  it("counts copied items as equipped and moves the totals; a PoB refresh resets it", () => {
    const { e, saved } = setup();
    loadGuide(e);
    e.useCode(demo("character.txt"), "character");
    const coldBefore = e.view().doll!.find((d) => d.slot === "Ring 2")!;
    expect(coldBefore.state).toBe("survival");

    e.command({ type: "gear:toggle" });
    expect(e.view().gearCheck.active).toBe(true);
    expect(e.onClipboard(demo("ring-upgrade.txt"))).toBe("item");
    let v = e.view();
    expect(v.verdict).toBeUndefined(); // no verdict while checking gear
    expect(v.gearCheck.captured).toEqual(["Ring 1"]);
    // Ring 1 swapped: +62% cold res closes the cold res gap, losing its 26% lightning res opens one.
    const titles = v.ranking!.gear.map((g) => g.title).join(" | ");
    expect(titles).not.toMatch(/cold res \d+% under cap/);
    expect(titles).toMatch(/Ring 1: lightning res 26% under cap/);

    e.command({ type: "gear:toggle" });
    expect(e.view().gearCheck.active).toBe(false);
    expect(saved.at(-1)!.equipped?.["Ring 1"]).toContain("Storm Spiral");

    // Restart: the equipped item is restored.
    const { e: e2 } = setup(sanitizePersisted(saved.at(-1)));
    expect(e2.view().gearCheck.equipped).toEqual(["Ring 1"]);

    // A new PoB snapshot is the newer truth.
    e2.useCode(demo("character.txt"), "character");
    expect(e2.view().gearCheck.equipped).toEqual([]);
  });
  it("skips non-equipment and fills Ring 2 after Ring 1", () => {
    const { e } = setup();
    e.useCode(demo("character.txt"), "character");
    e.command({ type: "gear:toggle" });
    e.onClipboard(demo("ring-upgrade.txt"));
    e.onClipboard(demo("ring-upgrade.txt").replace("Storm Spiral", "Storm Loop"));
    expect(e.view().gearCheck.captured).toEqual(["Ring 1", "Ring 2"]);
    e.onClipboard("Item Class: Stackable Currency\nRarity: Currency\nExalted Orb\n--------\nStack Size: 3/20");
    expect(e.view().gearCheck.captured).toEqual(["Ring 1", "Ring 2"]);
  });
});

describe("item pictures", () => {
  it("doll tiles get a picture link (own item, else the guide's, dimmed); none offline", () => {
    const { e } = setup();
    loadGuide(e);
    e.useCode(demo("character.txt"), "character");
    const ring = e.view().doll!.find((d) => d.slot === "Ring 2")!;
    expect(ring.icon).toMatchObject({ target: false });
    expect(ring.icon!.url).toMatch(/^https:\/\/web\.poecdn\.com\/gen\/image\//);
    e.command({ type: "settings:update", settings: { offline: true } });
    expect(e.view().doll!.every((d) => !d.icon)).toBe(true);
  });
  it("town reminder: offers Path of Building; after the refresh the banner goes away in 15 seconds, a warning stays", () => {
    vi.useFakeTimers();
    try {
      const e = new Engine(emptyPersisted(), { save: () => {}, emit: () => {} });
      const town = () => e.onLogEvents([{ type: "zone", zoneId: "G1_town", areaLevel: 15, isTown: true, isHideout: false }], true);
      const xml = decodePobCode(demo("character.txt"));
      e.usePobXml(xml, "main.xml");
      expect(e.view().hintPob).toBeUndefined();
      vi.advanceTimersByTime(10_000);
      town();
      vi.advanceTimersByTime(60_000);
      expect(e.view()).toMatchObject({ hintPob: true, hint: expect.stringContaining("In town") }); // the reminder itself stays
      e.usePobXml(xml, "main.xml"); // saved without changes: refreshed all the same
      expect(e.view()).toMatchObject({ town: undefined, hintPob: undefined, hint: "Character updated from Path of Building (main.xml)." });
      vi.advanceTimersByTime(14_000);
      expect(e.view().hint).toBeDefined();
      vi.advanceTimersByTime(1_000);
      expect(e.view().hint).toBeUndefined();
      town();
      e.useCode(demo("character.txt"), "character");
      expect(e.view().hint).toBe("Character updated.");
      town();
      e.usePobXml(xml.replace(/<Items[\s\S]*<\/Items>/, "<Items></Items>"), "main.xml");
      vi.advanceTimersByTime(60_000);
      expect(e.view().hint).toContain("has no items");
    } finally {
      vi.useRealTimers();
    }
  });
});
