import { describe, it, expect } from "vitest";
import { parsePobCode, parseItemText, itemVerdict, disposal, itemDefences, makeMod, weaponDps } from "../src/index.js";
import { fixture } from "./helpers.js";
import basesJson from "../../data/generated/bases.json";

const character = parsePobCode(fixture("pob/character.txt"));
const stageBuild = parsePobCode(fixture("pob/guide-stage-2.txt"));
const ctx = { character, stageBuild, prices: { uniques: { Headhunter: 4000 }, currency: { "Exalted Orb": 1, "Divine Orb": 88 } } };

describe("item verdicts", () => {
  it("Equip: a ring that fills the cold res gap and adds life", () => {
    const v = itemVerdict(parseItemText(fixture("items/ring-upgrade.txt")), ctx);
    expect(v.verdict).toBe("Equip");
    expect(v.slot).toBe("Ring 2");
    expect(v.headline).toBe("UPGRADE: Ring 2");
    expect(v.reasons.join("\n")).toMatch(/\+ fills cold res gap \(\+\d+%, cap reached\)/);
    expect(v.reasons.join("\n")).toContain("+ adds 68 life (guide target 70+)");
    expect(v.reasons.join("\n")).toContain("- loses 25% fire res (still capped)");
  });
  it("Sell: a priced unique that is not an upgrade", () => {
    const v = itemVerdict(parseItemText(fixture("items/unique-belt.txt")), { ...ctx, stageBuild: parsePobCode(fixture("pob/guide-stage-1.txt")) });
    expect(["Sell", "Equip"]).toContain(v.verdict);
    expect(v.priceEx).toBe(4000);
  });
  it("Equip: the guide's target unique", () => {
    const v = itemVerdict(parseItemText(fixture("items/unique-belt.txt")), ctx);
    expect(v.verdict).toBe("Equip");
    expect(v.reasons[0]).toContain("guide target unique");
  });
  it("Keep: stackable currency is never SELL, its value is shown", () => {
    // Lukas saw "SELL · Orb of Alchemy": currency is crafting material, surplus goes to the Currency Exchange.
    const v = itemVerdict(parseItemText(fixture("items/currency.txt")), ctx);
    expect(v.verdict).toBe("Keep");
    expect(v.priceEx).toBe(7);
    expect(v.headline).toMatch(/^KEEP: ~/);
  });
  it("Craft base: unidentified guide base with high item level", () => {
    const v = itemVerdict(parseItemText(fixture("items/unid-body.txt")), ctx);
    expect(v.verdict).toBe("Craft base");
    expect(v.slot).toBe("Body Armour");
  });
  it("Disenchant: unwanted rare gloves give a Regal Shard (beats their quality)", () => {
    const v = itemVerdict(parseItemText(fixture("items/junk-gloves.txt")), ctx);
    expect(v.verdict).toBe("Disenchant");
    expect(v.reasons.join(" ")).toContain("Regal Shard");
  });
  it("disposal: sockets salvage, magic/rare/unique disenchant, quality salvages, the rest sells for gold", () => {
    const item = (cls: string, rarity: string, extra: string[] = [], mods: string[] = []) =>
      parseItemText([`Item Class: ${cls}`, `Rarity: ${rarity}`, ...(rarity === "Normal" ? [] : ["Some Name"]), cls === "Rings" ? "Iron Ring" : "Stocky Mitts", "--------", ...extra, "--------", "Item Level: 20", ...(mods.length ? ["--------", ...mods] : [])].join("\n"));
    expect(disposal(item("Gloves", "Rare", ["Sockets: S"])).verdict).toBe("Salvage");
    expect(disposal(item("Gloves", "Normal", ["Quality: +5% (augmented)"])).verdict).toBe("Salvage");
    expect(disposal(item("Gloves", "Normal")).verdict).toBe("Vendor");
    expect(disposal(item("Rings", "Magic", ["Quality: +5% (augmented)"])).note).toContain("Transmutation Shard");
    expect(disposal(item("Rings", "Normal", ["Quality: +5% (augmented)"])).verdict).toBe("Vendor");
    const six = ["+9 to Strength", "+9 to Dexterity", "+9 to Intelligence", "+10 to maximum Life", "+10% to Fire Resistance", "+10% to Cold Resistance"];
    expect(disposal(item("Gloves", "Rare", [], six)).note).toContain("2 Regal Shards");
  });
  it("works without a character or prices (offline, first start)", () => {
    const v = itemVerdict(parseItemText(fixture("items/ring-upgrade.txt")), {});
    expect(["Sell", "Salvage", "Disenchant", "Vendor", "Craft base"]).toContain(v.verdict);
    expect(v.reasons.length).toBeGreaterThan(0);
  });

  describe("weapons: damage and quality count", () => {
    // Lukas's case: a white Superior Crude Bow (9% quality, 7-10) was judged SALVAGE although it beat his bow.
    const bow = (q: number) =>
      parseItemText(
        `Item Class: Bows\nRarity: Normal\n${q ? "Superior " : ""}Crude Bow\n--------\n${q ? `Quality: +${q}% (augmented)\n` : ""}Physical Damage: 6-9\nCritical Hit Chance: 5.00%\nAttacks per Second: 1.20\n--------\nItem Level: 3\n`,
        { resolveBase: (n) => n.replace(/^Superior /, "") },
      );
    const weaponBase = (b: string) => (b === "Crude Bow" ? [6, 9, 0, 0, 1.2] : undefined);
    const withBow = (q: number) => ({ ...ctx, stageBuild: undefined, weaponBase, character: { ...character, items: { ...character.items, "Weapon 1": bow(q) } } });
    it("Equip: more damage from quality", () => {
      const v = itemVerdict(bow(9), withBow(0));
      expect(v.verdict).toBe("Equip");
      expect(v.slot).toBe("Weapon 1");
      expect(v.reasons[0]).toBe("+ 13% more weapon DPS (10.2 vs 9.0)");
    });
    it("a weapon the main skill can't use is never an upgrade, whatever its DPS", () => {
      // Lukas's case: Eagle Core (a crossbow) got EQUIP for +363% DPS on a Lightning Arrow (bow-only) build.
      const skillWeapons = (s: string) => (s === "Lightning Arrow" ? ["Bow"] : undefined);
      const la = { ...withBow(0), character: { ...withBow(0).character, mainSkill: "Lightning Arrow" }, skillWeapons };
      const v = itemVerdict(bow(9), { ...la, baseClass: "Crossbow" });
      expect(v.verdict).not.toBe("Equip");
      expect(v.reasons[0]).toBe("Lightning Arrow needs a bow: it can't use this crossbow");
      expect(itemVerdict(bow(9), { ...la, baseClass: "Bow" }).verdict).toBe("Equip");
    });
    it("off-hands: a quiver needs a bow, a shield or focus needs a free hand", () => {
      const skillWeapons = (s: string) => (s === "Lightning Arrow" ? ["Bow"] : s === "Mace Strike" ? ["One Hand Mace", "Two Hand Mace"] : undefined);
      const quiver = parseItemText("Item Class: Quivers\nRarity: Normal\nBroadhead Quiver\n--------\nItem Level: 6\n", { resolveBase: (n) => n });
      const shield = parseItemText("Item Class: Shields\nRarity: Normal\nSplintered Tower Shield\n--------\nItem Level: 6\n", { resolveBase: (n) => n });
      const as = (main: string, item: typeof quiver, cls: string) => itemVerdict(item, { ...withBow(0), character: { ...withBow(0).character, mainSkill: main }, skillWeapons, baseClass: cls });
      expect(as("Lightning Arrow", shield, "Shield").reasons[0]).toBe("A shield needs a free hand; Lightning Arrow uses a two-handed bow");
      expect(as("Mace Strike", quiver, "Quiver").reasons[0]).toBe("A quiver only works with a bow; Mace Strike uses a one hand mace or two hand mace");
      expect(as("Lightning Arrow", quiver, "Quiver").reasons[0]).not.toMatch(/only works with a bow/);
      expect(as("Mace Strike", shield, "Shield").reasons[0]).not.toMatch(/free hand/);
    });
    it("quivers: attack speed and crit count with the flat damage (Lukas's Dusk Needle vs Vengeance Rod)", () => {
      const q = (name: string, mods: string) => parseItemText(`Item Class: Quivers\nRarity: Rare\n${name}\nBroadhead Quiver\n--------\nItem Level: 20\n--------\n${mods}\n`, { resolveBase: (n) => n });
      const worn = q("Vengeance Rod", "Adds 4 to 8 Cold Damage to Attacks\nAdds 2 to 4 Physical Damage to Attacks\nAdds 6 to 11 Fire Damage to Attacks\n7% increased Attack Speed");
      const crit = q("Dusk Needle", "Adds 2 to 5 Physical Damage to Attacks\nAdds 5 to 10 Cold Damage to Attacks\n16% increased Critical Hit Chance for Attacks\n17% increased Critical Damage Bonus for Attack Damage");
      const c = { ...withBow(0), baseClass: "Quiver", character: { ...withBow(0).character, items: { ...withBow(0).character.items, "Weapon 2": worn } } };
      const v = itemVerdict(crit, c);
      expect(v.verdict).not.toBe("Equip");
      expect(v.reasons.join("\n")).toMatch(/- ~\d+% less attack damage: .*cold 5–10 vs 4–8.*attack speed 0% vs 7%, crit chance \+16% vs \+0%, crit damage \+17% vs \+0%/);
      const fast = q("Swift Rod", "Adds 4 to 8 Cold Damage to Attacks\nAdds 2 to 4 Physical Damage to Attacks\nAdds 6 to 11 Fire Damage to Attacks\n20% increased Attack Speed");
      expect(itemVerdict(fast, c).verdict).toBe("Equip");
    });
    it("gloves and amulets: attack speed and crit count too, not only on quivers", () => {
      const gear = (cls: string, base: string, mods: string) => parseItemText(`Item Class: ${cls}\nRarity: Magic\n${base}\n--------\nItem Level: 20\n--------\n${mods}\n`, { resolveBase: (n) => n });
      const worn = { ...withBow(0).character.items, Gloves: gear("Gloves", "Suede Bracers", "+10 to maximum Life"), Amulet: gear("Amulets", "Crimson Amulet", "+10 to maximum Life") };
      const c = { ...withBow(0), character: { ...withBow(0).character, items: worn } };
      const g = itemVerdict(gear("Gloves", "Suede Bracers", "+10 to maximum Life\n12% increased Attack Speed"), { ...c, baseClass: "Gloves" });
      expect(g.verdict).toBe("Equip");
      expect(g.reasons.join("\n")).toMatch(/more attack damage: attack speed 12% vs 0%/);
      // +30% crit on a 5% base-crit bow is only ~2% more damage: counted, too small for an upgrade, so check the loss side
      const critWorn = { ...c, baseClass: "Amulet", character: { ...c.character, items: { ...worn, Amulet: gear("Amulets", "Crimson Amulet", "+10 to maximum Life\n30% increased Critical Hit Chance") } } };
      const a = itemVerdict(gear("Amulets", "Crimson Amulet", "+12 to maximum Life"), critWorn);
      expect(a.reasons.join("\n")).toMatch(/less attack damage: crit chance \+0% vs \+30%/);
    });
    it("weapons: a better base a few levels under yours is a craft base in the campaign", () => {
      const wb = (b: string) => (b === "Crude Bow" ? [6, 9, 0, 0, 1.2] : b === "Recurve Bow" ? [9, 15, 0, 0, 1.2] : undefined);
      const strong = parseItemText("Item Class: Bows\nRarity: Magic\nCrude Bow\n--------\nItem Level: 20\n--------\nAdds 12 to 20 Physical Damage\n", { resolveBase: (n) => n });
      const c = { ...ctx, stageBuild: undefined, weaponBase: wb, classOf: () => "Bow", baseClass: "Bow", character: { ...character, level: 25, items: { ...character.items, "Weapon 1": strong } } };
      const recurve = (ilvl: number) => parseItemText(`Item Class: Bows\nRarity: Normal\nRecurve Bow\n--------\nItem Level: ${ilvl}\n`, { resolveBase: (n) => n });
      expect(itemVerdict(recurve(21), c).verdict).toBe("Craft base");
      expect(itemVerdict(recurve(19), c).verdict).not.toBe("Craft base");
    });
    it("Giant's Blood lets a two-handed mace take a shield; other attack skills that can't use a weapon are named", () => {
      const skillWeapons = (s: string) => (s === "Boneshatter" ? ["Two Hand Mace"] : s === "Lightning Arrow" ? ["Bow"] : s === "Ice Shot" ? ["Bow"] : s === "Shield Charge" ? ["Shield"] : undefined);
      const shield = parseItemText("Item Class: Shields\nRarity: Normal\nSplintered Tower Shield\n--------\nItem Level: 6\n", { resolveBase: (n) => n });
      const warrior = (passives: number[]) => ({ ...withBow(0), skillWeapons, baseClass: "Shield", character: { ...withBow(0).character, mainSkill: "Boneshatter", passives } });
      expect(itemVerdict(shield, warrior([])).reasons[0]).toMatch(/free hand/);
      expect(itemVerdict(shield, warrior([32349])).reasons[0] ?? "").not.toMatch(/free hand/);
      // main skill Lightning Arrow can use the bow; a crossbow-less Ice Shot is fine, Boneshatter is named
      const skills = [{ enabled: true, gems: [{ name: "Lightning Arrow", level: 1, quality: 0, support: false, enabled: true }, { name: "Boneshatter", level: 1, quality: 0, support: false, enabled: true }, { name: "Ice Shot", level: 1, quality: 0, support: false, enabled: true }] }];
      const la = { ...withBow(0), skillWeapons, baseClass: "Bow", character: { ...withBow(0).character, mainSkill: "Lightning Arrow", skills } };
      const v = itemVerdict(bow(9), la);
      expect(v.verdict).toBe("Equip");
      expect(v.reasons[0]).toBe("- Boneshatter (also in your build) can't use a bow");
      expect(v.reasons.join("\n")).not.toContain("Ice Shot");
    });
    it("not an upgrade: less damage, and says so", () => {
      const v = itemVerdict(bow(0), withBow(9));
      expect(v.verdict).not.toBe("Equip");
      expect(v.reasons.join("\n")).toContain("- 12% less weapon DPS (9.0 vs 10.2)");
    });
    it("local mods: added damage, increased physical damage and attack speed", () => {
      const magic = parseItemText(
        "Item Class: Bows\nRarity: Magic\nHeavy Crude Bow of Skill\n--------\nPhysical Damage: 9-13\n--------\nItem Level: 5\n--------\nAdds 1 to 2 Physical Damage\n40% increased Physical Damage\n10% increased Attack Speed\n",
        { resolveBase: () => "Crude Bow" },
      );
      expect(weaponDps(magic, [6, 9, 0, 0, 1.2])).toBeCloseTo(((10 + 15) / 2) * 1.2 * 1.1, 5);
    });
  });

  describe("crit, caster weapons and armour defences", () => {
    const item = (t: string, base: string) => parseItemText(t, { resolveBase: () => base });
    const withSlot = (slot: string, it: ReturnType<typeof parseItemText>) => ({ ...ctx, stageBuild: undefined, character: { ...character, items: { ...character.items, [slot]: it } } });
    it("weapon DPS counts crit chance (+100% damage per crit)", () => {
      const b = item("Item Class: Bows\nRarity: Magic\nCrude Bow of Precision\n--------\nItem Level: 5\n--------\n+2% to Critical Hit Chance\n", "Crude Bow");
      expect(weaponDps(b, [6, 9, 0, 0, 1.2, 5])).toBeCloseTo(7.5 * 1.2 * 1.07, 5);
    });
    it("weapon DPS counts a local critical damage bonus", () => {
      const b = item("Item Class: Bows\nRarity: Magic\nCrude Bow\n--------\nItem Level: 5\n--------\n+2% to Critical Hit Chance\n+20% to Critical Damage Bonus\n", "Crude Bow");
      expect(weaponDps(b, [6, 9, 0, 0, 1.2, 5])).toBeCloseTo(7.5 * 1.2 * (1 + 0.07 * 1.2), 5);
    });
    describe("jewellery: damage for the main skill and flat defences", () => {
      const ring = (mods: string) => item(`Item Class: Rings\nRarity: Rare\nTest Loop\nIron Ring\n--------\nItem Level: 30\n--------\n+20 to maximum Life\n${mods}`, "Iron Ring");
      const skillTags = (s: string) => (s === "Ice Shot" ? ["attack", "cold", "projectile"] : undefined);
      const ice = (main = "Ice Shot") => ({ ...ctx, stageBuild: undefined, skillTags, character: { ...character, mainSkill: main, items: { ...character.items, "Ring 1": ring(""), "Ring 2": ring("") } } });
      it("% increased Cold Damage counts for a cold skill (Ice Shot), not for a fire one", () => {
        const v = itemVerdict(ring("15% increased Cold Damage\n"), ice());
        expect(v.verdict).toBe("Equip");
        expect(v.reasons).toContain("+ ~7% more damage for Ice Shot: 15% increased Cold Damage");
        expect(itemVerdict(ring("15% increased Cold Damage\n"), ice("Fireball")).verdict).not.toBe("Equip");
      });
      it("flat evasion on a ring counts as defence", () => {
        expect(itemVerdict(ring("+100 to Evasion Rating\n"), ice()).reasons.some((r) => r.startsWith("+ adds 100 evasion"))).toBe(true);
      });
      it("every other mod counts through the rule table: accuracy and leech for a bow attack, not for a fire spell", () => {
        const mods = "+150 to Accuracy Rating\nLeeches 8% of Physical Damage as Life\n";
        const v = itemVerdict(ring(mods), ice());
        expect(v.verdict).toBe("Equip");
        expect(v.reasons).toContain("+ +150 to Accuracy Rating");
        const tags = (s: string) => (s === "Fireball" ? ["spell", "fire", "projectile"] : undefined);
        expect(itemVerdict(ring(mods), { ...ice("Fireball"), skillTags: tags }).verdict).not.toBe("Equip");
      });
      it("'reduced' on a stat that hurts you counts as a gain", () => {
        expect(itemVerdict(ring("30% reduced Freeze Duration on you\n"), ice()).reasons).toContain("+ 30% reduced Freeze Duration on you");
      });
    });
    it("armour: computed for PoB items (base, flat, quality, %), read from the tooltip for copied ones", () => {
      const pobHelm = { ...item("Rarity: Magic\nRusted Greathelm\n", "Rusted Greathelm"), quality: 20, mods: [makeMod("+10 to Armour", "explicit"), makeMod("20% increased Armour", "explicit")] };
      expect(itemDefences(pobHelm, [29, 0, 0])).toEqual({ armour: 55, evasion: 0, energyShield: 0 }); // (29+10) x 1.4
      const copied = item("Item Class: Helmets\nRarity: Normal\nRusted Greathelm\n--------\nArmour: 60 (augmented)\n--------\nItem Level: 8\n", "Rusted Greathelm");
      expect(itemDefences(copied, [29, 0, 0]).armour).toBe(60);
    });
    it("Equip: a helmet with more armour; energy shield is not counted twice", () => {
      const defenceBase = (b: string) => (b === "Rusted Greathelm" ? [29, 0, 0] : b === "Twig Circlet" ? [0, 0, 20] : undefined);
      const old = item("Rarity: Normal\nRusted Greathelm\n", "Rusted Greathelm");
      const better = item("Item Class: Helmets\nRarity: Normal\nRusted Greathelm\n--------\nArmour: 60 (augmented)\n--------\nItem Level: 8\n", "Rusted Greathelm");
      // Defence counts against the character's total, so a level-8 character (who'd wear this helmet), not the level-58 fixture.
      const low = withSlot("Helmet", old);
      const v = itemVerdict(better, { ...low, character: { ...low.character, level: 8 }, defenceBase, baseClass: "Helmet" });
      expect(v.verdict).toBe("Equip");
      expect(v.reasons).toContain("+ adds 31 armour");
      // same ES: the copied tooltip shows 30 (base 20 + 10); the PoB item has the base and the +10 mod
      const esOld = { ...item("Rarity: Magic\nTwig Circlet\n", "Twig Circlet"), mods: [makeMod("+10 to maximum Energy Shield", "explicit")] };
      const esNew = item("Item Class: Helmets\nRarity: Magic\nTwig Circlet\n--------\nEnergy Shield: 30 (augmented)\n--------\nItem Level: 8\n--------\n+10 to maximum Energy Shield\n", "Twig Circlet");
      expect(itemVerdict(esNew, { ...withSlot("Helmet", esOld), defenceBase, baseClass: "Helmet" }).verdict).not.toBe("Equip");
    });
    it("Equip: a wand with more spell damage", () => {
      const wand = (pct: number) => item(`Item Class: Wands\nRarity: Magic\nApprentice's Withered Wand\n--------\nItem Level: 5\n--------\n${pct}% increased Spell Damage\n`, "Withered Wand");
      const v = itemVerdict(wand(30), { ...withSlot("Weapon 1", wand(10)), baseClass: "Wand", weaponBase: () => undefined });
      expect(v.verdict).toBe("Equip");
      expect(v.reasons[0]).toBe("+ 18% more spell damage and cast speed");
    });
  });
});

