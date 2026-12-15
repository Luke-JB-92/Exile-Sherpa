# Path of Exile 2 — crafting reference for 1.0 (Conquerors of Wraeclast)

Research date: 2026-12-15. Game version: 1.0.0 (released with patch notes posted 7 Dec 2026; previous live version was 0.5.5h).
Purpose: input for Exile Sherpa's crafting assistant (which currency to use next on a pasted item, and what it does).

Conventions in this file
- P = prefix, S = suffix. "mod" = explicit modifier. "Crafted mod" = guaranteed mod from an Essence, Alloy, Liquid Emotion or similar (shown in a different colour in game).
- "Min mod level N" = the currency can only roll modifier tiers whose modifier level is N or higher.
- Values like `20–30` are roll ranges (facts from game data).
- **(unconfirmed for 1.0)** = I could not find a 1.0-era source that states it; it comes from an older source or general knowledge. Do not encode these as hard rules without checking in game.
- Prices quoted are rough Currency Exchange values from the first days of the 1.0 league (ConquestCapped, 13 Dec 2026) and only show relative rarity. They move daily.

---

## 0. Rules the app can encode (summary)

Inputs the app needs from the Ctrl+C text: item class, rarity, item level, count of prefixes / suffixes (and max allowed), quality, sockets, flags (Corrupted, Mirrored, Sanctified, Unidentified, Fractured mods, Desecrated mod revealed/unrevealed, Crafted mod present), and the player's stage (campaign / early maps / endgame).

### 0.1 Hard blockers (check first)
| Condition | Result |
|---|---|
| Unidentified | Scroll of Wisdom first. Nothing else is useful until identified. |
| Corrupted | No normal crafting. Only: socket/replace augments (runes, soul cores, idols) in existing empty sockets; Atziri's Temple items (Architect's Orb, Orb of Sacrifice on rare with Vaal enchant, Vaal Cultivation Orb on uniques, Vaal Siphoner on corrupted rare ring/amulet). "Twice Corrupted" items: nothing. |
| Mirrored or Sanctified | No crafting (augments can still be socketed into empty sockets; some socket-bound augments are refused since 0.5.4). |
| Unique (not corrupted) | Divine Orb (reroll values), quality currency, Artificer's Orb, augments, Vaal Orb as last step. No add/remove-mod currency. |
| Flask / Charm / Relic | Can only be Normal or Magic (max 1P+1S). Transmute, Augment, Annul (magic). No Regal/Alchemy/Essence. |
| Item already has a Crafted mod | No Essence, Alloy or Liquid Emotion can be used (one crafted mod per item). Remove it first (Annul/Chaos, random) or skip. |
| Item already has a Desecrated mod (revealed or not) | No bone can be used. Unrevealed → go to the Well of Souls to reveal it. |
| Fractured mods | Cannot be removed, rerolled or value-changed. Do not count toward "removable" when picking Chaos/Annul odds. |

### 0.2 Mod limits
| Rarity / item | Max mods |
|---|---|
| Normal | 0 |
| Magic | 2 (1P + 1S) |
| Rare (equipment) | 6 (3P + 3S) |
| Rare jewel | 4 (2P + 2S); Vaal corruption can push one past the limit |
| Unique | fixed list |
| Implicit mods, enchantments, rune/core effects | do not use affix slots |
| Hybrid mod (two lines) | one slot |
| Crafted mod | max 1 per item |
| Desecrated mod | max 1 per item (exceptions: Omen of Putrefaction, a few uniques); does not count as crafted |

