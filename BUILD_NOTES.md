# Exile Sherpa 0.3.0: build notes

Built unattended on 14 Dec 2026 (cloud Linux container) from the project brief
"Exile Sherpa — project brief and roadmap". Scope: v0.1.0 (guide gaps) and
v0.2 (item verdicts). v0.3+ (overlay frames, OCR, crafting) is out of scope.

## Deliverables

| File | What it is |
| --- | --- |
| `Exile-Sherpa-0.2.0-win-x64.zip` | Unsigned Windows x64 build. Unzip anywhere and double-click `Exile Sherpa.exe`. No installer. |
| `Exile-Sherpa-0.2.0-source.zip` | The monorepo with its git history (no `node_modules`, no build output). |
| `BUILD_NOTES.md` | This file. |

## Success criteria: status

| # | Criterion | Status |
| --- | --- | --- |
| 1 | Windows zip that starts with a double-click on `Exile Sherpa.exe` | Built with electron-builder 26.18 from Linux (target zip, x64, `signAndEditExecutable: false`, no Wine). The exe is a valid PE32+ x86-64 GUI binary and `app.asar` holds the bundled app. **Not started on Windows** (no Windows machine here): that is check 1 in the list below. |
| 2 | All core tests pass, including end-to-end | 61 of 61 Vitest tests pass in 9 files (core, data, desktop engine, Client.txt tail, end-to-end). The end-to-end test turns 3 guide stage PoB codes plus a character PoB code into both ranked panels, then gives an item verdict. |
| 3 | Electron starts cleanly on Linux under xvfb, no console errors, screenshot checked | Done 5 times (demo data, Guide tab, Settings tab, first run of the packaged `app.asar`, real clipboard self-test): 0 renderer console errors each time. I looked at every screenshot. The only stderr lines come from the container (a `NODE_OPTIONS=--use-openssl-ca` warning from its proxy setup, and dbus), not from the app. |
| 4 | BUILD_NOTES.md | This file. |

## What works

**Guide and character (v0.1.0)**
- PoB codes are decoded (URL-safe base64, zlib, XML). The parser reads class,
  ascendancy, level, allocated passives, skill groups (gems and supports with
  levels, main skill), items per slot with implicit, explicit, rune, enchant and
  crafted mods (PoB `{range:}`, `{variant:}` and tags resolved), and PoB's
  saved totals: life, ES, mana, spirit, resistances and resistance over-cap.
- A guide is a list of labelled stages, one PoB code each. The stage is picked
  by character level, with a manual override on the Coach page. Stage label,
  level and an optional content note ("tier 5 maps") can be edited on the
  Guide page.
- The gap detector and ranker follow the brief's tier table: 1 survival,
  2 permanent bonuses, 3 core build, 4 gear target, 5 next stage. Within a
  tier, score = gap size / rough cost. Each panel shows at most 3 items with a
  one-line reason.
- The gear panel groups gaps by slot. The "How" line is either "Buy <unique>,
  ~N ex (poe.ninja)" or "Trade search", with a link that opens a pre-filled
  pathofexile.com trade2 search in your browser (missing mods as filters, using
  pseudo totals for resists and life), plus "or craft on your <base>" when your
  base fits.
- A gear gap that costs currency you don't have adds a "Farm about N ex for the
  <slot> upgrade" activity.
- Clipboard watcher (polls every 400 ms, no keyboard hooks). A copied PoB code
  shows a bar: "Use as character / Add as guide stage" (with an optional
  label). Codes can also be pasted on the Guide page. Guide, character and
  settings are saved in `%APPDATA%\Exile Sherpa\exile-sherpa-state.json`.
- Client.txt tail: auto-detects the Steam, standalone and Epic install paths,
  or uses the path you set (with a Browse button). It reads the last 8 MB at
  start, then polls once a second. Level-ups re-rank (and can move you to the
  next stage). Entering a town or hideout shows a "refresh character" hint
  that says when your saved code is behind your live level.
- Small (460x720) dark window, always on top (can be turned off), global
  shortcut Ctrl+Shift+S to show/hide (configurable), settings page (league,
  Client.txt path, shortcut, thresholds, offline mode).
- "Load demo data" on the empty Coach page loads a synthetic 3-stage Deadeye
  guide, a character and an item, so you can see the panels at once.

**Item verdicts (v0.2)**
- Parser for Ctrl+C item text, in both the normal and the advanced (Ctrl+Alt+C)
  format: item class, rarity, name, base (magic bases resolved from PoB's base
  list), item level, quality, sockets, requirements, properties, implicit,
  explicit, rune, enchant, crafted, fractured and desecrated mods, corrupted,
  unidentified, mirrored. Unique flavour text is skipped; unknown lines are kept
  instead of failing.
- Verdicts: Equip, Sell, Craft base, Salvage, with reasons, compared against
  your equipped item in that slot (the weaker ring for rings) and the guide
  target for the current stage. For example:
  `UPGRADE: Ring 2 / + fills cold res gap (+62%, cap reached) / - loses 25% fire res (still capped) / + adds 68 life (guide target 70+)`.
- poe.ninja prices for uniques and currency: cached on disk, at most one
  request per endpoint per 10 minutes (also after failures), ETag support,
  offline mode, and the app works fully without any prices.
- A verdict card appears in the window whenever item text is copied (the
  window also shows itself, without taking focus, if it was hidden).

## Assumptions and decisions (all made without asking you)

**Ranking**
1. **Stage picking**: the stage is the first one (by level) whose level is at or above your character's level, so you compare against the stage you're working towards. Past the last stage, the last stage. A stage's level defaults to its PoB code's level.
2. **Resist target**: 75%, or the guide stage's own value when the guide itself is under the cap (leveling stages). Otherwise every early stage would flag resists.
3. **Life/ES**: tier 1 when more than 15% below the guide stage (setting). ES is checked only when the guide has 100+ ES.
4. **Ascendancy points** = allocated ascendancy nodes (start node excluded), using PoB's 1.0 tree data.
5. **Unspent passives**: flagged only when allocated non-ascendancy nodes < level − 1. That ignores quest points, so it can miss some unspent points but never invents any. **Off-path**: 3 or more allocated nodes that aren't in the guide stage's tree.
6. **Core gems**: every enabled active gem in the guide stage. Supports count only for the guide's main skill group (PoB's main socket group). Gem level gap: 2 or more (setting).
7. **Gear targets (tier 4)**: a guide item's mod counts as missing when your item in that slot lacks the stat or has under 60% of the guide's value. Runes and enchants are ignored, as are flasks, charms, jewels and weapon swap. "Guide priority" is approximated by stat weights: movement speed and +skill levels 1.5, life and spirit 1.2, resists and ES 1.0, others lower. The guide doesn't give real priorities.
8. **Scores within a tier** are rough size/cost numbers (in `packages/core/src/rank.ts`). Tune them after real play, as the brief says.
9. **Farm activity**: only when a price is known (a unique from poe.ninja, or your "rough rare upgrade cost" setting) and your "exalted orbs on hand" setting is empty or lower. The app can't see your stash.
10. **Missed campaign bonuses (tier 2)**: shown only when Client.txt contains your character from level 2 or lower (so the whole campaign is visible) and the log's class matches the PoB class. The expected list covers Acts 1 to 4 from 0.4/0.5 community guides (`packages/data/generated/campaign-bonuses.json`). **1.0's Acts 5 and 6 and any 1.0 changes are not in it.**
11. **Next stage (tier 5)** appears only when no tier 1 to 4 gap is left.