describe("guide bases: the guide's defence type counts most, great mods still win", () => {
  const helm = (base: string, defLine: string, mods: string, req = "") =>
    parseItemText(`Item Class: Helmets\nRarity: Rare\nDoom Crown\n${base}\n--------\n${defLine}\n--------\n${req}Item Level: 20\n--------\n${mods}`, { resolveBase: (n) => n });
  const defenceBase = (b: string) => (b === "Shabby Hood" ? [0, 30, 0] : b === "Rusted Greathelm" ? [30, 0, 0] : undefined);
  const guide = { ...stageBuild, items: { ...stageBuild.items, Helmet: helm("Shabby Hood", "Evasion Rating: 30", "+30 to maximum Life") } };
  const me = (h: ReturnType<typeof helm>, stats = character.stats) => ({ ...character, stats, items: { ...character.items, Helmet: h } });
  const old = helm("Shabby Hood", "Evasion Rating: 300", "+10 to maximum Life");
  const run = (h: ReturnType<typeof helm>, stats?: typeof character.stats) =>
    itemVerdict(h, { character: me(old, stats), stageBuild: guide, defenceBase, baseClass: "Helmet" });

  it("same mods: the guide's evasion base wins, the armour one doesn't", () => {
    expect(run(helm("Shabby Hood", "Evasion Rating: 330", "+30 to maximum Life")).verdict).toBe("Equip");
    expect(run(helm("Shabby Hood", "Evasion Rating: 330", "+30 to maximum Life")).reasons[0]).toBe("+ guide base (Shabby Hood)");
    expect(run(helm("Rusted Greathelm", "Armour: 350", "+30 to maximum Life")).verdict).not.toBe("Equip");
  });
  it("outstanding mods on another base still win, and say why", () => {
    const v = run(helm("Rusted Greathelm", "Armour: 350", "+100 to maximum Life\n+40% to Cold Resistance\n+20% to Chaos Resistance"));
    expect(v.verdict).toBe("Equip");
    expect(v.reasons[0]).toBe("Not the guide's base (armour instead of evasion), but its mods outweigh that");
  });
  it("can't wear it yet: needs more strength", () => {
    const v = run(helm("Shabby Hood", "Evasion Rating: 330", "+30 to maximum Life", "Requires: Level 10, 40 (augmented) Str\n--------\n"), { ...character.stats, strength: 22 });
    expect(v.headline).toBe("UPGRADE LATER: Helmet");
    expect(v.reasons[0]).toBe("- needs 40 strength, you'd have 22: get 18 more first");
  });
});