### 0.3 Next-step decision table (non-corrupted, identified, normal crafting allowed)
| Rarity | State | Recommended next step | Alternatives / notes |
|---|---|---|---|
| Normal | any | Orb of Transmutation (Greater if ilvl ≥ ~55, Perfect if ilvl ≥ ~75 and endgame) | Orb of Alchemy for a quick 4-mod rare in the campaign. Orb of Chance only on a base whose unique you want. Do not use Greater/Perfect on low-ilvl bases or regular jewels. |
| Magic | 1 mod, slot free | Orb of Augmentation (same tier logic as Transmute) | — |
| Magic | 2 good mods | Essence (Lesser/normal/Greater) if one exists for that item class and a stat you want → Rare with 3 mods | Regal Orb if you plan a Perfect Essence/Alloy later (keeps the crafted slot free). Omen of Sinistral/Dextral Coronation forces the Regal's side (availability unconfirmed). |
| Magic | bad mods | Orb of Alchemy (rerolls into 4 random mods, old mods are lost) or a new base | No Scouring/Alteration in PoE2: magic items can't be reset to normal or rerolled in place. |
| Rare | open slots | Exalted Orb (Greater ≥ mod level 35, Perfect ≥ 50 on high-ilvl bases) | Side control: Omen of Sinistral (P) / Dextral (S) Exaltation. Two open slots: Omen of Greater Exaltation (+2 mods). Ring/Amulet: Catalyst quality + Omen of Catalysing Exaltation. One open slot and no desecrated mod: a bone (choose 1 of 3 at Well of Souls). |
| Rare | full, one bad mod, no crafted mod | Perfect Essence / Corrupted Essence / Alloy on the side of the bad mod (they remove a random mod, then add their own) | Pair with Omen of Sinistral/Dextral Crystallisation to remove only P or only S. If the essence's mod is a P and the item has 3P, it must remove a P. |
| Rare | full, one bad mod (any) | Chaos Orb with Omen of Whittling (removes lowest-level mod) or Sinistral/Dextral Erasure | Orb of Annulment + Sinistral/Dextral Annulment omen, then Exalt. Bone on full item: removes a random mod, then desecrates. League: Forgemark the bad mod and reforge. |
| Rare | full, several bad mods (league) | Forgemark every bad mod (Iron/Hide/Gold/Bloodstone by item class), then reforge once at the Reforging Bench | Marked mods become random fractured mods. The item can't be marked again after that. |
| Rare | ≥ 4 fracturable mods, one key mod, endgame | Fracturing Orb (best when exactly 4 mods) | Desecrated mods are not fracturable. Fracturing Orb drops are Atlas-gated since 0.5. |
| Rare | wrong resistance type | Blazing / Chilling / Crackling / Void Flux | 1.0: transforms one random matching resistance mod only. |
| Rare | unrevealed desecrated mod | Reveal at the Well of Souls (Omen of Abyssal Echoes first for one reroll of the 3 options) | — |
| Any | mods done | Quality to 20% (class currency), Artificer's Orb to max sockets, augments, Divine Orb for values | Vaal Orb / Vaal Infusers only as the very last step. |
| Any | not worth crafting | Sell to vendor (magic → Transmutation Shard, rare → Regal Shard, 2 if 6+ mods, unique → Chance Shard) or salvage (quality → quality currency, sockets → Artificer's Shards) | — |

### 0.4 Stage gates (what a player can usually afford)
| Stage | Typical currencies |
|---|---|
| Campaign (Acts 1–6) | Transmute, Augment, Regal, Alchemy (rarer), Exalted (rare), Lesser/normal Essences, Whetstone/Scrap/Etcher, Artificer's Orb/Shards, Gnawed bones (max ilvl 64), league Forgemarks; Upgrading Forgemarks (ilvl ≤ 35). Chaos Orbs are rare: don't spend them on campaign gear. |
| Early maps (ilvl 65–75) | Greater Transmute/Augment, Greater Essences, Preserved bones, Exaltation omens, Catalysts, Greater Regal/Exalt, first Perfect Essences. |
| Endgame (ilvl 78–82+) | Perfect orbs, Perfect/Corrupted Essences, Alloys, Erasure/Whittling/Annulment omens, Fracturing Orb, Ancient bones, abyssal lord omens, Hinekora's Lock, Mirror. |

### 0.5 Item level breakpoints worth encoding
- Mod tier can roll only if mod level ≤ item level.
- ilvl 82: top tier on armour, boots, martial weapons (e.g. 35% movement speed, T1 resistances). ilvl 81: caster weapon breakpoint. ilvl 71: T2 resistances. ilvl 65: 30% movement speed; also roughly where exclusive desecrated options start for non-jewels.
- Boots movement speed tiers: 10% (ilvl 1), 15% (16), 20% (33), 25% (46), 30% (65), 35% (82).

### 0.6 Advanced item text (Ctrl+Alt+C) — tier numbering and headers
**Tier 1 = best roll** (highest values, highest mod level). Higher numbers are worse/lower tiers. The number of tiers differs per mod family, so "Tier 7" can be the worst tier of one mod and a mid tier of another.
- History: in early access 0.1 the in-game numbering was reversed (higher = better); players complained (Reddit Jan 2025, forum thread 3616718). Current guides for 1.0 (ConquestCapped mod-weights page "(1.0)", metabot.gg "1.0.0", Mobalytics) all say T1 = best. Real PoE2 copies agree: e.g. boots `"Cheetah's" (Tier: 2)` = 30% movement speed (35% is T1); `"of Haast" (Tier: 1)` = +41–45% Cold res (top range).
- Known bug: some amulet Spell Damage tiers were displayed reversed (T1 = 3–7%, the worst); GGG acknowledged in July 2026 (forum thread 3990467). Whether it is fixed in 1.0 is **unconfirmed** → the app should not trust the tier number alone; compare the roll range or mod level where possible.
- Uniques and some special mods have no tier part; lord/desecrated mods do show `(Tier: N)`.

Header lines seen in real PoE2 advanced copies (format: `{ <Kind> Modifier "<affix name>" (Tier: N) — <Tag>, <Tag> }`, then the mod line(s) with `current(min-max)` ranges; a hybrid mod has 2 lines under one header; tags part is missing when the mod has no tags):
| Kind | Header example | Seen in |
|---|---|---|
| Prefix | `{ Prefix Modifier "Flaring" (Tier: 1) — Damage, Physical, Attack }` | forum 3962132 (Jun 2026, 0.5) |
| Suffix | `{ Suffix Modifier "of Renown" (Tier: 1) — Attack, Speed }` | same |
| Fractured | `{ Fractured Suffix Modifier "of the Lightning" (Tier: 2) — Elemental, Lightning, Resistance }`; item also ends with a line `Fractured Item` | same; also forum 3912560 |
| Desecrated (revealed) | `{ Desecrated Suffix Modifier "of the Hunt" (Tier: 2) }`, `{ Desecrated Prefix Modifier "Virile" (Tier: 2) — Life }` | forum 3962132, 4006264 (Sep 2026) |
| Crafted (essence etc.) | `{ Crafted Suffix Modifier "of Fury" (Tier: 2) — Damage, Critical }` | forum 3962132 |
| Implicit | `{ Implicit Modifier — Attribute }` (no name, no tier); value line ends with ` (implicit)` in normal Ctrl+C | forum 3990467 |
| Rune / augment | no `{ }` header; plain lines ending in ` (rune)`, e.g. `+1 Suffix Modifier allowed (rune)`, in their own block after `Item Level:` | forum 3962132, 4006264 |
| Corrupted | line `Corrupted` at the end | forum 4006264 |
- Not found with a real example: unrevealed desecrated mod text, Forgemark/Bloodmark marked-mod text (1.0 league), Sanctified flag, enchant/corruption-enchant headers (probably lines ending ` (enchant)`) — all **unconfirmed for 1.0**. No 1.0-dated (Dec 2026) PoE2 copy was found; the examples above are from 0.5 (Jun–Sep 2026). Header format is not listed as changed in the 1.0 patch notes.
- The repo fixture `packages/core/test/fixtures/items/ring-advanced.txt` already uses the same prefix/suffix header form.

### 0.7 Essences: which rarity
- Lesser, normal and Greater Essences: **Magic items only** (Magic → Rare + guaranteed mod). They do not work on Normal items: Transmute first. (poe2db text, cached 2026-12-15, 1.0 data.)
- Perfect Essences (and corrupted/special essences): **Rare items only**: remove one random mod, then add the guaranteed mod. Omen of Sinistral/Dextral Crystallisation limits the removal to prefixes/suffixes.

Sources (0.6–0.7)
- https://www.pathofexile.com/forum/view-thread/3962132 (12 Jun 2026, PoE2 0.5), /4006264 (17 Sep 2026, PoE2 0.5), /3990467 (28–30 Jul 2026, PoE2, GGG reply), /3912560 (PoE2 EA, excerpt only), /3616718 (EA 0.1 feedback, excerpt only).
- https://conquestcapped.com/guides/path-of-exile-2/mod-weights/ (title says 1.0; excerpt only), https://metabot.gg/en/path-of-exile-2/mods (FAQ says 1.0.0; excerpt), https://mobalytics.gg/poe-2/guides/crafting-basics-part-1 (excerpt).
- https://poe2db.tw/us/Essence (cached 2026-12-15).

---

## 1. Base rules

### 1.1 Rarities
| Rarity | Affixes | How to reach it | Vendor disenchant |
|---|---|---|---|
| Normal (white) | none (base stats + implicit only) | drops, vendors | — |
| Magic (blue) | 1–2 (max 1P + 1S) | Transmutation (+Augmentation) | Transmutation Shard |
| Rare (yellow) | 3–6 (max 3P + 3S; jewels 2P + 2S); can drop below 3 via removal and stay Rare | Regal (magic→rare +1 mod), Alchemy (normal/magic→rare with 4 mods), Lesser/normal/Greater Essence on magic | Regal Shard (2 shards if the item has 6+ affixes) |
| Unique (orange) | fixed; some have random lines | drops, Orb of Chance | Chance Shard |

Other facts
- Rarity only goes up. There is no Orb of Scouring or Orb of Alteration in PoE2.
- Flasks, charms and non-unique relics are capped at Magic.
- Corrupted Vaal uniques are the only uniques whose mods can be replaced (Vaal Cultivation Orb).

### 1.2 Item level and mod tiers
- Item level (ilvl) of a drop = area level (chests, non-monster sources) or monster level. Rare monsters drop ilvl +1, unique monsters +2. Irradiated maps and some corrupted/cleansed map mods add +1 monster level.
- Each mod has tiers; every tier has a modifier level. A tier can only roll if its level ≤ ilvl. T1 = best.
- ilvl is not the level requirement to equip. Adding a high-level mod raises the item's level requirement.
- Greater/Perfect versions of the basic orbs set a minimum modifier level; they cut the low tiers. On a low-ilvl base there may be few or no mods left to roll. Regular jewels have no tiers, so Greater/Perfect currency is wasted on them.
- Mod weights decide which mod rolls. The game doesn't show weights; community values are estimates (poe2db, Craft of Exile).

### 1.3 Quality
| Item | Currency | Effect per 1% |
|---|---|---|
| Martial weapons | Blacksmith's Whetstone | 1% more local physical damage (base damage only) |
| Wands, staves, sceptres | Arcanist's Etcher | +1% quality to the weapon's granted (inherent) skill; weapon itself gains no stats |
| Armour (helmet, body, gloves, boots, shield, focus) | Armourer's Scrap | 1% more local armour / evasion / energy shield / Runic Ward |
| Rings, amulets | Catalysts (Breach) | 1% increased magnitude of mods with the catalyst's tag |
| Jewels | Refined Catalysts | same idea for jewel mods |
| Flasks | Glassblower's Bauble | 1% more life/mana recovery |
| Charms | none (drop only, corruption can change it) | 1% increased duration |
| Skill gems | Gemcutter's Prism | skill-specific; +5% per prism |

- Default maximum 20%. **1.0: hard cap raised to 50% (was 40%)**; global "quality of all skills" effects are outside that cap.
- Quivers, belts (and jewels via normal currency) take no quality.
- Amount added per use falls as item level rises (exact amounts **unconfirmed for 1.0**).
- Ways past 20%: Exceptional bases (normal items ilvl 78+, up to 30% quality or +1 socket; Atlas-gated since 0.5), Vaal Infusers (+up to 10% over max, chance to corrupt), corruption on flasks/charms/gems (±10%, up to 23%), Breach Ring (max 40%), Refined Breach Ring (45%), Essence of the Breach (+20% max on jewellery), Greatbow/Warbow implicit +20% max.

### 1.4 Corruption (Vaal Orb and similar)
- Corrupted items can't be changed by normal crafting. No penalty for wearing them.
- Non-unique equipment outcomes: no change / reroll up to 3 mods into new mods / add a Vaal (corruption) enchantment / add an augment socket on weapons and armour (ignores normal socket limit, can't exceed item size; jewellery gets no change).
- Unique equipment: no change / value multiplier 0.78×–1.22× on explicit mods / Vaal enchantment / extra socket.
- Gems: no change / ±1 level (kept on later levelling) / ±1 socket / ±10% quality (max 23%).
- Flasks, charms: ±10% quality (max 23%).
- Non-unique jewels: no change / reroll up to 3 mods / Vaal enchantment / add or remove one mod (ignores 2P+2S limit).
- Waystones: tier ±1 / prefix-or-suffix lock and reforge / add up to 4 mods (max 8).
- Essence monsters (Vaal on the crystal): free monster / extra essence / reroll essences same tier / upgrade one tier (Perfect → random Corrupted essence).
- Strongbox: its contents drop corrupted.
- Act 3 Jiquani's Sanctum has a one-time-per-character Corruption Altar (same as a Vaal Orb). (Act placement **unconfirmed for 1.0**, interludes were removed.)
- Omen of Corruption removes the "no change" outcome (wiki lists it as drop-disabled; **unconfirmed for 1.0**).

### 1.5 Sanctified and Mirrored
- Omen of Sanctification + Divine Orb on a Rare: multiplies explicit mod values by 0.78×–1.22× and locks the item (Sanctified). 1.0 fixed a bug where the range was 80%–120%.
- Mirror of Kalandra: makes an unmodifiable mirrored copy. ConquestCapped says non-unique items only (**unconfirmed for 1.0**).

### 1.6 Sockets
- Augment sockets on weapons and armour hold Runes, Soul Cores, Idols, Abyssal Eyes etc. (see section 7).
- Artificer's Orb adds one augment socket up to the item's limit: 2 on two-handed weapons and body armour, 1 on one-handed weapons and other armour. Some jewellery bases have a socket.
- Exceptional bases can have +1 socket; corruption can add another (stacks with Exceptional).
- Skill gem support sockets: Lesser/Greater/Perfect Jeweller's Orb set a gem to 3/4/5 sockets.

### 1.7 Identification and implicits
- Scroll of Wisdom identifies an item. Magic items drop unidentified (some sources such as certain strongbox or remnant mods drop them identified). Rares and uniques also drop unidentified (**unconfirmed for 1.0**).
- Implicits come with the base, don't use affix slots, and are rerolled in value by Divine Orb (Omen of the Blessed: implicits only).
- Many 1.0 implicits changed on weapon bases; the patch says existing items keep the old implicit.

### 1.8 Benches (1.0 names)
| Bench | Where | Does |
|---|---|---|
| Salvage Bench | end of Act 1 | Breaks gear with quality into quality currency, gear with sockets into Artificer's Shards (10 shards = 1 Artificer's Orb). Not flasks, jewellery, gems. Socketed augments are lost. |
| Forgemaster's Bench (renamed in 1.0 from "Reforging Bench") | Act 3 | 3 items of the same base (and rarity) → 1 new unidentified item (lowest ilvl of the three). Also upgrades Waystones (+1 tier), Liquid Emotions (+1 tier), and swaps Essences / Catalysts / runes / soul cores at random. |
| Reforging Bench (league, Varric) | unlocked by Act 1 quest "Forged in Blood" (Conquerors of Wraeclast) | Turns Forgemarks/Bloodmarks into fractured mods (section 6.7). |
| Well of Souls | Act 2 (**act placement unconfirmed for 1.0**) | Reveals a desecrated mod: pick 1 of 3. |
| Atziri's Temple rooms | endgame (Vaal temple) | Corruption Instiller (= Architect's Orb), Morphology Mechanism (= Vaal Cultivation Orb), Gem Corrupter (= Crystallised Corruption); benches can be itemised. |
| Verisium Anvil | via Farrow (Expedition) | Runeforges some bases: armour gains Runic Ward, low-level unique weapons get better base stats, Kalguuran uniques get extra effects. |
| The Hooded One (gems) | — | 1.0: reshapes skill/support gems into an uncut gem of the same type and level for gold. |