**Client.txt**
12. Line formats from Exiled Exchange 2 and Path of Levelling 2 (0.x): `: <name> (<class>) is now level N`, `Generating level N area "<id>"`, `: <name> has received ...`, `: You have received N ... Skill Points.`. **Not confirmed against a 1.0 log.**
13. Town and hideout are detected by the area id containing "town" or "hideout" (G1_town, P1_Town, Hideout...).
14. The PoB code doesn't hold the character name, so the live level is taken from the most recent level-up in the log, and only when its class or ascendancy matches the PoB character.

**poe.ninja**
15. Endpoints per poe.ninja/docs/api: `/poe2/api/economy/exchange/current/overview?type=Currency` and `/poe2/api/economy/stash/current/item/overview?type=Unique{Weapons,Armours,Accessories,Flasks,Charms,Jewels}`. Prices (`primaryValue`) are in the primary currency (divine at the time), converted to exalted with `core.rates.exalted` (about 88 ex per divine on 13 Dec). For a unique with several variants, the cheapest is shown.
16. The default league is **"Conquerors of Wraeclast"**, from poe.ninja's leagues endpoint on 13 Dec. HC, Standard and Hardcore are offered too; any name can be typed.
17. The User-Agent is `ExileSherpa/0.2.0 (personal desktop tool)` with no contact address, which poe.ninja's docs ask for. Add one before any public release.

