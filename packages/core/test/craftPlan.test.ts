import { describe, expect, it } from "vitest";
import { craftPlan, parseItemText, rowFits, type CraftData } from "../src/index.js";
import crafting from "../../data/generated/crafting.json";

const data = crafting as unknown as CraftData;
const hoodBase = { type: "Helmet", subType: "Evasion", tags: (crafting.baseTags as Record<string, string[]>)["Shabby Hood"] };
const hood = parseItemText(`Item Class: Helmets
Rarity: Magic
Hale Shabby Hood of the Seal
--------
Evasion Rating: 19
--------
Item Level: 14
--------
+17 to maximum Life
+9% to Cold Resistance
`, { resolveBase: () => "Shabby Hood" });

describe("crafting planner", () => {
  it("shows slots with tiers (1 = best) and plans the missing mods", () => {
    const p = craftPlan(hood, hoodBase, [{ stat: "fireRes", required: true }, { template: "#% increased Evasion Rating", required: false }], data);
    expect(p.prefixes[0]).toMatchObject({ state: "have", name: "Hale", tier: 10, tiers: 10, best: 9 });
    expect(p.suffixes[0]).toMatchObject({ state: "have", name: "of the Seal", tier: 8, tiers: 8 });
    expect(p.suffixes[1]).toMatchObject({ state: "planned", step: 1 });
    expect(p.prefixes[1]).toMatchObject({ state: "planned", name: "Shade's", step: 2 });
    // one open slot takes a Gnawed bone (campaign item level), the other an Exalted Orb
    expect(p.steps.map((s) => s.currency)).toEqual(["Lesser Essence of Insulation", "Exalted Orb", "Gnawed Rib", "Exalted Orb", "Armourer's Scrap"]);
    expect(p.steps[3].count).toBe(1);
  });
  it("the budget changes the steps: cheap leaves slots open, best adds omen steps", () => {
    const wants = [{ stat: "fireRes" as const, required: true }, { template: "#% increased Evasion Rating", required: false }];
    const cheap = craftPlan(hood, hoodBase, wants, data, "cheap").steps.map((s) => s.currency);
    expect(cheap).toEqual(["Lesser Essence of Insulation", "Exalted Orb", "Armourer's Scrap"]);
    const best = craftPlan(hood, hoodBase, wants, data, "best");
    expect(best.steps.map((s) => s.currency)).toEqual(["Lesser Essence of Insulation", "Omen of Sinistral Exaltation", "Exalted Orb", "Gnawed Rib", "Exalted Orb", "Armourer's Scrap"]);
    expect(best.prefixes[1]).toMatchObject({ name: "Shade's", step: 3 });
  });
  it("reads the game's tier and side from Ctrl+Alt+C", () => {
    const adv = parseItemText(`Item Class: Helmets
Rarity: Magic
Hale Shabby Hood
--------
Item Level: 14
--------
{ Prefix Modifier "Hale" (Tier: 13) — Life }
+17(10-19) to maximum Life
`, { resolveBase: () => "Shabby Hood" });
    expect(adv.mods[0]).toMatchObject({ affix: "prefix", tier: 13, header: 1 });
    const p = craftPlan(adv, hoodBase, [], data);
    expect(p.steps[0].currency).toBe("Orb of Augmentation");
  });
  it("blocks corrupted items, identifies first", () => {
    expect(craftPlan({ ...hood, corrupted: true }, hoodBase, [], data).blocked).toMatch(/^Corrupted/);
    expect(craftPlan({ ...hood, unidentified: true }, hoodBase, [], data).steps[0].currency).toBe("Scroll of Wisdom");
  });
});