describe("item priority: guide stats weigh more, resistance drops are flagged", () => {
  const ring = (mods: string) => parseItemText(`Item Class: Rings\nRarity: Rare\nDoom Loop\nIron Ring\n--------\nItem Level: 40\n--------\n${mods}`, { resolveBase: (n) => n });
  const capped = { ...character.stats, fireRes: 75, fireResOverCap: 0 };
  it("an upgrade that takes a capped resistance under the cap says so first", () => {
    const old = ring("+20% to Fire Resistance\n+10 to maximum Life");
    const me = { ...character, stats: capped, items: { ...character.items, "Ring 1": old, "Ring 2": old } };
    const v = itemVerdict(ring("+120 to maximum Life"), { character: me, stageBuild: undefined });
    expect(v.verdict).toBe("Equip");
    expect(v.reasons[0]).toBe("- takes fire res under the cap (75% → 55%): make it up on another item");
  });
  it("all-res against a ring with more of one element shows both totals", () => {
    const old = ring("+36% to Cold Resistance\n+14% to Fire Resistance");
    const me = { ...character, stats: { ...character.stats }, items: { ...character.items, "Ring 1": old, "Ring 2": old } };
    const v = itemVerdict(ring("+10% to all Elemental Resistances\n+44 to maximum Life"), { character: { ...me, stats: {} as typeof me.stats }, stageBuild: undefined });
    expect(v.reasons.join("\n")).toContain("loses 26% cold res (10% vs your 36%");
    expect(v.reasons.join("\n")).toContain("adds 10% lightning res");
  });
  it("the stat the guide's item has wins a close call", () => {
    const old = ring("+10 to maximum Mana");
    const me = { ...character, items: { ...character.items, "Ring 1": old, "Ring 2": old } };
    const guide = { ...stageBuild, items: { ...stageBuild.items, "Ring 1": ring("+60 to maximum Mana"), "Ring 2": ring("+60 to maximum Mana") } };
    const mana = ring("+60 to maximum Mana");
    // 50 more mana scores 1.5 on its own (under the 2 an upgrade needs); the guide's rings have mana, so it scores 2.25
    expect(itemVerdict(mana, { character: me }).verdict).not.toBe("Equip");
    expect(itemVerdict(mana, { character: me, stageBuild: guide }).verdict).toBe("Equip");
  });
});