Sources (section 0–1)
- Official 1.0.0 patch notes, pathofexile2.com/news/683 (forum thread 4023062), posted 7 Dec 2026, version 1.0.0. Used for: quality cap 50%, Fracturing Orb 4 fracturable mods, desecrated not fracturable, flux change, bench rename, sanctification fix, caster mod changes, Hooded One reshaping.
- https://www.poe2wiki.net/wiki/Item (Rarity, Quality, Item level, Corrupted, Exceptional sections), retrieved 2026-12-15; page says it is still being updated for full release; history up to 0.5.0.
- https://www.poe2wiki.net/wiki/Quality, retrieved 2026-12-15; already shows the 50% hard limit (1.0).
- https://www.poe2wiki.net/wiki/Corrupted (oldid 138029), retrieved 2026-12-15; version history up to 0.5.4.
- https://www.poe2wiki.net/wiki/Crafting (oldid 136667), retrieved 2026-12-15; mixed versions (flux text is pre-1.0).
- https://conquestcapped.com/guides/path-of-exile-2/crafting/ , updated 13 Dec 2026, states 1.0. Used for: no Scouring/Alteration, benches, ilvl breakpoints, movement speed tiers, prices.
- https://maxroll.gg/poe2/resources/how-to-craft-in-path-of-exile-2 , updated 11 Dec 2026 for 1.0 (some parts still from 0.5.2). Used for: crafted-mod limit, mod basics, ilvl examples.

---

## 2. Crafting currency orbs

Rarity notes: "common / uncommon / rare / very rare" are my reading of drop experience plus the early-league prices (1 Exalted = reference).

### 2.1 Rarity changers and mod adders
| Currency | Works on | Does | Tier variants | Availability | 1.0 notes |
|---|---|---|---|---|---|
| Orb of Transmutation | Normal item | → Magic with 1 mod | Greater (min mod level 44), Perfect (min 70) | very common; Greater common from early maps; Perfect ~7 Ex | — |
| Orb of Augmentation | Magic with a free slot | adds 1 mod | Greater (44), Perfect (70) | very common; Greater ~0.3 Ex; Perfect ~10 Ex | — |
| Regal Orb | Magic | → Rare, keeps mods, adds 1 | Greater (35), Perfect (50) | common (~0.25 Ex); Greater ~1.5 Ex; Perfect ~10 Ex | — |
| Orb of Alchemy | Normal or Magic (not flasks/charms/relics) | → Rare with 4 random mods; existing mods are lost | none | uncommon (~1 Ex) | — |
| Exalted Orb | Rare with a free slot | adds 1 random mod | Greater (35), Perfect (50) | the main trade currency (1 Ex); rare in the campaign; Greater ~12 Ex; Perfect ~58 Ex | — |
| Chaos Orb | Rare | removes 1 random mod, then adds 1 random mod | Greater (35), Perfect (50) (min level applies to the added mod) | uncommon (~5 Ex); rare in campaign; Greater ~13 Ex; Perfect ~53 Ex | — |
| Orb of Annulment | Magic or Rare | removes 1 random mod (rarity unchanged) | none | rare (~12 Ex) | — |
| Divine Orb | any modifiable item incl. uniques | rerolls numeric values of explicit and implicit mods within their tiers | none | very rare (~109 Ex) | Used in 1.0 to update many reworked uniques to new values. |
| Vaal Orb | most items | corrupts with a random outcome (section 1.4) | none | uncommon (~0.5 Ex) | — |
| Orb of Chance | Normal item | becomes a random unique of that base, or the item is destroyed | none | rare | Omen of Chance (no destroy), Omen of the Ancients (random unique of same item class). |
| Fracturing Orb | Rare with ≥ 4 fracturable mods | fractures (locks) 1 random mod | none | very rare (~200 Ex), Atlas-gated | **1.0: needs 4 fracturable mods (was 4 mods); desecrated mods can't be fractured.** |
| Mirror of Kalandra | non-mirrored item | creates a mirrored copy (can't be modified) | none | extremely rare | — |
| Hinekora's Lock | any craftable item | shows the result of the next currency before you commit; any change to the item removes the preview | none | extremely rare (~95 Divine) | — |
| Artificer's Orb | Martial weapon, wand, staff, armour | adds 1 augment socket (limits in 1.6) | Artificer's Shard (10 → 1 orb) | common (salvaging socketed gear) | — |
| Scroll of Wisdom | unidentified item | identifies | none | very common | — |

### 2.2 Shards
| Shard | Combines into | Main source |
|---|---|---|
| Transmutation Shard | Orb of Transmutation | selling magic items |
| Regal Shard | Regal Orb | selling rare items (2 shards from 6+ mod rares) |
| Chance Shard | Orb of Chance | selling uniques |
| Artificer's Shard | Artificer's Orb (10 shards per orb) | salvaging socketed gear |
- Stack size is 10 for all four on poe2db; that a full stack of 10 always makes 1 orb is confirmed only for Artificer's Shards (others **unconfirmed for 1.0**).
- Albino Rhoa Feather also exists as stackable currency (use **unconfirmed for 1.0**).

### 2.3 Gem currencies
| Currency | Does |
|---|---|
| Lesser Jeweller's Orb | skill gem (or item-granted skill) with 2 sockets → 3 |
| Greater Jeweller's Orb | → 4 sockets (gem with ≤ 3) |
| Perfect Jeweller's Orb | → 5 sockets (max) |
| Gemcutter's Prism | +5% quality on a skill gem (support gems can't take quality) |
| Uncut Skill/Support/Spirit Gems | create a gem of the stated level; also raise a corrupted gem's base level |
| Perfect Flux | sets granted skills on an item to level 20 |
| Thaumaturgic Flux (Level 5–20) | upgrades a Kalguuran skill gem to that level |
| Crystallised Corruption | corrupted skill gem: 50% adds a 2nd corruption outcome (Twice Corrupted), else destroys it |

### 2.4 Resistance fluxes (since 0.5)
| Flux | Transforms |
|---|---|
| Blazing Flux | a random Cold or Lightning resistance mod → Fire resistance |
| Chilling Flux | a random Fire or Lightning resistance mod → Cold |
| Crackling Flux | a random Fire or Cold resistance mod → Lightning |
| Void Flux | a random Fire, Cold or Lightning resistance mod → Chaos (equivalent tier) |
- **1.0: each flux now changes one random matching mod and can no longer create two mods of the same type** (before, all matching mods were converted). Older guides (maxroll text, wiki) still describe the old behaviour.
- Works on hybrid desecrated resistance mods too (keeps the chaos part, swaps the element) — maxroll, pre-1.0 wording (**unconfirmed for 1.0**).