describe("map and endgame routes", () => {
  const vestBase = { type: "Body Armour", subType: "Evasion", tags: (crafting.baseTags as Record<string, string[]>)["Leather Vest"] };
  const vest = (rarity: string, ilvl: number, pre: string[], suf: string[], des?: string) =>
    parseItemText(
      `Item Class: Body Armours\nRarity: ${rarity}\n${rarity === "Rare" ? "Doom Coat\n" : ""}Leather Vest\n--------\nEvasion Rating: 30\n--------\nItem Level: ${ilvl}\n--------\n` +
        [...pre.map((m) => `{ Prefix Modifier "P" }\n${m}`), ...suf.map((m) => `{ Suffix Modifier "S" }\n${m}`), ...(des ? [`{ Desecrated Suffix Modifier "of the Hunt" (Tier: 2) }\n${des}`] : [])].join("\n") +
        "\n",
      { resolveBase: () => "Leather Vest" },
    );
  const lifeFire = [{ stat: "life" as const, required: true }, { stat: "fireRes" as const, required: true }];
  const cur = (p: ReturnType<typeof craftPlan>) => p.steps.map((s) => s.currency);

  it("Greater and Perfect orbs on high item level bases, by budget", () => {
    const white = vest("Normal", 80, [], []);
    expect(cur(craftPlan(white, vestBase, [], data, "cheap")).slice(0, 2)).toEqual(["Orb of Transmutation", "Orb of Augmentation"]);
    expect(cur(craftPlan(white, vestBase, [], data, "safe")).slice(0, 2)).toEqual(["Greater Orb of Transmutation", "Greater Orb of Augmentation"]);
    expect(cur(craftPlan(white, vestBase, [], data, "best")).slice(0, 2)).toEqual(["Perfect Orb of Transmutation", "Perfect Orb of Augmentation"]);
  });

  it("Perfect Essence for a mod only it gives: Regal first, then the essence; best limits the removal to the useless side", () => {
    const wants = [{ template: "#% increased maximum Life", required: true }, { stat: "fireRes" as const, required: true }];
    const magic = craftPlan(vest("Magic", 80, ["+30 to maximum Mana"], ["+20% to Fire Resistance"]), vestBase, wants, data, "safe");
    expect(cur(magic)[0]).toBe("Greater Regal Orb");
    expect(magic.steps[0].text).toContain("Perfect Essence of the Body later needs the item's one crafted-mod slot");
    expect(cur(magic)[1]).toBe("Perfect Essence of the Body");
    expect(magic.steps[1].risk).toBe("risky");
    const best = craftPlan(vest("Rare", 80, ["+30 to maximum Mana"], ["+20% to Fire Resistance"]), vestBase, wants, data, "best");
    expect(cur(best).slice(0, 2)).toEqual(["Omen of Sinistral Crystallisation", "Perfect Essence of the Body"]);
    expect(best.steps[1].risk).toBe("safe");
  });

  it("full and missing a mod: Omen of Light on a useless desecrated mod (best), Forgemarks (safe)", () => {
    const full = vest("Rare", 70, ["+30 to maximum Mana", "+20 to Evasion Rating", "+10 to Stun Threshold"], ["+20% to Fire Resistance", "+10 to Dexterity"], "+8 to Intelligence");
    const wants = [{ stat: "fireRes" as const, required: true }, { stat: "coldRes" as const, required: true }];
    const best = craftPlan(full, vestBase, wants, data, "best");
    expect(cur(best)).toEqual(expect.arrayContaining(["Omen of Light", "Orb of Annulment", "Omen of Dextral Exaltation", "Greater Exalted Orb"]));
    const safe = craftPlan(full, vestBase, wants, data, "safe");
    const fm = safe.steps.find((s) => s.currency === "Incurable Hide")!;
    expect(fm.count).toBe(2); // the dexterity and the desecrated suffix
    expect(fm.text).toContain("Varric's Reforging Bench");
    expect(best.notes.join(" ")).toContain("no bone");
  });

  it("endgame: Fracturing Orb at exactly 4 mods with 2 wanted, Divine Orb last when a wanted mod rolled low", () => {
    const four = vest("Rare", 80, ["+30 to maximum Mana", "+40 to maximum Life"], ["+11% to Fire Resistance", "+10 to Dexterity"]);
    const p = craftPlan(four, vestBase, lifeFire, data, "best");
    expect(cur(p)[0]).toBe("Fracturing Orb");
    expect(p.steps[0].text).toContain("2 in 4");
    const lowRoll = [...p.prefixes, ...p.suffixes].some((s) => s.wanted && s.roll !== undefined && s.roll < 0.5);
    expect(lowRoll).toBe(true);
    expect(cur(p).at(-2)).toBe("Divine Orb");
    expect(cur(craftPlan(four, vestBase, lifeFire, data, "safe"))).not.toContain("Fracturing Orb");
  });

  it("a useless resistance of another element becomes the wanted one with a Flux", () => {
    const rare = vest("Rare", 70, ["+30 to maximum Mana"], ["+20% to Cold Resistance"]);
    const p = craftPlan(rare, vestBase, [{ stat: "fireRes", required: true }], data, "safe");
    expect(cur(p)[0]).toBe("Blazing Flux");
    expect(p.suffixes[0]).toMatchObject({ state: "planned", step: 1, text: "+20% to Cold Resistance → fire resistance" });
    expect(p.steps.some((s) => s.text.includes("can still roll"))).toBe(false); // no Exalted Orb for fire res any more
    // cold res wanted too: no flux, it would destroy a wanted mod
    const both = craftPlan(rare, vestBase, [{ stat: "fireRes", required: true }, { stat: "coldRes", required: true }], data, "safe");
    expect(cur(both)).not.toContain("Blazing Flux");
  });

  it("rings and amulets take quality from the catalyst that boosts the guide's mods", () => {
    const ringBase = { type: "Ring", tags: (crafting.baseTags as Record<string, string[]>)["Iron Ring"] };
    const ring = parseItemText("Item Class: Rings\nRarity: Rare\nDoom Loop\nIron Ring\n--------\nItem Level: 40\n--------\n+30 to maximum Mana\n", { resolveBase: () => "Iron Ring" });
    const p = craftPlan(ring, ringBase, [{ stat: "life", required: true }], data, "safe");
    expect(p.steps.at(-1)).toMatchObject({ currency: "Flesh Catalyst", count: 4 });
    expect(cur(craftPlan(ring, ringBase, [{ stat: "life", required: true }], data, "cheap"))).not.toContain("Flesh Catalyst");
    // best: catalyst quality first, the omen uses it up on the Exalted Orb for life, then quality again
    const best = cur(craftPlan(ring, ringBase, [{ stat: "life", required: true }], data, "best"));
    const i = best.indexOf("Omen of Catalysing Exaltation");
    expect(best.slice(i - 1, i + 1)).toEqual(["Flesh Catalyst", "Omen of Catalysing Exaltation"]);
    expect(best.slice(i + 1).some((c) => c.includes("Exalted Orb"))).toBe(true);
    expect(best.at(-1)).toBe("Flesh Catalyst");
    const two = cur(craftPlan(ring, ringBase, [{ stat: "life", required: true }, { stat: "fireRes", required: true }], data, "best"));
    expect(two.filter((c) => c === "Omen of Catalysing Exaltation")).toHaveLength(1);
  });

  it("campaign: an Upgrading Forgemark raises a wanted mod one tier (item level 35 and below)", () => {
    const p = craftPlan(hood, hoodBase, [{ stat: "life", required: true }], data, "safe");
    const up = p.steps.find((s) => s.currency === "Crimson Leather");
    // Named by mod text (plain Ctrl+C shows no affix names), and the mod row carries the step number.
    expect(up?.text).toContain("mark +17 to maximum Life (T10)");
    expect(p.prefixes.find((s) => s.name === "Hale")?.step).toBe(p.steps.indexOf(up!) + 1);
  });
});