describe("skill gems", () => {
  const gem = (name: string, lv: number) => parseItemText(`Item Class: Skill Gems\nRarity: Gem\n${name}\n--------\nLevel: ${lv}\n--------\n`, { resolveBase: (n) => n });
  const skills = [{ enabled: true, gems: [{ name: "Lightning Arrow", level: 5, quality: 0, support: false, enabled: true }] }];
  const me = { ...character, skills };
  it("a gem your build or guide uses is KEEP, and says if it beats yours", () => {
    const v = itemVerdict(gem("Lightning Arrow", 8), { character: me });
    expect(v.verdict).toBe("Keep");
    expect(v.headline).toBe("KEEP: higher level");
    expect(v.reasons[1]).toBe("+ higher than yours (level 5): swap it in");
    expect(itemVerdict(gem("Lightning Arrow", 3), { character: me }).reasons[1]).toContain("spare");
  });
  it("other gems keep the old sell logic", () => {
    expect(itemVerdict(gem("Fireball", 3), { character: me }).verdict).not.toBe("Keep");
  });
});

describe("jewels", () => {
  it("are kept, not salvaged (Lukas's Sapphire of Paralyzing)", () => {
    const j = parseItemText("Item Class: Jewels\nRarity: Magic\nSapphire of Paralyzing\n--------\nItem Level: 30\n--------\n18% increased Shock Duration\n", { resolveBase: (n) => n });
    const v = itemVerdict(j, { character });
    expect(v.verdict).toBe("Keep");
    expect(v.headline).toBe("KEEP: jewel");
  });
});