### 2.5 Vaal / Atziri's Temple currencies (since 0.4)
| Currency | Works on | Does |
|---|---|---|
| Architect's Orb | Corrupted equipment or jewel | 50%: adds a 2nd corruption enchantment (Twice Corrupted); else item destroyed |
| Vaal Cultivation Orb | Corrupted Vaal unique: replaces up to 2 mods with cultivated mods; other uniques: becomes a corrupted unique of the same class | can destroy the item (wiki) |
| Yaomac's / Kopec's / Kamasa's / Yugul's Orb of Sacrifice | Rare weapon or quiver / armour / amulet-ring-belt / jewel with a corruption enchantment | upgrades the corruption enchantment and removes a random explicit mod |
| Vaal Armourer's / Blacksmith's / Arcanist's / Catalysing Infuser | armour / martial weapon / wand-staff-sceptre / ring-amulet (catalysing needs ≥ 1% quality) | adds quality up to +10% over max, with a chance to corrupt (no random outcome) |
| Core Destabiliser | Soul Core | changes it at random (can make an Ancient soul core), may destroy it |
| Ancient Infuser | Tablet | corrupts: extra mod / +up to 10 uses / transform / destroy |
| Vaal Siphoner | Corrupted rare ring or amulet | after enough kills while worn: one random mod drops one tier, other mods reroll between current value and 110% of max |
| Orb of Extraction | equipment with augments | destroys the item, returns non-socket-bound augments |

### 2.6 New in 1.0 (league) — Forgemark materials
See section 6.7 (Conquerors of Wraeclast). 22 materials: Crimson/Sanguine/Sovereign Iron, Crimson Copper, Scarlet/Incurable/Undying Hide, Crimson Leather, Vermilion/Auric/Eternal Gold, Crimson Silver, Raw Bloodstone, 4 Bloodvials (Komaki, Eldra, Rithva, Sevira), plus Bloodstone of Sevira and Mark of Silas (league items, crafting use **unconfirmed**).

### 2.7 Removed / not in 1.0
- Recombinator and Omen of Recombination: not in the game (ConquestCapped 1.0 FAQ; poe2db lists the omen with no text).
- Orb of Scouring, Orb of Alteration, Orb of Regret, Blessed Orb, Jeweller's/Fusing for item links: not in PoE2.
- Vision Runes can no longer be obtained (1.0).

Sources (section 2)
- https://poe2db.tw/us/Stackable_Currency , cached 2026-12-15, game data matches 1.0 (Fracturing Orb wording, Essence of the Breach fractured). No version printed on page.
- Official 1.0.0 patch notes (see section 1).
- https://www.poe2wiki.net/wiki/Crafting and /wiki/Corrupted (see section 1).
- https://conquestcapped.com/guides/path-of-exile-2/crafting/ (13 Dec 2026, 1.0) — prices, min mod levels, shard rule, Recombinator removed.
- https://maxroll.gg/poe2/resources/how-to-craft-in-path-of-exile-2 (11 Dec 2026, 1.0) — Greater/Perfect behaviour.

---

## 3. Quality currency and Catalysts

### 3.1 Quality currencies
| Currency | Item types | Max via this currency |
|---|---|---|
| Blacksmith's Whetstone | martial weapons (incl. talismans, spears, crossbows, bows, quarterstaves, maces...) | 20% |
| Arcanist's Etcher | wands, staves, sceptres | 20% |
| Armourer's Scrap | armour pieces incl. shields and foci | 20% |
| Glassblower's Bauble | flasks | 20% |
| Gemcutter's Prism | skill gems (+5% each) | 20% |
| Catalysts | rings, amulets (Refined: jewels) | 20% (Catalysts set a quality type) |
| Vaal Infusers | as listed in 2.5 | max +10% |
- Salvaging items with quality returns the matching quality currency (not flasks, jewellery, gems).
- How much one use adds depends on item level (higher ilvl = less); amounts **unconfirmed for 1.0**.

### 3.2 Catalysts (Breach)
Each adds quality of one type; a different catalyst replaces the old quality type. Jewellery versions work on rings and amulets; "Refined" versions on jewels.

| Catalyst | Refined (jewel) | Boosts mods tagged |
|---|---|---|
| Flesh | Refined Flesh | Life |
| Neural | Refined Neural | Mana |
| Carapace | Refined Carapace | Armour, Evasion, Energy Shield |
| Uul-Netol's | Refined Uul-Netol's | Physical |
| Xoph's | Refined Xoph's | Fire |
| Tul's | Refined Tul's | Cold |
| Esh's | Refined Esh's | Lightning |
| Chayula's | Refined Chayula's | Chaos |
| Reaver | Refined Reaver | Attack |
| Sibilant | Refined Sibilant | Caster |
| Skittering | Refined Skittering | Speed |
| Adaptive | Refined Adaptive | Attribute |
| Necrotic | Refined Necrotic | Minion |

- Crafting use: Omen of Catalysing Exaltation makes the next Exalted Orb consume all catalyst quality to raise the chance of a mod with that tag. Combine with Sinistral/Dextral Exaltation to also pick the side (e.g. Flesh quality + Sinistral on a ring → +max Life is the only life prefix). With Greater Exaltation the quality only affects the first of the two mods.
- Some body armours ("Grasping Mail" family, Runeforged/Runemastered variants) can roll ring mods and accept catalysts.
- Genesis Tree (Breach) can "birth" catalysts; passives can force catalyst-only or jewel-catalyst results.
- Forgemaster's Bench can swap catalysts at random.

Sources (section 3)
- https://poe2db.tw/us/Catalysts , cached 2026-12-15 (1.0 data).
- https://www.poe2wiki.net/wiki/Quality , retrieved 2026-12-15 (shows 1.0 hard cap).
- https://maxroll.gg/poe2/resources/how-to-craft-in-path-of-exile-2 (11 Dec 2026, 1.0) — Catalysing Exaltation behaviour.
- https://conquestcapped.com/guides/path-of-exile-2/crafting/ (13 Dec 2026, 1.0).

---

## 4. Essences

### 4.1 How they work
| Tier | Used on | Effect |
|---|---|---|
| Lesser, normal, Greater | Magic item | upgrades to Rare and adds its guaranteed (crafted) mod — a Regal with a fixed result |
| Perfect | Rare item | removes a random mod, then adds its guaranteed (crafted) mod |
| Corrupted / special (Hysteria, Delirium, Horror, Insanity, Abyss, Breach) | Rare item | same as Perfect |
- Only one crafted mod per item: a Greater Essence blocks a later Perfect Essence. Plan: Regal first if a Perfect Essence is the goal.
- Essence mods are fixed to prefix or suffix and obey 3P/3S. On a full item the side is forced (e.g. a suffix essence on an item with 3P/3S must remove a suffix).
- Omen of Sinistral / Dextral Crystallisation: the next Perfect/Corrupted Essence or Alloy removes only a prefix / only a suffix.
- Essence values are mid-tier: safe, but below the best natural tiers.
- Sources of essences: Essence monsters (break the crystal; a Vaal Orb on the crystal can add/upgrade/reroll essences), Atlas passives (Crystalline Patterns/Overgrowth, Essence Dowsing, Desert Adept, Corrupted Lattices etc.), Forgemaster's Bench swaps. Perfect essences are endgame (Atlas nodes raise their chance). 1.0: Doryani's Archaic Corruption node adds a 13% chance to corrupt essences twice.
- Corrupted essences come from corrupting Perfect essences on Essence monsters.

### 4.2 Base essence list (19 types × 4 tiers = 76)
Format: Lesser / normal / Greater (magic → rare). Perfect (rare: remove random, add).