describe("uniques", () => {
  const belt = (mods: string) =>
    parseItemText(`Item Class: Body Armours\nRarity: Unique\nBramblejack\nLeather Vest\n--------\nQuality: +10% (augmented)\nEvasion Rating: 30\n--------\nItem Level: 60\n--------\n${mods}\n`, { resolveBase: () => "Leather Vest" });
  const base = { type: "Body Armour", subType: "Evasion", tags: (crafting.baseTags as Record<string, string[]>)["Leather Vest"] };
  it("quality, then a Divine Orb when Ctrl+Alt+C shows low rolls", () => {
    const p = craftPlan(belt("+42(40-80) to maximum Life\n+30(25-30)% to Fire Resistance"), base, [], data, "safe");
    expect(p.blocked).toBeUndefined();
    expect(p.steps.map((s) => s.currency)).toEqual(["Armourer's Scrap", "Divine Orb"]);
    expect(p.steps[0].count).toBe(2);
    expect(p.steps[1].text).toContain("1 of 2 rolled in the lower half (+42 to maximum Life)");
    expect(craftPlan(belt("+42(40-80) to maximum Life"), base, [], data, "cheap").steps.map((s) => s.currency)).toEqual(["Armourer's Scrap"]);
  });
  it("best ends with a Vaal Orb; other budgets only note it", () => {
    expect(craftPlan(belt("+42(40-80) to maximum Life"), base, [], data, "best").steps.at(-1)).toMatchObject({ currency: "Vaal Orb", risk: "risky" });
    const safe = craftPlan(belt("+42(40-80) to maximum Life"), base, [], data, "safe");
    expect(safe.steps.map((s) => s.currency)).not.toContain("Vaal Orb");
    expect(safe.notes.join(" ")).toContain("Vaal Orb as the very last step");
  });
  it("no rolls known (plain Ctrl+C): a note instead of a Divine Orb", () => {
    const p = craftPlan(belt("+60 to maximum Life"), base, [], data, "best");
    expect(p.steps.map((s) => s.currency)).not.toContain("Divine Orb");
    expect(p.notes[0]).toContain("Ctrl+Alt+C");
  });
});