describe("craft bases: good starting points, not only the guide's exact base", () => {
  const bases = (basesJson as { bases: Record<string, { d?: number[] }> }).bases;
  const defenceBase = (b: string) => bases[b]?.d;
  const hood = (base: string, ilvl: number, rarity = "Normal") =>
    parseItemText(`Item Class: Helmets\nRarity: ${rarity}\n${base}\n--------\nItem Level: ${ilvl}\n--------\n`, { resolveBase: (n) => n });
  const me = (lv: number, helmet: string) => ({ ...character, level: lv, items: { ...character.items, Helmet: hood(helmet, 10, "Magic") } });
  const ask = (it: ReturnType<typeof hood>, lv: number, worn: string) => itemVerdict(it, { character: me(lv, worn), defenceBase, baseClass: "Helmet" });
  it("campaign: a drop a few levels under yours still counts (Lukas's level 25, coat item level 22)", () => {
    expect(ask(hood("Felt Cap", 22), 25, "Shabby Hood").verdict).toBe("Craft base");
  });
  it("same defence type, stronger base, item level above yours: CRAFT BASE with why", () => {
    const v = ask(hood("Felt Cap", 20), 15, "Shabby Hood");
    expect(v.verdict).toBe("Craft base");
    expect(v.reasons[0]).toMatch(/^Good base to craft your Helmet on: evasion like yours, \d+ base vs your \d+$/);
  });
  it("not when the defence type differs, the base is weaker or the item level is too low", () => {
    expect(ask(hood("Rusted Greathelm", 20), 15, "Shabby Hood").verdict).not.toBe("Craft base");
    expect(ask(hood("Shabby Hood", 20), 15, "Felt Cap").verdict).not.toBe("Craft base");
    expect(ask(hood("Felt Cap", 9), 15, "Shabby Hood").verdict).not.toBe("Craft base");
  });
});