**Other**
18. **Trade links** use `https://www.pathofexile.com/trade2/search/poe2/<league>?q=<json>`, the same `?q=` pattern as the PoE1 trade site. Stat ids come from Exiled Exchange 2's data. **Unconfirmed that trade2 accepts `?q=`**: check 7 below.
19. **Licence**: AGPL-3.0-or-later, as the brief recommends (for POE2_HTC later). MIT data from Path of Building and Exiled Exchange 2 is credited in `THIRD_PARTY_NOTICES.md` and in the app's About section. No code was copied from either: the parsers are my own. Both licences were checked and are MIT.
20. **Not-affiliated notice**: in the footer of every page and in Settings, About.
21. **Default shortcut** Ctrl+Shift+S. I found no clash with Exiled Exchange 2's defaults, but check it in game.
22. **Test data**: you hadn't uploaded test data yet, so every PoB code is a **synthetic** build. A script writes them to PoB2's XML schema, taken from PoB's source (`Build.lua`, `ItemsTab.lua`, `PassiveSpec.lua`, `SkillsTab.lua`), with real 1.0 ascendancy node ids. The item texts are hand-written in the 0.x Ctrl+C format.
23. **Executable and logo**: the logo (option A, "Summit Trail", `apps/desktop/branding/logo.svg`) is the window and taskbar icon and appears in the header and About. Since v0.10.2 the `.exe` file shows the logo in Explorer too (Lukas OK'd `signAndEditExecutable: true`, 15 Dec 2026; icon from `build-resources/icon.ico`). To change the logo, replace `branding/logo.svg` and run `node scripts/render-logo.cjs apps/desktop/branding/logo.svg apps/desktop/build-resources`. Windows SmartScreen will warn that the exe is unsigned.
24. Electron 45's clipboard API returns promises; the watcher uses it that way.

## v0.3 (local Windows thread, 14 Dec 2026)

Set up on Lukas's PC: Node 24.19 (handover said 22; works), pnpm 10.28 via `packageManager`, Git 2.56, gh 2.101, Python 3.13. v0.2.0 source: 61/61 tests, typecheck clean, build ok, app starts with 0 console errors.

**Maxroll `.build` importer** (handover 7a). Guide page: "Choose .build files", or drop the files anywhere on the window. Real fixtures: `packages/core/test/fixtures/maxroll/` (Minion Army Spirit Walker, 5 stages); tests in `test/maxroll.test.ts`.

25. **Stage level** = the lowest `level_interval` start in the file (1, 20, 55, 90, 95). With Maxroll stages the picked stage is the **last stage that starts at or below your level** (PoB stages keep "the stage you work towards").
26. **In-stage entries** (skills, gear, passives): the entries whose interval contains your level; if none, the next upcoming ones; past the end, the last ones. Example: Early Mapping gear starts at 60, so at 55-59 you already see the level 60 targets.
27. **Gear targets**: each Required stat line is a target mod without a number, so it is missing when your item lacks that stat (or has under 60% of a number the guide gives, e.g. "2 to Level of all Minion Skills"). "Pseudo" lines (total resistance, elemental resistance, attributes, maximum life, increased maximum ES) are met by any mod adding one of their stats, and use trade pseudo filters. Optional lines are kept for display only. "Weapon Filters Physical DPS" is not a mod and is skipped. Weapon swap, flasks and charms are not compared. `unique_name` makes that unique the target; "Runemastered Ironhead Spear" is resolved to the real base for trade search.
28. **Ascendancy points**: the guide's ascendancy nodes for the stage, capped by level: 2 from 15, 4 from 35, 6 from 55, 8 from 75. **A guess from 0.x trial pacing**: check against 1.0.
29. **Passives**: `.build` ids (`attributes37`) are not PoB's numeric ids, so there is no off-path check for Maxroll stages. The next node is guide step (your allocated tree points + 1). Names come from the guide itself: a step's "Next node: X" text names the following step's node; the very first step shows a cleaned id ("Attributes"). No extra tree data needed.
30. **Gems**: names from Path of Building's gem data (new `packages/data/generated/gems.json`, MIT, `scripts/extract_gems.py`). All 70 gem ids in the 5 files resolve. `.build` has no gem levels, so there are no gem-level gaps for Maxroll stages. Main skill = first skill listed at your level. The crossbow's default attack is skipped. "Companion: {0}" matches any "Companion: <beast>".
31. **Import**: files with the same planner link as the loaded guide update stages by name (or add them); any other guide is replaced. Stages are stored as validated JSON in the state file. Max 20 files, 4 MB each.
32. **Fixtures**: the real `.build` files are the guide author's content (helmbreaker on Maxroll). Fine in a private repo; remove them before any public release.

**Layout D main window** (spec: `builds/design/layout-D-reference.dc.html`). Header, stage path, 3x3 gear doll, slot detail, "Before the next stage, do" cards, "From your inventory" strip, footer.

33. **Window** 1040x860 (min 720x600). **Always on top is off by default** now; the overlay takes that role in game.
34. **Doll colours**: red = survival gap on that slot (resistances, life/ES), gold = guide mods or unique missing, green = on target. Bars only for number gaps; Maxroll stat lines show as ✓/✗ checks (Optional ones greyed). Rings, belt etc. outside the 9 tiles (flasks, charms, swap) are not shown.
35. **Stage dots** are clickable and pin that stage ("auto" goes back to level-based picking).
36. **Inventory strip** keeps the last 4 copied items; a new verdict selects its slot on the doll.
37. **Fonts**: Inter and Marcellus are bundled (Fontsource, OFL 1.1); no network font loading.
38. **Skill level mods** only match the same skill type ("+1 to Level of all Projectile Skills" no longer counts for "Minion Skills").

**Overlay add-on** (handover section 6). Separate frameless, transparent, always-on-top window, 260 px wide.

39. **Shortcut**: Ctrl+Shift+S now toggles the overlay (not the main window). The main window is shown/hidden with the normal taskbar.
40. **Click-through**: the window ignores the mouse except over the pill and card. It never takes focus (`focusable: false`), so the game keeps keyboard input.
41. **Default position**: top of the primary monitor, a quarter in from the left. Saved per monitor after a drag; "Reset position" in Settings. The window is a fixed 340 px tall and the card is clamped inside, so it never grows down over the game.
42. **Pill**: red chip = doll slots not on target ("6 gaps"); text = the top activity (or top upgrade). Clicking the text toggles the card.
43. **Card**: UPGRADE (top gear slot), DO NEXT (second activity, since the first is already in the pill), LAST ITEM (last verdict, coloured by kind). Each clamped to 2 lines, "+N more … in the app" below.
44. **Copied items while the overlay is on** no longer pop the main window up; the overlay card shows the verdict instead.
45. **Needs windowed fullscreen** in game. Exclusive fullscreen will hide any overlay; not testable here without the game.

**After Lukas's first real test (14 Dec 2026)**

46. **Resistances in the campaign**: PoB calculates resistances with its "Elemental Resistance penalty" setting, which defaults to the endgame value even for a level 1 character (Lukas's level 1 Ranger showed -50%, so "125% under cap"). When Client.txt shows a campaign act, Sherpa now swaps PoB's penalty for that act's (Act 1: 0 ... Act 6: -50, PoB's list). If the PoB code doesn't record the setting (the default), resistance gaps are skipped in the campaign. Without a known act (no log, or maps) PoB's totals are used as before.
47. **Doll colours** changed on Lukas's feedback ("green looks like optimal"): red = survival gap, orange = guide mods missing, green = on target. The selected tile gets a light outline instead of a gold border, so selection never looks like a state.
48. **Client.txt 1.0** confirmed with real lines: zones (`G1_1`, `G1_town`, `HideoutDreadnought`), level-ups, deaths. New in 1.0: "Successfully allocated passive skill id: …, name: …" lines (not used yet).

**v0.4.0: PoB watcher, gear check, overlay shortcuts, new layout (14 Dec 2026)**

49. **PoB watcher**: Sherpa follows one saved Path of Building build file (PoB's own save in `Documents\Path of Building (PoE2)\Builds`, not a game file). Polled every second (`fs.watchFile`), because `fs.watch` is unreliable in OneDrive folders. Every save with new content replaces the character. The Settings list shows `.xml` files up to 2 folders deep, plus Browse… for any other file.
50. **Live level first**: PoB's "Auto" level mode derives the level from allocated passives, so a fresh character reads level 1. The header now shows the Client.txt level when it is higher (marked "live"; hover shows PoB's level). The checklist tells new users to switch Auto off.
51. **No auto-accept of copied codes**: proposed earlier, skipped. Guide stage codes are usually the same class as the character, so a copied guide stage would overwrite the character. The watcher covers the same need.
52. **Gear check** (Ctrl+Shift+G): while on, copied items count as equipped in their slot instead of getting a verdict. Rings fill Ring 1, then Ring 2. Flasks, charms and currency are skipped. Totals move by the flat difference of the swapped mods only (no "% increased" scaling, no attribute bonuses) until the next PoB snapshot, which replaces them. Kept across restarts; "Undo" goes back to PoB's items.
53. **Overlay**: Ctrl+Shift+D opens or closes the card from the game (and shows the overlay if hidden). Size setting 75–200% (window size and zoom). The card shows how to do the next step, the top 2 upgrades, the next activity, the last item, the gear check state and the shortcuts. Shortcut clashes with other tools (Exiled Exchange 2 and similar) not checked.
54. **Layout**: three columns from 1280 px (doll | slot detail | to-do list), below that the to-do list goes under. The to-do list merges activities and gear upgrades (6 at most) by tier, each with a "how" line. How lines stay general (no act numbers or places Sherpa can't check).
55. **Hover tooltip**: the equipped item's mods grouped like the game (enchant/rune, implicit, explicit) in game-like colours. Item pictures: later (batch 2).
56. **Getting started checklist**: ticks itself off from the app state (guide, PoB build saved, watcher, character, Client.txt). "Hide" closes it; Settings can show it again.

57. **Empty PoB save warning** (v0.4.1): Lukas's followed `ranger_1.0.xml` held no items, no skills and only the class start node, so gems "didn't update". Sherpa can't fix that from its side (gems only come from PoB; PoE2 item text has no gems). It now warns when the followed build has no items or no skills and says which PoB import buttons to use.
58. **Item pictures** (v0.4.1): picture links per base type and unique from Exiled Exchange 2's `items.ndjson` (MIT), extracted by `scripts/item_icons.py` into `packages/data/generated/icons.json` (2,363 names). The pictures are GGG's, loaded at runtime from their public image server `web.poecdn.com` (the one the trade site uses); none are bundled, no game files are read. An empty slot shows the guide's item dimmed. Offline mode shows no pictures. CSP allows images from that host only.
59. **No Ctrl+S macro for PoB**: Ctrl+S only saves what PoB already has; it doesn't fetch new data from the game. Gems and gear only change in PoB after its character import (two buttons), which needs a click and GGG's rate limits. A macro would also break the "no automated input" rule. The gear check covers gear between imports.

60. **Clipboard read once per Ctrl+C** (v0.4.2): GGG's developer docs (checked 14 Dec 2026) say tools may read the clipboard "only once per manual key press". The 400 ms clipboard polling is gone. Sherpa now listens (never sends) for the user's own Ctrl+C anywhere with uiohook-napi, waits 250 ms for the game to fill the clipboard, and reads it once. Non-item, non-PoB text is dropped at once and never stored. PoB codes: Ctrl+C them, or use "Paste from clipboard" (Guide page, checklist), which reads once per click. Ctrl+Alt+C (advanced copy) also triggers a read.
61. **LGPL dependency, approved by Lukas on 14 Dec 2026**: uiohook-napi is MIT, but its native core libuiohook is LGPL-3.0-or-later. It ships unmodified as a separate, replaceable file (app.asar.unpacked), with the LGPL/GPL texts in `licenses/`, which LGPL allows and which fits AGPL. No LGPL code is copied into Sherpa's source. Lukas confirmed LGPL libraries are fine this way.
62. Ctrl+C is noticed in every app, not only PoE2 (no foreground-window check without more native code). Only item text and PoB codes are kept.

63. **Key listener in its own process** (v0.4.4): in 0.4.2/0.4.3 the listener started but never got a key on Lukas's PC. A side-by-side test showed uiohook works in plain Node and in an idle Electron app, so the likely cause is Windows dropping a low-level hook whose thread answers too slowly (Sherpa's main process is busy at startup). It now runs in an Electron utility process (`dist/main/keys.cjs`) that only listens and posts "ctrl-c" to the app; restarted up to 3 times if it dies. `%APPDATA%\Exile Sherpa\diagnostics.log` records listener start, first key, each Ctrl+C, each clipboard read (length and kind; first lines only for items) and each PoB file read.
64. **Frost Bomb missing** is upstream: PoB's import of Lukas's character (14:22) had Lightning Arrow, Escape Shot and Bow Shot only. PoB can only import what GGG's website has; it probably updates after a zone change (not confirmed).

65. **Root cause of "Ctrl+C does nothing"**: PoE2 runs with administrator rights on Lukas's PC (`PathOfExileSteam.exe` has the "Run this program as an administrator" compatibility flag, `~ RUNASADMIN` in HKCU AppCompatFlags\Layers; process integrity HIGH). Windows (UIPI) hides input aimed at an admin window from normal programs, so the key listener sees nothing while the game has focus. Global shortcuts (RegisterHotKey) are not affected, which is why Ctrl+Shift+S worked. Fix on Lukas's side: untick the flag. v0.4.6 reads that flag at startup and shows how to fix it. Running Sherpa as admin instead would also work, but then drag and drop from Explorer is blocked.

66. **Docked overlay** (v0.5.0, Lukas's sketch approval): new default `overlay.dock = true`. The overlay is a strip in the free space between PoE2's flask panel and skill bar, above the XP bar. Bounds come from `src/main/dock.ts`, as shares of screen height (PoE2's HUD scales with height), measured on Lukas's screenshot (2560x1440 DIP, 150% Windows scaling): 0.497 H from the left, 0.502 H from the right, bottom 0.04 H above the screen edge. The window is 0.3 H tall and transparent; the strip sits at its bottom and grows upward. Collapsed: one line (next step, last item). Expanded (Ctrl+Shift+D, or click the text): header plus DO NEXT / UPGRADE / LAST ITEM columns, one line each, cut with "…". Dock and pill keep separate saved positions (`dock:<display>`). Only the grip and the text buttons take the mouse now, in both layouts; the rest of the overlay is click-through (the strip covers ground the player clicks to move). A different PoE2 UI scale moves the HUD: drag the dock once. The old pill stays available (Settings, untick "Dock").

67. **Dock as a HUD plaque** (v0.5.1, Lukas: "fit organically", "use UI skills"; unslop pass). Direction: terse, steady, a little old-world; world = PoE2's iron, bronze and gold HUD. Own CSS only, no game art: dark stone gradient, bronze border with an inner double hairline, gold diamond caps on the top corners, a diamond emblem with the logo on the top edge when expanded. Flush with the panels again (0.49 H / 0.495 H). Sentence-case labels in Marcellus, 14/12/11 px on a 4 px grid, gaps as a red diamond plus text instead of a filled pill, the card shortcut as keycaps, "Less" to fold. The grip stays bottom-left in both states, content grows upward. **Drag bug fixed**: at 150% Windows scaling `setPosition` grew the window on every move; moves now use `setBounds` with the fixed size. Known: PoE2 can show an icon in the left part of the gap (seen on Lukas's screenshot); the expanded plaque covers it.

68. **Dock traced from the HUD** (v0.5.2, Lukas: "trace the outline of the game bar", a "negative" bar). Outline traced on Lukas's 0.5.1 screenshot with a coordinate grid, in screen-height shares (`src/renderer/hudShape.ts`): flush with the left statue (0.49 H) and the right statue (0.489 H), bottom on the XP bar (0.0115 H), a step around the clock ledge (0.0196 H tall, to 0.0996 H in), the right statue's base sweeping onto the XP bar (0.048 H wide). Open: top at the panels' top line (0.1052 H); closed: one row above the clock ledge (0.045 H). Drawn as an SVG path (stone gradient, bronze double line, no stroke along the XP bar); footer row sits in the strip beside the clock. Dock positions saved before v0.5.2 are ignored (`hud:` key). Only checked against UI scale 100% on 2560x1440 DIP.

69. **Dock as a recessed "negative" bar** (v0.5.3, Lukas: still not an outline/negative; markers pop up on the left). The column above the clock stays free (passive-point and other markers), so the bar starts right of the clock ledge (0.0996 H into the window). Open, its top is level with both panels' top molding (0.126 H); closed it is one row (0.034 H). The HUD forms the right and bottom edges (statue, its base, XP bar): no line of ours there. Our stone-and-gold molding only runs along the top and the left side. No corner diamonds or emblem; the logo sits in the footer. Fill darkens toward the top, like a recess.
70. **Weapon verdicts count damage and quality** (v0.5.3, Lukas: a white Superior Crude Bow with more damage and quality was judged SALVAGE). Mods alone gave a white weapon a score of 0. `bases.json` now carries attack-weapon base damage (`w`: phys min/max, elemental+chaos min/max, attacks per second) from Path of Building PoE2's `Data/Bases` (MIT, already credited), regenerated from the installed PoB (`scripts/extract_pob.py` accepts a source checkout or an install folder; nothing else in the data changed). `weaponDps` = base + local "Adds # to # ... Damage", quality and local "% increased Physical Damage" on physical (rounded like the tooltip), times attacks per second and local attack speed. A DPS change scores 60 x ln(new/old) (+10% DPS is about +45 life) and shows as "+ 13% more weapon DPS (10.2 vs 9.0)". PoB stores normal/magic items under their full name, so the lookup resolves the base. Not covered: crit, caster weapons (staves, wands and sceptres have no attack damage), armour/evasion/ES and quality on armour pieces, and whether the character attacks at all.

71. **Free-moving panel replaces the docked bar** (v0.6.0, Lukas: the dock options were not satisfactory; go back to the free-moving overlay with the new look, and let everyone pull it to the size they want). The overlay window is now the panel itself: stone fill, bronze rim with a gold hairline, gold corner diamonds, Marcellus labels (the 0.5.1 look). One line (36 px) or expanded (Ctrl+Shift+D or click the text). Move it by the ⋮⋮ grip; size it by the corner handle (expanded: width and height) or the right edge (one line: width). The resize follows the real cursor in the main process, so Windows scaling and the size % setting don't skew it. Saved per monitor: top-left, bottom edge, width and expanded height. In the lower half of the screen it grows upward when expanded. Blocks sit side by side when wide (min 180 px each) and stack when narrow; text clamps at 2 lines. Defaults: 720 x 176 expanded, top edge, a quarter in from the left. Removed: the traced dock (`dock.ts`, `hudShape.ts`), the old pill and card, the `dock` setting.

72. **Live passive tree from Client.txt** (v0.6.0, roadmap). PoE2 1.0 logs "Successfully allocated passive skill id: auras1, name: Aura Effect". Path of Building's tree data has each node's string id, so `tree.json` now carries `ids` (string id -> PoB node id, 5422 nodes; regenerated from the installed PoB, nothing else changed). Allocations logged after the character snapshot (PoB save or pasted code; `characterAt` is saved) are added to the character's passives, so unspent points and the next node stay right between PoB saves; older log lines are already in the snapshot. A new snapshot clears them. The refund wording is a guess ("unallocated/deallocated/refunded"): not seen in a real log yet. The log line names no character, so allocations on an alt in the same session would count too. The header tooltip says how many changes are counted.
73. **Maxroll guide passives map to PoB nodes** (v0.6.0). The same string ids are in Maxroll `.build` files (all 258 in the three fixtures map). Guide stages now carry real passive ids: "Respec N passives that are off the guide's tree" works for Maxroll guides too, and "next node" is the first guide node the character does not have (was: the guide step at the character's point count).

74. **Campaign bonuses for 1.0's six acts** (v0.6.0, roadmap; 10 said Acts 5-6 were missing). `campaign-bonuses.json` is now the 1.0 list (29 rewards: Acts 1-6), from outputlag.com's checklist (verified on 1.0, 12 Dec 2026), in our own words; facts only. One entry per reward that should log its own line; the three Act 4 tattoos count as three. Acts 5 and 6 are assumed to use zone ids `G5_`/`G6_` like Acts 1-4: not seen in a real log yet. Not checked against a real 1.0 log for Acts 4 to 6, so the count may be off by the odd reward that logs no line.

75. **Better item verdicts** (v0.7.0, the work package from 70). `bases.json` also carries weapon crit chance (`w[5]`) and armour-piece base defences (`d`: armour, evasion, energy shield; 1012 bases), from PoB (MIT). (a) Weapon DPS includes crit: base + local "+#% to Critical Hit Chance", times local "% increased Critical Hit Chance"; a crit adds +100% damage (PoE2's base bonus); crit damage bonus mods are not counted. (b) Caster weapons (wands, staves without attack damage, sceptres, foci): local "% increased Spell Damage" and "% increased Cast Speed" as one relative score ("+ 18% more spell damage and cast speed"); skill levels already counted. Only applied to those item classes, since we don't know if the character casts. (c) Armour pieces: armour, evasion and ES from the tooltip for copied items (with quality), computed for PoB items as (base + local flat) x (1 + quality + local %). Scored relatively, 25 x ln((new+10)/(old+10)) per defence, so it works at every level. This also fixes a bug: a copied ES helmet counted its full ES while the equipped PoB helmet only counted its ES mod. Still not covered: block, ward, movement penalty, global defence mods on jewellery, and which defence the build actually uses.

76. **Inventory frames without reading the screen** (v0.7.0; Lukas chose this over the brief's 4x/s screen capture, which GGG's overlay rule of "one read per manual key press" likely forbids). Setup: Settings > Mark inventory, then point at the outer top-left and bottom-right corners of the inventory grid in game and press the frames key (Ctrl+Shift+F) on each; only the cursor position is used. (v0.7.0 first asked for the corner cells' centres; Lukas pointed at the corners, as people do, and the frames came out too big and shifted, so since v0.7.1 the points are the corners.) Afterwards every Ctrl+C over the grid leaves a frame in the verdict colour; the item size (cells) comes from the picture link's w/h (Exiled Exchange 2 data, MIT), placed so its centre is nearest the cursor. A new frame replaces any it overlaps; frames clear on entering a new area outside town/hideout, since the inventory has probably changed. Ctrl+Shift+F shows or hides them (a click-through window, never focused). Assumes the PoE2 inventory is 12 x 5. Limits: items moved or sold after copying keep a stale frame until the next zone; the grid must be marked again after a resolution or UI-scale change; the marked grid belongs to one monitor. Not tested in game.

77. **Frames follow the inventory** (v0.7.2, Lukas: closing the inventory left the frames up). The key helper passes on three keys without modifiers, never logged: the inventory key (Settings, default I; since v0.7.3, Lukas uses C) toggles the frames, Esc hides them, Enter toggles a "chat open" flag so a typed "i" in chat is ignored (Esc also closes chat). A Ctrl+C over the grid shows them too. The hotkey still toggles by hand. Can drift: Enter in other dialogs flips the chat flag until the next Esc; typing "i" in a stash or vendor search box toggles the frames; a vendor or stash opening the inventory doesn't show them (Ctrl+C or the hotkey does). Moved items: copying the same item text again drops its old frame. An item moved without copying keeps a stale frame until the next zone; only a screen read could see that. Tall items are placed by where the cursor was; with the cursor in the lower half of a 2x4 item the frame can land one row low (Lukas's staves), so the Settings text says to hover the item's middle.

78. **Inventory picture + click following** (v0.8.0, Lukas chose this over a picture on every Ctrl+C, to keep one read per key press). (a) When the inventory key or the frames key opens the frames (or marking finishes), Sherpa takes one picture of the grid 300 ms later (desktopCapturer, our own windows set to opacity 0 for that moment), reduces each cell to a 6x6 colour fingerprint and drops the picture; nothing is saved. Ctrl+C never takes a picture (it already reads the clipboard). Setting "When I open my inventory... take one picture", on by default. (b) Empty cells all look alike: the biggest group of >=4 alike cells is the empty look (kept in memory for a nearly full bag; a group that differs from the known look is ignored). Threshold 10 (0-255 mean difference), measured on Lukas's two screenshots: empty 0-6, full 15+; both detected exactly. (c) With the picture, Ctrl+C places a tall item on its full cells (fixes the staves one row low); frames whose cells are now empty go; a frame on partly empty cells moves to the full spot around its cursor cell; full cells without a frame get a small grey "not checked" mark. (d) While the frames are shown, the key helper passes on left clicks (position and Ctrl only, never logged): click on a framed item picks it up, the next click in the grid puts it down (swapping with one item under it), a click outside the grid with it held removes it (stash, ground, equipped), Ctrl+click removes it (stash, vendor); closing the inventory with it held puts it back. Not followed: unframed items picked up, loot landing in the bag, right-click use; the next picture corrects these. A tooltip over the grid when the inventory opens (cursor on an item) can mark cells full. Not tested in game.

79. **Frames fixes after Lukas's 0.8.0 test** (v0.8.1). (a) His inventory key was still the default I (he uses C), so C neither hid the frames nor took the picture; the setting now sits in the Inventory frames section. (b) Knives had no size in the picture-link data and got 1x1 frames: sizes fall back to a table by item class. (c) Side-by-side tall items (green staff next to red quarterstaff) both fit "all cells full": the spot now also prefers cells with the cursor cell's background colour (corner samples, largest channel difference >= 25; red 45/3/4 vs green 4/31/4) and stays off other frames. (d) Dark green backgrounds with little art read as empty: a cell also counts as full when its corner colour is >= 15 off the empty look in one channel. (e) After each picture every frame is placed again around its Ctrl+C cell, so frames copied before the first picture move to the right spot. Checked on his screenshot: staff, quarterstaff and knife all land right. The grey diamonds mark full cells nobody has copied yet.

80. **Frames placed together** (v0.8.2, Lukas's 0.8.1 test: two red 2x2 gloves stacked in one column got one frame between them, the second Ctrl+C had deleted the first). With a picture, every Ctrl+C and every picture re-places all frames together (a few passes of "best spot given the others", overlap costs more than distance), so alike neighbours fit only one way; a frame with no full spot goes, and of two that still overlap the older goes. Cursor anchors are now fractional cell positions, updated when an item is put down by click. Held keys: Windows repeats a held key, which toggled the frames several times (diamonds with the inventory closed); the helper now passes on only the first press. The diagnostics log now lists frame spots and the cell map after each Ctrl+C and picture. Open: a 1x1 frame on the 1x3 Crone Knife in his screenshot (its computed size is 1x3; the new log should show where it comes from); quest items (Runed Girdle) get a 1x1 frame.

81. **Frames only while PoE2 is in front; empty Ctrl+C; one mark per item** (v0.8.3, Lukas's 0.8.2 test). (a) Typing C in another program toggled the frames: a PowerShell helper asks Windows four times a second which process owns the front window (`GetForegroundWindow`, never the game itself); keys and clicks only count, and frames only show, while a `PathOfExile*` process is in front. Unknown (helper failed) behaves as before. (b) Ctrl+C on an empty cell copies nothing but the game takes it as its C key and closes the inventory; Sherpa re-read the old clipboard text and re-placed that item. The helper also gives the clipboard change counter (`GetClipboardSequenceNumber`, a number, not the content): when it did not change, Sherpa reads nothing and, if the inventory key is C, toggles the frames. (c) Grey marks: one per group of touching full cells with the same background colour (one item) instead of one per cell.

82. **Inventory frames parked** (v0.9.0, Lukas: "still quite buggy ... delaying this feature"). Settings > Inventory frames is now an experimental switch, off by default; everything else of the feature stays in the code. Why it fails, from his 0.8.3 log: the empty-cell look is learned as the biggest group of alike cells, which breaks when the inventory is nearly full (his red item background was taken for "empty", so the cell map came out scattered and big items got no full spot); and two identical items (two Suede Bracers) share one text fingerprint, so only one gets a frame. To pick it up again: learn the empty look from a picture with an empty inventory (or from cells the user clicks into), and key frames by text plus spot.
83. **Main window: equipment panel and vendor search** (v0.9.0, Lukas chose the gear grid as the centrepiece, "inventory box should look identical to original grid"; sketch B with sketch C's two search versions). The 3x3 doll is replaced by the game's equipment panel layout (slot boxes measured on his 1263x967 screenshot: weapon, helmet, off hand, amulet, rings, body, gloves, belt, boots, flask and charm frames), drawn with CSS only; borders keep the red/amber/green meaning. "Weapon 2" (off hand / quiver) joined the doll. Under it one row per slot (item, what it misses); the picked row opens the slot's details. Vendor search on top: from what each slot still misses (survival stats, guide required mods, optional mods), each mod shortened to a fragment (`move.*sp`, `proj.*sk`, `cold res`, fallback: first 4 letters of the first word + first 3 of the second), joined as `"a|b|c"`. Two versions: Key upgrades (survival + required) and Levelling (plus optional mods, movement speed, life; resistances merged into `resist`). Length cut at 250 characters by whole fragments (PoE1's search limit; PoE2's is not documented). Flask and charm frames are empty decoration (no flask data in the character snapshot used here).

84. **Main window rework after Lukas's 0.9.0 test** (v0.9.1). Vendor search moved under "Before the next stage, do". The per-slot list is gone: each slot in the equipment panel now carries what it misses (large slots: the mod names; rings and amulet: "2 missing"), and only the picked slot's details show under the panel. Missing pictures: PoB stores normal and magic items under their full name ("Superior Crude Bow", "Hale Shabby Hood of the Seal"), so the picture lookup now falls back to the base inside the name. Flasks and charms show their pictures (not judged). Guide check lines lose their placeholders ("#% increased Evasion Rating" -> "Increased Evasion Rating").

85. **Crafting assistant** (v0.10.0, roadmap: "crafting assistant" from the brief; the in-game trade helper still needs Lukas's screenshot, OCR stays out). For a slot that falls short (and isn't waiting for a guide unique) and for copied Equip / Craft base items, Sherpa lists the next currency steps from the item's rarity and mod count: Normal -> Transmutation (or Alchemy for 4 mods); Magic -> Augmentation if 1 mod, then Regal; Rare -> Exalted while under 6 mods, else Chaos only if a mod is useless; corrupted -> nothing; unidentified -> Scroll of Wisdom. Magic armour, belts and jewellery missing a resistance or life get the matching Essence instead of a Regal (Insulation fire, Thawing cold, Grounding lightning, Ruin chaos: checked on two 1.0 essence lists; Body = life is assumed from the series, not checked). Quality: Armourer's Scrap (armour), Blacksmith's Whetstone (martial weapons), Arcanist's Etcher (wands, staves, sceptres) while under 20%. All currency names checked against the game's item list (icons.json). Not modelled: prefix/suffix split (normal Ctrl+C text doesn't say which mod is which), Omens, Vaal Orbs, Annulment, Fracturing; copied items get no essence hint yet.

86. **Crafting tab** (v0.10.1, Lukas picked sketch C plus a live stash panel, tiers, currency counts, a picture path and a game-style item view). Rules come from `builds/research/crafting-1.0.md` (PoE2 1.0, sources per section; unconfirmed items are not encoded). Mod data (prefix/suffix, mod level per tier, the base tags a mod rolls on) and all 82 essences come from Path of Building PoE2's `Data/ModItem.lua`, `ModItemExclusive.lua`, `Essence.lua` and `Bases` (MIT, already credited) via `scripts/extract_crafting.py` into `packages/data/generated/crafting.json`. Tiers: T1 = best like the game (1.0 guides and real copies agree); Ctrl+Alt+C headers (`{ Prefix Modifier "Hale" (Tier: 10) }`) win, otherwise the tier comes from where the value falls in the ladder of tiers that roll on that base. Live: every copied gear item becomes the crafting item; the same base and item level copied again after a change counts as one use of the previous plan's first currency. Currency counts come only from Ctrl+C on a stack ("Stack Size"), one copy per stack: no screen reading, per GGG's one-read-per-key-press rule. The planner is simple on purpose: magic -> Augment if 1 mod -> Essence (if one guarantees a wanted mod for this item class and item level, not with an existing crafted mod) else Regal -> one Exalted per wanted mod (Best budget: Sinistral/Dextral Exaltation omens) -> Exalted for the rest -> Chaos only when full and a wanted mod has no room -> quality to 20%. Not modelled: odds (PoB's weights are flattened to 1), Perfect/corrupted essences, alloys, bones (only in the tutorial), fracturing, flasks beyond a note. The item view copies the game's tooltip layout (labels left, tier badges right) in our own CSS, no game art; digits use Inter because Marcellus' old-style "10" reads as "IO".

87. **v0.10.2 fixes** (Lukas): Coach tab renamed Sherpa; Sherpa and Crafting are one big switch in the header, Ctrl+1..4 switch tabs inside the window, and "Open in Crafting" links sit on the verdict card and slot details. The budget now changes the steps themselves: Cheap leaves random slots open and never suggests Chaos Orbs; Best adds omen steps (Sinistral/Dextral Exaltation before an Exalted Orb aimed at a mod when the other side still has room, Greater Exaltation to fill two slots per orb, Whittling before a Chaos Orb). The verdict card and slot details use the same planner as the Crafting tab (the old one-line `craftSteps` stays only as the doll's fallback). Lukas OK'd `signAndEditExecutable: true`: the .exe now has the logo and the product name and version in its file details. Still unsigned (no certificate), so SmartScreen still warns.

88. **Weapon-type gate** (v0.10.3, first step of the item-priority proposal Lukas OK'd): a copied weapon that the guide stage's main skill (else the character's) can't use is never EQUIP, whatever its DPS; the verdict falls through to sell/salvage with "Lightning Arrow needs a bow: it can't use this crossbow". Weapon types per skill come from PoB PoE2 `Data/Skills/act_*.lua` (`weaponTypes`, MIT, already credited) via `scripts/extract_skill_weapons.py` into `packages/data/generated/skill-weapons.json`. Skills whose list includes "None" (warcries and the like) and spells (no list) don't gate. Only weapons are checked; off-hands (quiver needs a bow, shield or focus needs a free hand) and the other priority steps (requirements, survival floor, guide mods first) are still to do.

89. **Off-hand gate** (v0.10.4, Lukas): a quiver needs a bow, a shield or focus needs a one-handed main hand. The main hand is what the main skill needs (from item 88), else the equipped or guide Weapon 1. Not handled: two-handed-plus-shield exceptions (Giant's Blood style).

90. **Guide bases** (v0.10.5, Lukas OK'd the proposal). The guide's defence type for a slot comes from its base there, else from the mix of its armour pieces. With a guide type, defences are compared as one weighted total (guide type x1, other types x0.5: they still mitigate hits); per type, swapping evasion for armour scored as losing all evasion (~700 life). The guide's exact base gets +6 (about one good mod, "+ guide base"), same defence type +3. Great mods on another base still win and the card says "Not the guide's base (armour instead of evasion), but its mods outweigh that". Attribute requirements ("40 (augmented) Str") are parsed; when the character (PoB Str/Dex/Int stats, minus what the swapped-out item gave) is short, the verdict is "UPGRADE LATER" with "needs 40 strength, you'd have 22". Weights are fixed numbers, no setting; tune from real copies.

91. **Verdict refinements** (v0.10.6, from Lukas's chest and glove examples at level 8). (1) "Adds # to # <element> damage to Attacks" on non-weapons counts for attack builds as more damage per hit against the equipped weapon's average hit (DPS / base attack speed, a little low because crit and speed mods stay in), scored like weapon DPS and listed ("loses 1–2 cold damage to attacks (~11% less per hit)"). (2) Defences count against the character's total (PoB's Armour/Evasion/EnergyShield stats, else the sum of equipped armour pieces) plus a floor of 15 x level, replacing the per-item log that made 19 evasion worth ~100 life at level 8; the guide-type weighting from item 90 stays (off-type x0.5). (3) The verdict applies the campaign resistance penalty for the act from Client.txt, like the ranking panel (`campaignResShift` in rank.ts); when the PoB code doesn't say which penalty it used, no cap notes and every resistance point counts. (4) Life regeneration, life per hit, life and mana per kill, thorns and item rarity are small stat keys with small weights, listed when they differ. Re-run of the two examples: Rage Wrap vs Fur Plate keeps the Fur Plate; Bramble Mitts vs Glyph Paw now keeps Glyph Paw.

**v0.3.0 verified here (Windows 11, 2560x1440)**: 70/70 tests, typecheck clean, `pnpm dist:win` → `Exile-Sherpa-0.3.0-win-x64.zip` (154 MB). The unzipped exe starts with 0 console errors (demo and first run); the overlay draws transparent and on top of other windows on the real desktop. Not tested: the overlay over the game itself, dragging with a real mouse, multi-monitor.

## Future work packages

- ~~Weapon verdicts, next steps~~: done in v0.7.0 (75).

## Untested

- **Anything on Windows**: double-click start, the global shortcut, always-on-top over the game (needs windowed fullscreen), the Client.txt default paths, the `%APPDATA%` save path, opening links in the browser, high-DPI scaling.
- **Real PoB codes** from Path of Building PoE2 1.0 or from Maxroll exports (fixtures are synthetic, see 22). In particular, whether PoB2 writes `PlayerStat` totals into exported codes. If it doesn't, tier 1 is silent.
- **Real 1.0 Client.txt lines** and **real 1.0 Ctrl+C item text**.
- **poe.ninja from the app**: this container's network blocks poe.ninja. The client is unit-tested with recorded response shapes, and the shapes were checked with a web fetch on 13 Dec. The app ran with no prices ("Prices: none yet").
- **Trade search links** opening with filters applied (see 18).
- pobb.in or pastebin links instead of raw codes: not supported. Paste the code itself.

## Test checklist for v0.4

1. Start the new zip. The getting-started checklist shows; step 2 is ticked if PoB has saved builds.
2. In step 3, pick your build (for example `ranger_1.0`). **Expect**: "Following it" and your character in the header.
3. In PoB: re-import, switch level Auto off, set the resistance penalty to your act, Ctrl+S. **Expect**: Sherpa updates within ~2 s with a blue "Character updated" bar.
4. Hover a doll tile: the item tooltip shows.
5. In game: Ctrl+Shift+D opens and closes the card without tabbing out. Ctrl+Shift+G, then Ctrl+C on each equipped item, then Ctrl+Shift+G again. **Expect**: the overlay shows "GEAR CHECK", the doll tiles show "Ctrl+C".
6. Settings → Overlay size: try 125% and check it is readable and not cut off.

## Test checklist for your PC (v0.2, kept for reference)

1. Unzip `Exile-Sherpa-0.2.0-win-x64.zip` to a folder (for example `C:\Games\Exile Sherpa`). Double-click `Exile Sherpa.exe`. If SmartScreen appears, choose More info, then Run anyway. **Expect**: a small dark window, "Exile Sherpa", the "To get started" box, and the not-affiliated footer.
2. Click **Load demo data**. **Expect**: a green EQUIP card for "Storm Spiral", 3 activities (Ascendancy trial first) and 3 gear slots (Ring 2 first). This confirms the packaged app works before you add your own data.
3. Press **Ctrl+Shift+S** twice: the window hides and comes back. In the game, check that the shortcut does nothing else. If it clashes, change it in Settings.
4. **Settings**: check that the league reads "Conquerors of Wraeclast" and the Client.txt line is green ("Found: ..."). If not, click Browse... and pick `...\Path of Exile 2\logs\Client.txt`. Click **Refresh prices now**: within a few seconds the line should read "N from poe.ninja, 0 min old".
5. **Guide**: click Clear guide. In Path of Building (PoE2), open your Maxroll guide's first stage, go to Import/Export Build, Generate, Copy. **Expect**: the "Path of Building code copied" bar. Type a label, click **Add as guide stage**. Repeat for every stage. Check that each stage's level looks right and fix any that don't (Maxroll stages don't always map to levels).
6. Import your own character in PoB, copy its code, click **Use as character**. **Expect**: on Coach, your class and level, the right stage picked, and both panels filled. Note whether the panels match what you'd have picked yourself (the brief's "done" test), and note anything that looks wrong.
7. Click an **open trade search** link. **Expect**: your browser opens the PoE2 trade site with the slot's category and stat filters already set. If the search is empty or has no filters, tell me: the `?q=` format needs changing (assumption 18).
8. Log into the game (windowed fullscreen). Level up or enter a zone, then go to town or your hideout. **Expect**: on entering town, a blue "refresh your character" hint. After a level-up, the level shows "N (code: M)".
9. In game, hover 5 to 10 items and press **Ctrl+C**: a rare that should be an upgrade, a junk rare, a unique, a stack of currency, an unidentified base. **Expect**: a verdict card each time, within half a second. Note any wrong verdict or misread mod.
10. Close and restart the app. **Expect**: guide, character and settings are still there.
11. Turn on **Offline mode**, restart, and check that everything still works (prices come from the cache).
12. Send me: your stage PoB codes and character code, the items you copied (paste them into one text file), the last ~200 lines of Client.txt, and a screenshot of the Coach page. Then the fixtures can be swapped for real data and the 1.0 assumptions above (10, 12, 13, 15, 18) confirmed.

## How it was verified here

- `pnpm test`: 61 passed (Vitest 5.1.2).
- `pnpm typecheck`: TypeScript 5.9.3, strict, no errors in all three packages.
- `SHERPA_DEMO=1 SHERPA_SCREENSHOT=... xvfb-run electron --no-sandbox .`: 0 console errors, screenshot checked.
- The packaged `resources/app.asar` from the Windows build was started with Linux Electron: it shows the first-run screen with 0 console errors.
- Clipboard self-test (`SHERPA_SELFTEST_CLIPBOARD=1`): two PoB codes and an item are written to the real X11 clipboard. The watcher picked up all three and the window showed the verdict card and both panels.

## Versions

Electron 45.7.0, electron-builder 26.18.0, React 19.3, Vite 8.4, esbuild 0.28, Vitest 5.1.2, TypeScript 5.9.3, pnpm 10.28, Node 22.
Data: Path of Building PoE2 (master, cloned 14 Dec 2026, tree 1_0), Exiled Exchange 2 (master, 14 Dec 2026).