describe("alloys", () => {
  it("a guide mod only an alloy gives: Regal first, then the alloy (Spirit on boots)", () => {
    const bootsBase = { type: "Boots", subType: "Evasion", tags: (crafting.baseTags as Record<string, string[]>)["Laced Boots"] ?? ["boots", "dex_armour"] };
    const boots = parseItemText("Item Class: Boots\nRarity: Magic\nRunner's Laced Boots of the Fox\n--------\nItem Level: 70\n--------\n{ Prefix Modifier \"Runner's\" }\n10% increased Movement Speed\n{ Suffix Modifier \"of the Fox\" }\n+10 to Dexterity\n", { resolveBase: () => "Laced Boots" });
    const p = craftPlan(boots, bootsBase, [{ template: "# to Spirit", required: true }], data, "safe");
    const c = p.steps.map((s) => s.currency);
    expect(c[0]).toMatch(/Regal Orb$/);
    expect(c).toContain("Mystic Alloy");
    expect(p.steps.find((s) => s.currency === "Mystic Alloy")!.text).toContain("Only this alloy gives that mod");
  });
});

describe("jewels", () => {
  const emerald = { type: "Jewel", tags: (crafting.baseTags as Record<string, string[]>)["Emerald"] };
  const white = parseItemText("Item Class: Jewels\nRarity: Normal\nEmerald\n--------\nItem Level: 60\n", { resolveBase: (n) => n });
  const wants = [
    { template: "#% increased Damage with Bows", required: false },
    { template: "#% increased Projectile Damage", required: false },
    { template: "#% increased Attack Speed", required: false },
  ];
  it("2 + 2 room, the wanted jewel mods planned, no essence or quality step", () => {
    const p = craftPlan(white, emerald, wants, data, "safe");
    expect([p.maxPrefix, p.maxSuffix]).toEqual([2, 2]);
    expect(p.prefixes.filter((s) => s.state === "planned").map((s) => s.text)).toEqual(["9–12% increased Damage with Bows", "8–12% increased Projectile Damage"]);
    expect(p.suffixes.map((s) => s.state)).toEqual(["planned", "open"]);
    expect(p.steps.map((s) => s.currency)).toEqual(["Orb of Transmutation", "Orb of Augmentation", "Regal Orb", "Exalted Orb", "Exalted Orb", "Preserved Cranium"]);
    expect(p.notes.join(" ")).toContain("No essence works on jewels");
  });
});

