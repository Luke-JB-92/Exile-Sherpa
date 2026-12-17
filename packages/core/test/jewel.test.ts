import { describe, it, expect } from "vitest";
import { itemVerdict, jewelTarget, jewelWeight, parseItemText, type Build, type CraftData } from "../src/index.js";
import craftJson from "../../data/generated/crafting.json";

const data = craftJson as unknown as CraftData;
const jewel = (base: string, rarity: string, mods: string[], name = "Gloom Eye") =>
  parseItemText(`Item Class: Jewels\nRarity: ${rarity}\n${rarity === "Rare" || rarity === "Unique" ? `${name}\n` : ""}${base}\n--------\nItem Level: 60\n--------\n${mods.join("\n")}\n`, { resolveBase: (n) => n });
const SOCKET = 9001;
const ctx = {
  skillTags: (s: string) => (s === "Ice Shot" ? ["attack", "cold", "projectile"] : s === "Fireball" ? ["area", "fire", "projectile", "spell"] : undefined),
  skillWeapons: (s: string) => (s === "Ice Shot" ? ["Bow"] : undefined),
  defenceBase: (b: string) => (b === "Shabby Hood" ? [0, 30, 0] : undefined),
  nodeKind: (n: number) => (n === SOCKET || n === SOCKET + 1 ? 3 : 0),
};
const build = (over: Partial<Build> = {}): Build => ({
  className: "Ranger", level: 60, passives: [], skills: [], stats: {}, statsFromPob: false, mainSkill: "Ice Shot",
  items: { Helmet: parseItemText("Item Class: Helmets\nRarity: Normal\nShabby Hood\n", { resolveBase: (n) => n }) }, ...over,
});

describe("jewel target from the build", () => {
  it("weights the build's own damage high and other builds' mods at 0", () => {
    const k = ["attack", "cold", "projectile", "bows"];
    expect(jewelWeight("#% increased Damage with Bows", k)).toBeGreaterThan(0);
    expect(jewelWeight("#% increased Damage with Maces", k)).toBe(0);
    expect(jewelWeight("#% increased Spell Damage", k)).toBe(0);
    expect(jewelWeight("#% increased Movement Speed", k)).toBe(2);
  });
  it("picks the colour and 2 + 2 mods for an Ice Shot bow build, and evasion from its gear", () => {
    const t = jewelTarget(build(), undefined, data, ctx)!;
    expect(t.keywords).toEqual(expect.arrayContaining(["cold", "projectile", "bows", "evasion"]));
    // Cold penetration only rolls on Sapphires; weights follow PoB (pnpm pob:check).
    expect(t.base).toBe("Sapphire");
    expect(t.wants.filter((w) => w.affix === "prefix")).toHaveLength(2);
    expect(t.wants.map((w) => w.template)).toContain("Damage Penetrates #% Cold Resistance");
  });
  it("minion builds want minion mods, not the minions' own damage tags", () => {
    const t = jewelTarget(build({ mainSkill: "Raise Zombie" }), undefined, data, { ...ctx, skillTags: () => ["minion", "physical", "duration"] })!;
    expect(t.keywords).not.toContain("physical");
    expect(t.wants.map((w) => w.template)).toContain("Minions deal #% increased Damage");
  });
  it("a spell build gets a Sapphire", () => {
    expect(jewelTarget(build({ mainSkill: "Fireball" }), undefined, data, ctx)!.base).not.toBe("Emerald");
  });
});

describe("jewel verdicts", () => {
  const good = jewel("Emerald", "Rare", ["11% increased Damage with Bows", "10% increased Projectile Damage", "3% increased Attack Speed"]);
  const bad = jewel("Ruby", "Magic", ["14% increased Totem Damage"]);
  const ask = (it: ReturnType<typeof jewel>, ch: Build, guide?: Build) => itemVerdict(it, { character: ch, jewel: jewelTarget(ch, guide, data, ctx) });
  it("free socket: EQUIP", () => {
    const v = ask(good, build({ passives: [SOCKET] }));
    expect(v.headline).toBe("EQUIP: free jewel socket");
    expect(v.reasons).toContain("+ 11% increased Damage with Bows");
  });
  it("better than the weakest socketed jewel: EQUIP; worse: not", () => {
    const ch = build({ passives: [SOCKET], jewels: [{ node: SOCKET, item: bad }] });
    expect(ask(good, ch).headline).toBe("EQUIP: better jewel");
    expect(ask(bad, build({ passives: [SOCKET], jewels: [{ node: SOCKET, item: good }] })).verdict).toBe("Disenchant");
  });
  it("no socket yet: KEEP a good one for later", () => {
    expect(ask(good, build()).headline).toBe("KEEP: for your first jewel socket");
  });
  it("a white jewel of the right colour is a craft base", () => {
    const ch = build({ passives: [SOCKET], jewels: [{ node: SOCKET, item: good }] });
    expect(ask(jewel("Sapphire", "Normal", []), ch).verdict).toBe("Craft base");
    expect(ask(jewel("Ruby", "Normal", []), ch).verdict).toBe("Vendor");
  });
  it("a unique the PoB guide socketed: EQUIP; Time-Lost: KEEP to compare in PoB", () => {
    const u = jewel("Sapphire", "Unique", ["+10 to Intelligence"], "Grand Spectrum");
    expect(ask(u, build(), build({ jewels: [{ node: SOCKET, item: u }] })).verdict).toBe("Equip");
    expect(ask(jewel("Time-Lost Emerald", "Rare", ["Notable Passive Skills in Radius also grant 5% increased Attack Speed"]), build()).headline).toBe("KEEP: Time-Lost jewel");
  });
});