| Essence | Item classes (L / N / G) | Lesser | Normal | Greater | Perfect |
|---|---|---|---|---|---|
| the Body (max Life) | L: Armour or Belt; Jewellery. N: Belt, Body, Helmet, Shield; Amulet, Boots, Gloves, Ring. G: Belt, Body, Helmet, Shield; Amulet, Boots, Gloves (no Ring) | +30–39; jewellery +20–29 | +100–119; +80–99 | +120–139; +100–119 | Body Armour: 8–10% increased max Life |
| the Mind (max Mana) | L: Belt, Boots, Gloves, Helmet, Jewellery. N/G: Belt, Boots, Gloves, Helmet; Jewellery | +25–34 | +65–79; jewellery +80–89 | +80–89; jewellery +90–104 | Ring: 4–6% increased max Mana |
| Enhancement (% AR/EV/ES) | Armour | 27–42% | 56–67% | 68–79% | Amulet: 20–30% increased global Armour, Evasion and ES |
| Abrasion (added Phys) | 1H melee or Bow / 2H melee, Trap or Crossbow | 4–6 to 7–11 / 5–8 to 9–14 | 10–15 to 18–26 / 13–20 to 23–34 | 16–24 to 28–42 / 21–32 to 36–54 | 15–20% (1H/bow) or 25–33% (2H) of damage as extra Physical |
| Flames (added Fire) | same | 4–6 to 7–10 / 5–9 to 9–15 | 20–24 to 32–37 / 27–34 to 41–52 | 35–44 to 56–71 / 51–64 to 77–98 | 15–20% / 25–33% as extra Fire |
| Ice (added Cold) | same | 3–5 to 6–9 / 5–8 to 8–13 | 17–20 to 26–32 / 23–28 to 35–43 | 31–38 to 47–59 / 42–53 to 64–81 | 15–20% / 25–33% as extra Cold |
| Electricity (added Lightning) | same | 1 to 13–19 / 1–2 to 17–25 | 1–3 to 55–60 / 1–4 to 73–81 | 1–6 to 85–107 / 1–8 to 117–149 | 15–20% / 25–33% as extra Lightning |
| Ruin (Chaos res) | Armour, Belt, Jewellery | +4–7% | +8–11% | +16–19% | Body Armour: 10–15% of Physical hit damage taken as Chaos |
| Battle (Accuracy) | L/N: Martial Weapon. G: Martial Weapon, Gloves, Quiver | +61–84 | +124–167 | +237–346 | 1H melee or Bow: +2 to Level of all Attack Skills; 2H/Trap/Crossbow: +3 |
| Sorcery (more Spell Damage) | Wand / Focus / Staff | 24–26% / 13–15% / 38–43% | 32–36% / 16–17% / 51–57% | 42–46% / 18–19% / 67–76% | Wand: +2 to Level of all Spell Skills; Staff: +3 |
| Haste (Attack Speed) | Melee weapon / Ranged weapon | 11–13% / 8–10% | 17–19% / 11–13% | 23–25% / 14–16% | Martial Weapon: 20–25% chance for Onslaught on killing hits with it |
| the Infinite (Str, Dex or Int) | Equipment | +9–12 | +17–20 | +25–27 | Amulet: 7–10% increased Str, Dex or Int |
| Seeking (crit) | Martial weapon (crit chance) / Focus or Wand (spell crit) / Staff (spell crit) | 17–26% / 34–39% / 50–59% | 27–36% / 40–46% / 60–69% | 37–46% / 47–53% / 70–79% | Body Armour: hits against you have 40–50% reduced Critical Damage Bonus |
| Insulation (Fire res) | Armour, Belt, Jewellery | +11–15% | +21–25% | +31–35% | Belt: 26–30% of Fire damage taken recouped as Life |
| Thawing (Cold res) | Armour, Belt, Jewellery | +11–15% | +21–25% | +31–35% | Helmet: 26–30% of Cold damage taken recouped as Life |
| Grounding (Lightning res) | Armour, Belt, Jewellery | +11–15% | +21–25% | +31–35% | Gloves: 26–30% of Lightning damage taken recouped as Life |
| Alacrity (Cast Speed) | Focus or Wand / Staff | 13–15% / 19–23% | 16–18% / 24–28% | 22–24% / 34–37% | Focus or Wand: 18–20% / Staff: 28–32% increased Mana Cost Efficiency |
| Opulence (Item Rarity) | Boots, Gloves, Helmet, Jewellery | 6–10% | 11–14% | 15–18% | Gloves: 10–15% increased Gold dropped |
| Command (Allies' damage) | Sceptre | 35–44% | 55–64% | 75–89% | Sceptre: Aura skills 15–20% increased magnitudes |

Notes
- "Armour" in essence text = the armour item group (helmet, body, gloves, boots, shield, focus). "Jewellery" = amulet and ring (belts are listed separately).
- No essence adds movement speed except corrupted Essence of Hysteria (boots, 30%).
- Rings can get every resistance, mana, attributes and rarity from essences, and life from the normal (not Greater) Essence of the Body.
- **1.0 interaction:** caster +level mods are now prefixes, so Perfect Essence of Sorcery is a prefix; use Omen of Sinistral Crystallisation to remove a prefix (ConquestCapped wand example). Prefix/suffix side of every Perfect essence is **unconfirmed** except where a guide states it.

### 4.3 Corrupted and special essences (6) — Rare only, remove a random mod then add
| Essence | Guaranteed mod by item class |
|---|---|
| Essence of Hysteria | Helmet: +1 to Level of all Minion Skills · Body Armour: 64–97 to 98–145 Physical Thorns damage · Gloves: 25–29% increased Critical Damage Bonus · Boots: 30% increased Movement Speed · Ring: 50–59% increased Mana Regeneration Rate · Amulet: 19–21% of damage taken Recouped as Life · Belt: +254–304 Stun Threshold · Shield: 20–24% increased Block chance · Quiver: 36–40% increased damage with Bow Skills · Focus: 20–23% increased ES Recharge Rate |
| Essence of Delirium | Body Armour: allocates a random Notable passive |
| Essence of Horror | Gloves or Boots: 60% increased effect of socketed Augments |
| Essence of Insanity | Belt: on Corruption the item gains two enchantments |
| Essence of the Abyss | Equipment: "Mark of the Abyssal Lord" (exact effect on later desecration **unconfirmed**) |
| Essence of the Breach | Jewellery: +20% to maximum Quality — **1.0: added as a Fractured crafted mod** (cannot be removed; takes a slot) |

### 4.4 Alloys (13, since 0.5) — Rare only, remove a random mod then add; count as crafted; work with Crystallisation omens
| Alloy | Outcomes by item class |
|---|---|
| Runic | Ring: +37–49 max Runic Ward · Amulet: 6–10% increased max Runic Ward · Belt: 15–20% increased Runic Ward Regeneration |
| Adaptive | Staff: 42–52% / Wand: 21–26% of damage as extra Fire while missing Runic Ward · Sceptre: 30–50% surpassing chance for Puppet Master stack on Command skill · Gloves: 10–15% attack speed while missing Runic Ward |
| Protective | Belt: recover 32–45 Runic Ward on charm use · Weapons: +51–74 max Runic Ward · Shield: recover 10–15 Runic Ward on block |
| Expansive | Gloves: remnant pickup range +35–50% · Body: 35–50% Presence AoE · Helmet: 18–29% Mana Cost Efficiency · Boots: temporary minion skills +1–2 limit |
| Swift | Gloves: 9–12% cast speed · Ring: 7–9% attack speed · Shield or Focus: 30–49% totem placement speed. **1.0: Belt flask-charge outcome removed.** |
| Cyclonic | Body: 15–30% reduced slowing potency of debuffs · Boots: 15–19% skill effect duration · Gloves: 20–25% damaging ailment duration · Helmet: 35–42% Archon buff duration |
| Prismatic | Gloves: penetrate 9–15% elemental res · Martial weapon: 20–30% ailment magnitude · Focus/Staff/Wand: 40–50% exposure effect · Sceptre: minions 40–49% damaging ailment magnitude |
| Mystic | Helmet: spell AoE 10–15% · Gloves: attack AoE 10–15% · Boots: +10–15 Spirit · Quiver: projectile attacks 25–35% chance to chain · Caster weapon: +1 max Elemental Infusions |
| Sovereign | Weapons: 20–30% increased effect of socketed augments · Armour: 24–30% increased Runic Ward · Jewellery or Belt: 20–30% increased explicit resistance mod magnitudes |
| Celestial | Staff or Wand: +142–188 max Mana and +1 to Level of all Spell Skills · Martial weapon: +327–427 accuracy and **5–8% increased Critical Hit Chance (1.0; was attack speed)** |
| Transcendent | Staff: 39–47% cast speed + 11–16% elemental as extra Cold · Focus or Wand: 26–31% cast speed + 7–11% · Martial weapon: 15–20% increased Physical Damage + 7–10 all attributes |
| The Runebinder's | Staff: Nature's Archon on plant overgrow 25–50% · Wand: +1 limit for Elemental skills · Sceptre: +3–4 max Puppet Master stacks · Crossbow: +2 Ballista totem limit · Bow: 40–50% Mark effect |
| The Runefather's | Mace: 60–75% chance to retain 40% Glory · Quarterstaff: Tempest Bells survive +4–5 hits · Spear: +8–10 weapon range · Talisman: Lightning hit damage also adds to Flammability/Ignite |
- Source of Alloys: Expedition / Kalguuran content (Verisium) — **unconfirmed for 1.0**.

Sources (section 4)
- https://poe2db.tw/us/Essence and https://poe2db.tw/us/Stackable_Currency , cached 2026-12-15 (1.0 data; page groups 82 essences + 13 alloys as "Essence /95").
- Official 1.0.0 patch notes — Essence of the Breach fractured, Celestial/Swift Alloy changes, Archaic Corruption node.
- https://maxroll.gg/poe2/resources/how-to-craft-in-path-of-exile-2 (11 Dec 2026, 1.0) — Greater-essence strategy, ring essence coverage.
- https://conquestcapped.com/guides/path-of-exile-2/crafting/ (13 Dec 2026, 1.0) — essence tier behaviour, wand example.
- https://www.poe2wiki.net/wiki/Corrupted — essence corruption outcomes (history to 0.5.4).

---

## 5. Omens

Omens sit in the inventory; right-click to activate (red frame); consumed by the next matching action. Several can be active together (e.g. Dextral + Greater Exaltation → two suffixes; both get the Perfect Exalt's min level).

### 5.1 Crafting omens (31)
| Omen | Changes | Effect | Notes / availability |
|---|---|---|---|
| Omen of Sinistral Exaltation | Exalted Orb (any tier) | adds only prefixes | ~5 Ex. Needs an open prefix. |
| Omen of Dextral Exaltation | Exalted Orb | adds only suffixes | ~12 Ex |
| Omen of Greater Exaltation | Exalted Orb | adds two random mods | ~10 Ex. Needs two open slots. |
| Omen of Homogenising Exaltation | Exalted Orb | adds a mod of the same type (tag) as one already on the item | not on the exchange early 1.0 |
| Omen of Catalysing Exaltation | Exalted Orb | consumes all catalyst quality to raise the chance of that mod type | ~13 Ex; quality only affects first mod with Greater Exaltation |
| Omen of Sinistral Coronation | Regal Orb | adds only a prefix | wiki: drop-disabled; ConquestCapped: not on exchange (**availability unconfirmed for 1.0**) |
| Omen of Dextral Coronation | Regal Orb | adds only a suffix | as above |
| Omen of Homogenising Coronation | Regal Orb | adds a mod of the same type as an existing one | availability **unconfirmed** |
| Omen of Sinistral Alchemy | Orb of Alchemy | result has the maximum number of prefixes | wiki: drop-disabled (**unconfirmed for 1.0**) |
| Omen of Dextral Alchemy | Orb of Alchemy | maximum number of suffixes | as above |
| Omen of Whittling | Chaos Orb | removes the lowest-level mod (by modifier level, not value) | ~260 Ex; game highlights the mod(s) that can be removed; ties → random among them |
| Omen of Sinistral Erasure | Chaos Orb | removes only a prefix (so a prefix is added back) | ~220 Ex |
| Omen of Dextral Erasure | Chaos Orb | removes only a suffix | ~220 Ex |
| Omen of Sinistral Annulment | Orb of Annulment | removes only a prefix | ~170–180 Ex |
| Omen of Dextral Annulment | Orb of Annulment | removes only a suffix | ~170–180 Ex |
| Omen of Greater Annulment | Orb of Annulment | removes two mods | wiki: drop-disabled (**unconfirmed for 1.0**) |
| Omen of Light | Orb of Annulment | removes only the Desecrated mod | rare |
| Omen of Sinistral Crystallisation | Alloy, Perfect or Corrupted Essence | removes only a prefix | ~28 Ex. 1.0 text now names Alloys (descriptive change). |
| Omen of Dextral Crystallisation | same | removes only a suffix | ~80 Ex |
| Omen of the Blessed | Divine Orb | rerolls only implicit mods | — |
| Omen of Sanctification | Divine Orb on a Rare | Sanctifies it (0.78–1.22× explicit values, item locked) | — |
| Omen of Corruption | Vaal Orb | always changes something (removes "no change") | wiki: drop-disabled (**unconfirmed for 1.0**) |
| Omen of Chance | Orb of Chance | item isn't destroyed on failure | — |
| Omen of the Ancients | Orb of Chance | upgrades to a random unique of the same item class | — |
| Omen of Abyssal Echoes | revealing a desecrated mod | lets you reroll the 3 options once (6 options total) | Abyss; 1.0: abyssal omens rarer, scale with quantity |
| Omen of Sinistral Necromancy | Desecration (bone) | adds only a prefix | Abyss |
| Omen of Dextral Necromancy | Desecration | adds only a suffix | Abyss |
| Omen of the Sovereign | weapon or jewellery desecration | guarantees an Ulaman mod among the options | Abyss; not for jewels |
| Omen of the Liege | weapon or jewellery desecration | guarantees an Amanamu mod | Abyss; **1.0: Amanamu's void omens now only have a chance to drop (was guaranteed)** |
| Omen of the Blackblooded | weapon or jewellery desecration | guarantees a Kurgal mod | Abyss |
| Omen of Putrefaction | Desecration | replaces all mods with up to 6 unrevealed desecrated mods and corrupts the item | Abyss; high-risk gamble |

### 5.2 Removed in 1.0
- Omen of Chaotic Rarity, Chaotic Quantity, Chaotic Monsters, Chaotic Effectiveness (Chaos Orb on Waystones without a reward type) — **no longer obtainable in 1.0**. Maxroll's 1.0 guide still lists them (stale).
- Omen of Recombination — listed on poe2db without text; Recombinator not in 1.0.

### 5.3 Non-crafting omens (for completeness, 14)
Omen of Refreshment, Resurgence, Amelioration (combat/death), Answered Prayers (shrines), Secret Compartments (strongbox), the Hunt (Azmeri spirits), Reinforcements (rogue exiles), Gambling (gold gamble), Bartering (vendor sale value); Expedition "Sagas" that act like omens on Logbooks: Aldur's, Medved's, Vorana's, Uhtred's, Olroth's.

### 5.4 Sources of omens
- Ritual (tribute favours; Queen's Ritual via Mysterious Rites), Abyss (Abyssal Depths chests drop abyssal omens), Currency Exchange.

Sources (section 5)
- https://poe2db.tw/us/Omen , cached 2026-12-15 (1.0 data, 50 omen items).
- Official 1.0.0 patch notes — Chaotic omens removed, Amanamu void omens, Crystallisation text.
- https://www.poe2wiki.net/wiki/Crafting (oldid 136667) — "drop-disabled" markers (version not stated).
- https://maxroll.gg/poe2/resources/how-to-craft-in-path-of-exile-2 (11 Dec 2026, 1.0) — Whittling highlight, Greater+Catalysing interaction.
- https://conquestcapped.com/guides/path-of-exile-2/crafting/ (13 Dec 2026, 1.0) — prices.
- https://mobalytics.gg/poe-2/guides/omen-crafting (updated 9 Dec 2026; search excerpt only) — omen stacking example.

---

## 6. League and endgame crafting systems

### 6.1 Desecration / Abyss (since 0.3)
How it works
- Use a bone on a Rare. If a slot is free, an unrevealed desecrated mod is added; if the item is full, a random mod is removed first.
- The unrevealed mod already takes a prefix or suffix slot. Reveal it at the Well of Souls: choose 1 of 3 options of that side.
- At least one option is an exclusive desecrated mod (Amanamu / Kurgal / Ulaman lords on gear; "Lightless" / "of the Abyss" on jewels) if the item is high enough ilvl (about 65+ for non-jewels) and exclusives exist for that side. Body armour, helmets, gloves, boots have no exclusive prefixes; sceptres have none at all.
- One desecrated mod per item; it is not a crafted mod (an item can have 1 crafted + 1 desecrated).
- **1.0: desecrated mods cannot be fractured** (and don't count for the Fracturing Orb's 4-mod rule).
- Removal: random via Chaos/Annul; guaranteed with Omen of Light + Annulment.

| Bone | Works on | Limit |
|---|---|---|
| Gnawed Jawbone / Rib / Collarbone | Rare weapon or quiver / armour / amulet-ring-belt | max item level 64 (campaign) |
| Preserved Jawbone / Rib / Collarbone | same | none (~5 / 17 / 24 Ex) |
| Ancient Jawbone / Rib / Collarbone | same | min mod level 40 |
| Preserved Cranium | Rare jewel | ~16 Ex |
| Preserved Vertebrae | Rare waystone | — |
| Altered Collarbone | Rare amulet, ring or belt, with a chance for "otherworldly" mods (own lists for amulet 4, ring 16, belt 16) | source and version **unconfirmed** |

Abyss omens: see 5.1 (Echoes, Necromancy, Sovereign/Liege/Blackblooded, Putrefaction, Light).
Abyssal Eyes (augments from Abyssal Depths) are Ancient Augments (limit 1 per character).

### 6.2 Breach
- Catalysts (section 3.2), Breach Rings (max quality 40%, Refined 45%), Essence of the Breach (fractured +20% max quality on jewellery).
- Genesis Tree: "birthing" currency; nodes can force catalysts or give a chance for Essence of the Breach.
- Atlas node Essence Transference: essences near breaches can gain an Essence of the Breach.

### 6.3 Delirium (Liquid Emotions)
- Liquid Emotions now **craft jewels like essences**: on a Rare basic jewel (Ruby/Sapphire/Emerald; some also Diamond) remove a random mod, then add a guaranteed crafted mod. "Ancient" versions do the same on Time-Lost jewels (radius mods).
- They also still instil amulets (3 emotions → an allocated Notable as an enchantment); instilling a notable you already have does nothing. Exact 1.0 recipe rules **unconfirmed**.
- Forgemaster's Bench upgrades emotions by one tier.
- Using an emotion as a map item makes the area Delirious (tier-based %).

| Emotion (basic jewel) | Ruby | Sapphire | Emerald |
|---|---|---|---|
| Diluted Liquid Ire | P 12–18% inc Armour | P 12–18% inc max ES | P 12–18% inc Evasion |
| Diluted Liquid Guilt | P 8–12% Fire dmg | P 8–12% Cold dmg | P 8–12% Lightning dmg |
| Diluted Liquid Greed | P 8–12% global Phys dmg | P 8–12% Chaos dmg | P 8–12% Elemental dmg |
| Liquid Paranoia | P 8–12% Attack dmg | S 2–4% Cast speed | S 2–4% Attack speed |
| Liquid Envy | S 4–6% mana cost as life | P 8–12% Spell dmg | S 3–5% Cooldown recovery |
| Liquid Disgust | S 6–9% Life regen rate | S Recover 1–2% Mana on kill | S Recover 1–2% Life on kill |
| Liquid Despair | S 1 Rage on melee hit | S 6–9% Skill effect duration | P 8–12% Ailment magnitude (1.0) |
| Concentrated Liquid Fear | S 12–18% Crit damage bonus (all jewels, 1.0) | same | same |
| Concentrated Liquid Suffering | P +1–2 max Rage | P 4–6% AoE | S 1–2% Movement speed |
| Concentrated Liquid Isolation | S +1% max Fire res | S +1% max Cold res | S +1% max Lightning res (Diamond: +1% max Chaos res) |
| Potent Liquid Melancholy / Ferocity | special jewel mods (text not captured) | | |
| Potent Liquid Contempt | adds a Fractured crafted mod; Ancient (Time-Lost) Contempt's "+1 prefix/suffix allowed" mods are **fractured in 1.0** | | |
- 1.0 changes: Ancient Liquid Despair → ailment magnitude on Emeralds and skill effect duration on Sapphires; Concentrated Liquid Fear → crit damage on all jewels; Ancient Potent Liquid Melancholy → radius up to Large with 25% reduced small passive effect.

### 6.4 Ritual
- Main source of crafting omens (tribute → favours). Queen's Ritual (Atlas node Mysterious Rites) gives extra omens and Ritual Idols.
- 1.0: the four Chaotic waystone omens are no longer obtainable.

### 6.5 Expedition (Kalguur)
- Verisium (and Exceptional Verisium, Liquid Verisium) feed the Verisium Anvil (Farrow): runeforge bases into Runeforged/Runemastered versions (Runic Ward on armour, better base stats on low-level unique weapons, extra effects on Kalguuran uniques).
- Exclusive runes (Warding runes, named Kalguuran runes) from Verisium Remnants and The Aberration; Aldur's Legacy runes (section 7).
- Artifacts (Broken Circle, Black Scythe, Order, Sun) and Exotic Coinage are Expedition vendor currencies (vendor details **unconfirmed for 1.0**).
- Thaumaturgic Fluxes upgrade Kalguuran skill gems; Perfect Flux sets granted skills to level 20.
- Alloys likely come from this content (**unconfirmed**).

### 6.6 Atziri's Temple / Vaal (since 0.4)
- See 2.5. Corrupted items can only be changed here. Twice Corrupted = final.

### 6.7 Conquerors of Wraeclast (1.0 league) — Forgemarks and Bloodmarks
How it works
1. Use a material on a Rare item and pick a mod you don't want; it becomes a Forgemark (or Bloodmark).
2. You may mark several mods. Mark all bad mods before reforging.
3. At Varric's Reforging Bench, reforge: each mark becomes a new random mod from the item's normal pool, and it is **Fractured** (locked through later crafting).
4. After that the item can't be marked/reforged again (it has fractured reforged mods).
- You choose what goes, never what comes in.
- Combo: reforge the bad mods, then Chaos-spam the rest; fractured mods are safe.

| Item class | Forgemark | Greater Forgemark (min mod level 35) | Perfect Forgemark (min mod level 50) | Upgrading Forgemark |
|---|---|---|---|---|
| Weapon or Quiver | Crimson Iron | Sanguine Iron | Sovereign Iron | Crimson Copper |
| Armour or Belt | Scarlet Hide | Incurable Hide | Undying Hide | Crimson Leather |
| Amulet or Ring | Vermilion Gold | Auric Gold | Eternal Gold | Crimson Silver |
| Jewel | Raw Bloodstone | — | — | — |
- Upgrading Forgemark (Copper/Leather/Silver): raises the marked mod one tier at the bench instead of rerolling. ConquestCapped: campaign item, works only up to item level 35. A community report says it also works on essence mods and drops their level requirement (**unconfirmed**).
- Item level limit of the basic Forgemarks: Fextralife says max ilvl 64; ConquestCapped only says "meant for campaign and early maps" (**unconfirmed**).
- Bloodvials (Bloodmark, suffix only, one per item, from endgame Sanguar bosses): Komaki = weapon, Eldra = armour, Rithva = amulet or ring, Sevira = amulet or belt (poe2db; ConquestCapped says Eldra also covers belts). The new fractured suffix comes from a small special pool, not the normal one.
- Sources: castle/fortification treasuries (Forgemarks), endgame bosses (Bloodvials).

Sources (section 6)
- https://www.poe2wiki.net/wiki/Desecrated_modifier (oldid 138150), retrieved 2026-12-15 (version not stated; consistent with 0.5/1.0).
- https://poe2db.tw/us/Stackable_Currency (bones, liquids, fluxes, Forgemarks), https://poe2db.tw/us/Omen , https://poe2db.tw/us/Essence (Atlas node texts), cached 2026-12-15, 1.0 data.
- Official 1.0.0 patch notes — fracture rule, abyssal omen drops, emotion changes, chaotic omens, league description.
- https://conquestcapped.com/guides/path-of-exile-2/crafting/ (13 Dec 2026, 1.0) — Forgemark tiers, upgrading limit, Bloodvials, bone prices.
- https://maxroll.gg/poe2/resources/how-to-craft-in-path-of-exile-2 (11 Dec 2026, 1.0) — desecration behaviour, emotions as jewel essences.
- https://game8.co/games/Path-of-Exile-2/archives/642520 (13 Dec 2026, 1.0; search excerpt) — Forgemark flow.
- https://www.poe-vault.com/poe2/guides/conquerors-of-wraeclast (10 Dec 2026, 1.0; search excerpt) — Bloodmark pool.
- https://pathofexile2.wiki.fextralife.com/Reforging_Bench (1.0; search excerpt) — ilvl 64 claim (conflicting).
- https://mobalytics.gg/poe-2/guides/distilled-emotions (search excerpt; date not shown) — instilling still exists.
- GhazzyTV video comments, https://www.youtube.com/watch?v=4CswK7P6aQs (Dec 2026, 1.0) — community observations only.

---

## 7. Socketables (Augments)

### 7.1 Rules
- Augments (formerly "socketables") go into augment sockets on weapons and armour and add an enchantment. Once socketed they can only be replaced (old one destroyed), or rescued with an Orb of Extraction (destroys the item).
- Can be socketed into corrupted, sanctified and mirrored items (except socket-bound augments that change crafting, refused since 0.5.4).
- Effects depend on item group: offensive on martial weapons, caster on wands/staves, minion/aura on sceptres, defensive on armour, shields, foci.
- "Limited to 1" augments: a second copy disables both items. Ancient Augments (Abyssal Eyes, Ancient soul cores, Bodach idols, Aberration runes) share one limit per character.
- Socket-bound augments (e.g. Aldur's Legacy runes, Astrid's Creativity) are permanent and often change how the item can be crafted (e.g. "can roll Decay/Marksman/Soul modifiers", or convert element mods: Breath/Ire/Passion/Betrayal of Aldur turn elemental mods into Cold/Lightning/Fire/Chaos).
- "Bonded" lines on runes and idols only apply for the Shaman's Wisdom of the Maji notable (Fox Idol gives other idols in a body armour their bonded lines).
- Artificer's Orb socket limits: section 1.6.

### 7.2 Runes
- Basic runes come in 4 tiers: Lesser / normal / Greater / Perfect. Types: Desert (fire), Glacial (cold), Storm (lightning), Iron, Body, Mind, Rebirth, Inspiration, Stone, Vision (no longer obtainable in 1.0), plus Adept, Charging, Resolve, Robust, Tempered, Ward (and Greater "Rune of Alacrity / Leadership / Nobility / Tithing").
- Example values (normal tier, 1.0 data):

| Rune | Martial weapon | Wand or Staff | Armour |
|---|---|---|---|
| Desert | adds 7–11 Fire | 14% of damage as extra Fire | +14% Fire res |
| Glacial | adds 6–10 Cold | 14% as extra Cold | +14% Cold res |
| Storm | adds 1–20 Lightning | 14% as extra Lightning | +14% Lightning res |
| Iron | 16% inc Phys | 40% inc Spell dmg | 16% inc AR/EV/ES |
| Body | leech 6% phys as Life | +45 max ES | +60 max Life |
| Mind | leech 6% phys as Mana | +60 max Mana | +30 max Mana |
| Rebirth | 25 Life per kill | 8% ES recharge rate | 0.4% Life regen/s |
| Inspiration | 20 Mana per kill | 25% mana regen | 15% mana regen |
| Stone | 30% stun buildup | 12% of ES added to stun threshold | +80 stun and ailment threshold |
| Vision | +90 accuracy | 20% spell crit chance | 12% flask recovery |

- 1.0 rune buffs: Body runes (martial leech 5/6/7/8%, wand/staff ES 30/45/60/75, armour life 30/60/75/90), Desert/Glacial/Storm on wand/staff 12/14/16/18% extra damage, Iron on wand/staff 25/40/50/60% spell damage, Mind martial leech 5/6/7/8%, Stone armour now stun and ailment threshold 50/80/110/140. Rune of Acrobatics renamed Rune of Liberation (+1 charm slot on weapons). 7 new Aldur's Legacy runes; Legacy runes are socket-bound and can't go back into the unique they came from.
- Special runes: Ancient runes (Aberration, Ancient Augments), Warding runes (Kalguuran/Runic Ward), named runes (Thane, Saqawal, Farrul, Fenumus, Craiceann, Greatwolf, etc.).

### 7.3 Soul Cores
- From the Trial of Chaos (endgame cores need an Inscribed Ultimatum of area level 65+). Effects by item group like runes (e.g. Soul Core of Azcapa: martial weapon +15 Spirit; Atmohua/Cholotl: convert 40% of requirements to Str/Dex).
- Some are limited to 1 (1.0: Soul Core of Quipolatl now limited to 1). Core Destabiliser can turn them into Ancient soul cores (Ancient Augment).
- 1.0: new Soul Core of Vizoma.

### 7.4 Idols
- Drop from Azmerian Wisp-possessed monsters (endgame idols: area level 65+). Ritual idols from the Queen's Ritual; Ancient Augment idols from The Bodach.
- Fox, Rabbit, Stag and all endgame idols are limited to 1. Example: Bear Idol (helmet: 10% AoE; sceptre: allies deal added attack Physical damage).
- 1.0: Idol of Maxarius on sceptres +0.30 flask charges/s; Idol of Thruldana changed; Fox Idol no longer bonds itself in body armour.

### 7.5 Talismans
- In PoE2 "Talisman" is a weapon class (Druid), not a socketable. Talismans take martial-weapon augments (some runes list "Talisman" outcomes). If the app meant Idols by "talisman", see 7.4.

Sources (section 7)
- https://www.poe2wiki.net/wiki/Augment (oldid 133872), /wiki/Soul_core, /wiki/Idol (oldid 133862), retrieved 2026-12-15 (pre-1.0 text, "work in progress for full release").
- https://poe2db.tw/us/Rune (cached 2026-12-15, 1.0 values).
- Official 1.0.0 patch notes — rune/idol/soul core changes.

---

## 8. Crafting strategies by stage

### 8.1 Campaign (Acts 1–6)
- Weapon first. Wait for a decent base (about level 16+); a better base beats mods on an old one.
- Transmute → Augment → Lesser/normal Essence of the damage you need (Abrasion / Flames / Ice / Electricity) instead of Regal → Artificer's Orb + damage runes → Whetstones to 20% → Exalts only if spare. Leave a prefix open if you plan a Gnawed Jawbone.
- Rings/amulets: transmute/augment white jewellery; essences for resistances.
- Armour: Transmute/Augment for life + resistance, then Essence of the Body/Insulation/etc.; runes for resistances (e.g. Glacial runes for cold bosses).
- Don't Chaos or Exalt low weapons; don't use Greater/Perfect orbs on low-ilvl bases.
- League: Crimson Iron/Scarlet Hide/Vermilion Gold on an item with one great mod and bad others = free reroll of the bad ones (fractured). Upgrading Forgemarks (Copper/Leather/Silver) up to ilvl 35.
- Salvage quality/socketed gear for Whetstones/Scrap/Artificer's Shards; sell magic/rare/unique for shards.

### 8.2 Early maps (ilvl 65–75)
- Buy or roll Magic bases with the hardest mod (e.g. 30%+ movement speed boots, ilvl 82 for T1 resists) → Greater Essence for a guaranteed third mod → Exalts with Sinistral/Dextral omens → bone in the last open slot (Preserved Rib etc.) → Artificer's Orb, rune, quality.
  Example cost (early 1.0 league): boots with 30% MS + 2–3 resists ≈ 15–35 Exalted.
- Rings/amulets: Greater/Perfect Transmute + Augment on high-ilvl whites, then essence or regal.
- Jewels: Transmute → Augment → Regal → Exalt to 4 mods; Liquid Emotions to fix one mod; Preserved Cranium for a desecrated mod. No Greater/Perfect orbs.
- Fix wrong resistance with a Flux.

### 8.3 Endgame
- Perfect Transmute/Augment on ilvl 82 bases (only top tiers left).
- Regal (not essence) when a Perfect Essence or Alloy is planned; then Perfect Essence + Crystallisation omen to swap a known side (e.g. wand: Regal, fill suffixes with Dextral Exalts keeping 1 prefix, Sinistral Crystallisation + Perfect Essence of Sorcery for +2 spell levels, then Sinistral Exalts / Jawbone + Sinistral Necromancy). Cost ≈ 1 Divine (early 1.0).
- Perfect Exalt + Greater Exaltation omen to double a Perfect Exalt; Catalyst quality + Catalysing Exaltation (+ Sinistral/Dextral) for jewellery.
- Fracture strategy: item with exactly 4 mods (no desecrated) → Fracturing Orb (25% per mod) → Chaos/Exalt the rest. League alternative: Forgemark + Chaos spam.
- Saving near-misses: bone on a full item (random removal, 1-of-3 reveal); Omen of Light + Annulment to retry desecration; Essence of Hysteria for movement speed on boots.
- High-end: Whittling/Erasure Chaos, Annulment omens, Hinekora's Lock, Sanctification, Mirror.
- Finish: quality → sockets → augments → Divine; Vaal/Infusers only last.

### 8.4 Common mistakes to flag in the app
| Situation | Warning |
|---|---|
| Regal on a magic item with 1 mod | ends as a 2-mod rare; augment first |
| Alchemy on a good magic item | deletes the mods; use Regal or Essence |
| Normal/Greater Essence when a Perfect Essence is planned | blocks the crafted slot; use Regal |
| Greater/Perfect orb on low ilvl or regular jewel | few or no valid mods |
| Bone on a full item expecting an add | it removes a random mod first |
| Forgemark on a good mod | it is replaced at random |
| Vaal before quality/sockets/finishing | item locked |
| Fracturing Orb on an item with desecrated or > 4 mods | lower or zero odds for the wanted mod |

Sources (section 8)
- https://conquestcapped.com/guides/path-of-exile-2/crafting/ (13 Dec 2026, 1.0) — example crafts, costs, mistakes.
- https://maxroll.gg/poe2/resources/how-to-craft-in-path-of-exile-2 (11 Dec 2026, 1.0) — base buying, Greater essence and desecration examples.
- https://pathofexile.gg/path-of-exile-2-crafting-guide/ (search excerpt, Sept 2026 images; pre-1.0) — crafting order.
- https://www.youtube.com/watch?v=tZzZnRM63Fc ("PoE 2 1.0 Crafting Guide", 9 Dec 2026; description and comments only).

---

## 9. 1.0 changes that matter for crafting (vs early access 0.1–0.5)

| # | Change (1.0.0) | Impact on rules |
|---|---|---|
| 1 | Conquerors of Wraeclast: Forgemark/Bloodmark materials + Reforging Bench; old 3-to-1 bench renamed Forgemaster's Bench | new targeted "replace with fractured mod" path (league) |
| 2 | Fracturing Orb needs ≥ 4 **fracturable** mods; desecrated mods can't be fractured | check fracturable count, not total |
| 3 | Item quality hard cap 50% (was 40%) | quality ceiling for infuser/exceptional stacking |
| 4 | Caster weapons: +all-spell and +specific-spell level mods are prefixes (staff max +4/+5, wand +3/+4, focus +1), minion level on sceptres prefix; caster damage prefixes now "more Spell Damage" | prefix crowding on caster weapons; Perfect Essence of Sorcery + Sinistral Crystallisation |
| 5 | Fluxes change one random resistance mod and can't create duplicates | flux is no longer "convert all" |
| 6 | Chaotic waystone omens removed | — |
| 7 | Essence of the Breach mod is fractured; Ancient Contempt +1 affix mods fractured | can't be removed |
| 8 | Martial weapon crit mods are local increased crit (T1 57–66%); gloves roll crit chance, not crit damage; jewels lose crit chance, bleed chance, blind/daze/incision mods | mod pools changed |
| 9 | New belt prefix: flask charges per second (top 0.56–0.62); belt charm slots +1–2 | belt crafting targets |
| 10 | Many rune/alloy/emotion value changes; Vision Runes unobtainable; Celestial Alloy crit on martial; Swift Alloy belt outcome removed | data tables |
| 11 | Abyssal omens: lower base drop chance, scale with quantity; Amanamu void omens no longer guaranteed | omen rarity |
| 12 | Sanctification range bug fixed to 78–122% | — |
| 13 | Two-hand added phys/elemental mods ~9% lower; Body Armour T1 life +225–250 | tier values |
| 14 | Hooded One can reshape gems into uncut gems | gem path |

Earlier EA milestones still valid in 1.0 (from wiki histories): Desecration/Abyss (0.3), Atziri's Temple Vaal currencies (0.4), Fluxes/Alloys/Exceptional/Atlas-gated Fracturing (0.5), corruption value outcome multiplies current value (0.5.0).

Sources (section 9)
- Official 1.0.0 patch notes: https://pathofexile2.com/news/683 (7 Dec 2026, 1.0.0); patch list via pathofexile2.com (previous version 0.5.5h, 17 Nov 2026).
- https://maxroll.gg/poe2/news/path-of-exile-2-1-0-full-release-patch-notes (search excerpt).
- poe2wiki version histories (Item, Corrupted).

---

## 10. Gaps (not found / not confirmed)
- Exact quality added per use by item level and rarity.
- Whether Sinistral/Dextral Alchemy, Coronation, Homogenising Coronation, Greater Annulment and Omen of Corruption drop in 1.0.
- Shard → orb ratio for Transmutation/Regal/Chance shards (10 confirmed only for Artificer's).
- Prefix/suffix side of every Perfect and Corrupted essence mod.
- Effect of "Mark of the Abyssal Lord" (Essence of the Abyss).
- Max item level of basic Forgemarks (64 vs "campaign"); whether Upgrading Forgemarks really drop level requirements.
- Well of Souls location after the interludes were removed.
- Full soul core / idol lists and Potent emotion mod texts (not copied here; use poe2db).
- Alloy and Altered Collarbone drop sources.
- Whether Rares/Uniques always drop unidentified in 1.0.