describe("hybrid mods, every one in the data, on a base it rolls on", () => {
  const tags = crafting.baseTags as Record<string, string[]>;
  const mid = (t: string) => t.replace(/\((-?[\d.]+)-(-?[\d.]+)\)/g, (_, a, b) => String(Math.round((Number(a) + Number(b)) / 2)));
  const hybrids = (crafting.mods as unknown as [string, string, number, string, string[], string[]][]).filter((r) => r[4].length >= 2);
  const cases = hybrids.flatMap(([a, name, level, group, texts, rtags]) => {
    const baseName = Object.keys(tags).find((b) => rowFits(rtags, tags[b]));
    return baseName ? [{ a, name, level, group, lines: texts.map(mid), base: { tags: tags[baseName] }, baseName }] : [];
  });
  const groupOf = new Map(hybrids.map((r) => [`${r[1]}|${r[3]}`, r[3]]));
  const fails = (header: boolean) =>
    cases.filter((c) => {
      const head = header ? `{ ${c.a === "P" ? "Prefix" : "Suffix"} Modifier "${c.name}" }\n` : "";
      const item = parseItemText(`Rarity: Rare\nTest Name\n${c.baseName}\n--------\nItem Level: ${Math.max(c.level, 1)}\n--------\n${head}${c.lines.join("\n")}\n`, { resolveBase: () => c.baseName });
      const p = craftPlan(item, c.base, [], data, "safe");
      const slots = [...p.prefixes, ...p.suffixes].filter((s) => s.state === "have");
      return slots.length !== 1 || !c.lines.every((l) => slots[0].text.includes(l)) || !groupOf.has(`${slots[0].name}|${c.group}`);
    });
  it(`has hybrids to check (${cases.length})`, () => expect(cases.length).toBeGreaterThan(50));
  it("Ctrl+Alt+C: one slot with every line and the right mod family", () => expect(fails(true).map((c) => `${c.name}: ${c.lines.join(" / ")}`)).toEqual([]));
  it("plain Ctrl+C: a second line with the same stat stays its own mod", () => {
    const bow = parseItemText("Rarity: Rare\nBlood Mark\nDualstring Bow\n--------\nItem Level: 31\n--------\n20% increased Physical Damage\n+34 to Accuracy Rating\n69% increased Physical Damage\nAdds 7 to 12 Physical Damage\n", { resolveBase: () => "Dualstring Bow" });
    const p = craftPlan(bow, { tags: tags["Dualstring Bow"] }, [], data, "safe");
    expect(p.prefixes.filter((s) => s.state === "have").map((s) => `${s.name}: ${s.text}`)).toEqual([
      "Journeyman's: 20% increased Physical Damage, +34 to Accuracy Rating",
      expect.stringMatching(/: 69% increased Physical Damage$/),
      expect.stringMatching(/: Adds 7 to 12 Physical Damage$/),
    ]);
    // Bows roll the bow ladder only (PoB gives the two-hander ladder bow weight 0): 7–12 is T7 of 9, like the game says.
    expect(p.prefixes.find((s) => /Adds 7 to 12/.test(s.text))).toMatchObject({ tier: 7, tiers: 9 });
  });
  it("plain Ctrl+C: the same", () => expect(fails(false).map((c) => `${c.name}: ${c.lines.join(" / ")}`)).toEqual([]));
});