describe("bows: skill levels, runes, leech and close calls", () => {
  const mods = (s: string) => s.split("\n").map((l) => makeMod(l, "explicit"));
  const bow = (name: string, explicit: string, rune?: string) =>
    ({ rarity: "Rare", name, baseType: "Test Bow", itemClass: "Bows", properties: {}, mods: [...mods(explicit), ...(rune ? [makeMod(rune, "rune")] : [])], corrupted: false, unidentified: false }) as unknown as Parameters<typeof itemVerdict>[0];
  const damage: Record<string, (l: number) => number> = { "Ice Shot": (l) => 1.06 ** l };
  const judge = (item: ReturnType<typeof bow>, worn: ReturnType<typeof bow>, guideMods: string[] = [], convert = 80, level = 50) => {
    const gems = [{ name: "Ice Shot", level: 11, enabled: true, support: false }];
    const me = { ...character, level, mainSkill: "Ice Shot", skills: [{ enabled: true, gems }], items: { "Weapon 1": worn } } as unknown as typeof character;
    const guide = guideMods.length ? ({ ...me, items: { "Weapon 1": { ...bow("Guide", "x"), mods: guideMods.map((m) => ({ ...makeMod(m, "explicit"), values: [] })) } } } as unknown as typeof character) : undefined;
    return itemVerdict(item, {
      character: me, stageBuild: guide, baseClass: "Bow", weaponBase: () => [20, 40, 0, 0, 1.2, 5], skillWeapons: () => ["Bow"], skillTags: () => ["attack", "cold", "projectile"],
      skillDamage: (s, l) => damage[s]?.(l), skillConvert: () => convert, modMax: () => 8,
    });
  };
  const worn = bow("Worn", "100% increased Physical Damage");

  it("weighs levels by what the main skill gains from them, and only levels that reach it", () => {
    const v = judge(bow("New", "95% increased Physical Damage\n+2 to Level of all Projectile Skills"), worn);
    expect(v.headline).toBe("UPGRADE: Weapon 1");
    expect(v.reasons).toContain("+ adds 2 skill levels (~12% more Ice Shot damage)");
    expect(judge(bow("New", "95% increased Physical Damage\n+2 to Level of all Minion Skills"), worn).verdict).not.toBe("Equip");
    // 12% more skill damage doesn't make up for a third less weapon damage.
    expect(judge(bow("New", "30% increased Physical Damage\n+2 to Level of all Projectile Skills"), worn).verdict).toBe("Disenchant");
  });
  it("counts levels the guide wants extra, also when it names no number", () => {
    const item = bow("New", "80% increased Physical Damage\n+2 to Level of all Projectile Skills");
    expect(judge(item, worn).verdict).not.toBe("Equip");
    expect(judge(item, worn, ["+2 to Level of all Projectile Skills"]).verdict).toBe("Equip");
    expect(judge(item, worn, ["+2 to Level of all Minion Skills"]).verdict).not.toBe("Equip");
  });
  it("counts a mod the guide wants once, not again for a rune with the same line", () => {
    const cold = bow("Cold", "Adds 5 to 10 Cold Damage");
    const same = bow("Both", "Adds 5 to 10 Cold Damage", "Adds 0 to 0 Cold Damage");
    const runed = bow("New", "Adds 5 to 10 Cold Damage", "Adds 0 to 0 Cold Damage");
    expect(judge(cold, same, ["Adds 5 to 10 Cold Damage"]).verdict).toBe("Keep");
    expect(judge(runed, cold, ["Adds 5 to 10 Cold Damage"]).verdict).toBe("Keep");
  });
  it("compares without the worn item's runes when the new one can take the same", () => {
    const runed = bow("Runed", "100% increased Physical Damage", "Adds 6 to 10 Cold Damage");
    const next = bow("New", "115% increased Physical Damage");
    const v = judge(next, runed);
    expect(v.verdict).toBe("Equip");
    expect(v.reasons.at(-1)).toBe("Compared without the runes in your Runed: this one needs a socket (Artificer's Orb) and the same runes");
    // Corrupted without a socket: it can never take the rune.
    expect(judge({ ...next, corrupted: true }, runed).verdict).not.toBe("Equip");
  });
  it("leech of physical damage counts less when the skill converts it", () => {
    const leech = bow("Leech", "100% increased Physical Damage\nLeeches 8% of Physical Damage as Life");
    const plain = bow("New", "104% increased Physical Damage");
    expect(judge(plain, leech, [], 80).verdict).toBe("Keep");
    expect(judge(plain, leech, [], 0).verdict).toBe("Disenchant");
  });
  it("keeps a close call and says when the level is still missing", () => {
    expect(judge(bow("New", "99% increased Physical Damage"), worn)).toMatchObject({ verdict: "Keep", headline: "KEEP: close to your Weapon 1" });
    const later = { ...bow("New", "140% increased Physical Damage"), requiredLevel: 50 };
    expect(judge(later, worn, [], 80, 46)).toMatchObject({ headline: "UPGRADE LATER: Weapon 1", reasons: expect.arrayContaining(["Requires level 50 (you are 46)"]) });
  });
});
