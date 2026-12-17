# Exile Sherpa (now Exile's Augury): handover to the local build thread

> Historical handover note from December 2026 (project start). File paths in it refer to the original project folder, not this repo; the current notes are in `docs/BUILD_NOTES.md`.

Date: 14 Dec 2026. Owner: Lukas. This file covers the cloud thread's work so far (v0.2.0, the logo and the layout redesign) and what the local thread should do next on Lukas's Windows PC.

## 1. What Exile Sherpa is

Exile Sherpa is a read-only desktop coach for Path of Exile 2. It compares your character (a Path of Building code) with a guide (one PoB code per stage). It ranks what to do next: activities and gear slots. It also judges items you copy in game with Ctrl+C (EQUIP, SELL, SALVAGE or CRAFT).

**Hard rules from Lukas. Do not break them:**
- Read-only:
  - No automated mouse or keyboard input.
  - No reading game memory or game files. Client.txt and the clipboard are allowed.
  - No GGG API.
  - No scraping maxroll.gg.
- Don't copy code under GPL/AGPL or with an unclear licence. MIT data is fine if it's credited.
- Never present the app as official. Keep the notice "Not affiliated with or endorsed by Grinding Gear Games" in the app's footer and in Settings > About.
- Licence: AGPL-3.0-or-later.
- When Lukas asks for an unattended run: don't stop to ask. Pick the most reasonable option, note it in BUILD_NOTES.md and keep going.

## 2. Where things are (project files)

| File | What it is |
|---|---|
| `builds/v0.2.0/Exile-Sherpa-0.2.0-source.zip` | **Start here.** The full repo with `.git` (4 commits, the last one adds the logo). It has no `node_modules`, `dist` or `release`. |
| `builds/v0.2.0/Exile-Sherpa-0.2.0-win-x64.zip` | Unsigned Windows build of v0.2.0, logo included. Unzip it and run `Exile Sherpa.exe`. |
| `builds/v0.2.0/BUILD_NOTES.md` | 24 assumptions, what's untested, and the 12-step test checklist for the PC. Read it. |
| `builds/v0.2.0/screenshot-main-window.png` | Current UI (the old list-style layout). |
| `builds/logo/` | Logo options A, B and C as SVG plus a comparison sheet. **Option A (Summit Trail) is the one in use.** |
| `builds/design/layout-D-reference.dc.html` | Source of the chosen redesign (layout D). Its markup and logic are the spec for the new UI. |
| `builds/test-data/minion-army-spirit-walker/` | Lukas's real guide: 5 Maxroll `.build` stage files plus a planner screenshot (section 7a). |
| `builds/design/overlay-text-check.png` | How the overlay handles short and long text. |
| Canvas artifact "Exile Sherpa layout options" | https://claude.ai/artifact/9sU3din7VkAzdXDBfMmzrJ . Boards D (chosen), A, B and C. Each board is clickable (Play). |

There is **no GitHub repo yet**. The plan is to create one after the PC test passes.

## 3. Stack and repo layout

- **Tooling:** pnpm 10.28 workspaces, Node 22, TypeScript 5.9 (strict), Vitest 5.1.
- **App:** Electron 45.7, React 19, Vite 8 for the renderer, esbuild for main and preload.
- **Packaging:** electron-builder 26 (target `zip`, x64, `signAndEditExecutable: true` since v0.10.2 for the exe icon; no certificate, so unsigned).
- **Libraries:** fflate (zlib for PoB codes) and fast-xml-parser.

```
packages/core/src     types, mods, pob (decode), itemText (Ctrl+C parser), guide, clientLog,
                      trade (trade2 ?q= links), rank (tiers and scores), verdict
packages/data         index.ts, ninja.ts (poe.ninja client), generated/*.json
                      (tree, bases, trade-stats, campaign-bonuses)
apps/desktop          main/{main,engine,logTail}.ts, preload, renderer/{App.tsx,styles.css},
                      shared/types.ts, demo/ fixtures, branding/ (logo.svg + options),
                      build-resources/ (icons), build.mjs
scripts/              extract_pob.py, trade_stats.py, make-fixtures.mjs, render-logo.cjs
test/                 Vitest suites incl. the end-to-end test (61 tests)
```

**Electron note:** in Electron 45, `clipboard.readText()` returns a Promise. The clipboard watcher already awaits it.

## 4. Build and run locally (Windows, PowerShell)

```powershell
# once
winget install OpenJS.NodeJS.LTS        # Node 22.x
corepack enable                          # gives pnpm 10.28 from packageManager
# unzip the source zip, e.g. to C:\dev\exile-sherpa, then:
cd C:\dev\exile-sherpa
pnpm install
pnpm test                 # expect 61/61 passing
pnpm typecheck            # expect no errors
pnpm build                # builds apps/desktop/dist
pnpm --filter @exile-sherpa/desktop start   # runs the app from source
pnpm dist:win             # makes apps/desktop/release/Exile-Sherpa-0.2.0-win-x64.zip
```

Notes:
- **Building on Windows** means electron-builder no longer needs `signAndEditExecutable: false` to avoid Wine. Turning it on would give the .exe the logo icon in Explorer. It's still unsigned, so SmartScreen will still warn. Ask Lukas before changing it, because his brief said no executable editing.
- **Logo changes:** run `node scripts/render-logo.cjs apps/desktop/branding/logo.svg apps/desktop/build-resources`. Run it from `apps/desktop` or set NODE_PATH, because @resvg/resvg-js is installed in `apps/desktop`. Then copy `icon-512.png` to `icon.png`.
- **Demo:** the in-app **Load demo data** button runs the full flow with synthetic data (a level 58 Lightning Arrow Deadeye).

## 4a. Tools to install on the PC, and Claude skills to use

**Install before starting** (all free; winget ids in brackets):
| Tool | Why | Required? |
|---|---|---|
| Node.js 22 LTS (`OpenJS.NodeJS.LTS`) | Runs pnpm, Vite, Vitest and electron-builder | Yes |
| pnpm 10.28 via `corepack enable` | Workspace package manager, pinned in package.json | Yes |
| Git (`Git.Git`) | The source zip has the git history, and you commit to it | Yes |
| Path of Building Community for PoE2 | Makes real PoB codes for the character, and for guide stages when PoB is the source | Yes, for testing |
| Path of Exile 2 (Steam or standalone) | Real Client.txt and Ctrl+C item texts | Yes, for testing |
| Python 3.12 (`Python.Python.3.12`) | Only for re-running `scripts/extract_pob.py` and `scripts/trade_stats.py`, which regenerate the data JSON | Only when data needs regenerating |
| GitHub CLI (`GitHub.cli`) | Creates the private repo once Lukas approves | Later |
| VS Code (`Microsoft.VisualStudioCode`) | Optional editor | Optional |

Everything else installs with `pnpm install`: Electron 45, electron-builder, Vite, Vitest, TypeScript and @resvg/resvg-js. electron-builder downloads Electron's Windows zip on the first `pnpm dist:win`, which needs internet access.

**Claude setup: install first, in this order.** This follows the recommendations of the "Find dev tools for Claude desktop" thread (source: https://code.claude.com/docs/en/desktop).
1. **CLAUDE.md through `/init`.** Every session learns the monorepo layout, the pnpm and Vitest commands, Lukas's rules (section 1) and the design direction. *Setup:* unzip the source, open the folder in the desktop app's Code tab and run `/init`. Then paste section 1 and the layout D rules from this file into CLAUDE.md.
2. **GitHub through the `gh` CLI.** Covers pull requests, watching CI, and a GitHub Actions Windows runner for real Windows builds. *Setup:* install GitHub CLI (`winget install GitHub.cli`) and run `gh auth login`. Create the private repo and push the existing history only after Lukas approves.
3. **Browser pane preview.** The fastest loop for the layout D work: Claude starts the Vite dev server for the renderer and checks its own UI changes. *Setup:* ask "preview the app", and point `.claude/launch.json` at the renderer dev command, with the Electron bridge stubbed by the demo data.
4. **Computer use (Windows).** Drives the real Electron window: always-on-top, Ctrl+Shift+S, the clipboard bar, and dragging the overlay and its click-through. *Setup:* Settings > Capabilities > Enable computer use. **Limit:** only the Exile Sherpa windows. Claude must never click or type into PoE2 itself (read-only rule); Lukas does the in-game steps.

**After that:**
5. **Playwright**, the plugin plus Playwright's Electron support. End-to-end tests that launch the packaged app and click through it, also on the Windows CI runner. *Setup:* + > Plugins > "playwright", then `pnpm --filter @exile-sherpa/desktop add -D @playwright/test`.
6. **frontend-design plugin** (Anthropic), plus the installed skills `high-end-visual-design` and `motion-framer`. The Design plugin adds design critique and accessibility review. *Setup:* + > Plugins, search for each one.
7. **Context7 connector.** Current docs for Electron 45, electron-builder, Vite and React; Electron's clipboard API changed recently, for example. *Setup:* claude.ai Settings > Connectors > add Context7.
8. **`/code-review` and `/security-review`** (built in). Run them before each version bump and merge. The security review matters because of the clipboard and Client.txt parsing and Electron IPC. The **`run`** skill launches the app to confirm a change in the real window, and **`simplify`** cleans up after big UI steps.

Skip the Figma connector unless design work moves to Figma.

## 5. First job: run the PC test checklist

Work through the 12 steps in BUILD_NOTES.md ("Test checklist for your PC") with Lukas. These items were never checked against real 1.0 data, because all fixtures are synthetic:
- **PoB codes:** do real PoB-PoE2 codes include the `PlayerStat` totals? The verdict code also needs the `*ResistOverCap` stats.
- **Client.txt:** check the 1.0 line formats (level-up, area generated, reward received, skill points) and the town/hideout detection (area id contains "town" or "hideout").
- **Trade links:** does trade2 accept the `?q=` search links? Check that filters arrive filled in.
- **Campaign bonuses:** the list covers Acts 1 to 4 only (0.x data). Acts 5 and 6 and any 1.0 changes are missing.
- **Shortcut:** does Ctrl+Shift+S clash with anything in game or in Exiled Exchange 2?
- **poe.ninja:** prices are in divine and get converted to exalted. Check the default league name, "Conquerors of Wraeclast".

When Lukas has real PoB codes, a character code, copied item texts and Client.txt lines, replace the fixtures with them and confirm or fix BUILD_NOTES assumptions 10, 12, 13, 15 and 18.

## 6. Second job: build the new UI (layout D)

Lukas rejected the current list-style UI ("should not look like a long list"). The desktop app is the main product, and the overlay is a **supporting add-on**. The chosen design is **board D** on the canvas, which combines B with parts of A. `builds/design/layout-D-reference.dc.html` holds the exact markup, colours and logic.

**Main window (about 1016×836 in the mock):**
1. **Header:** logo mark (Summit Trail SVG, 28 px), "Exile Sherpa" in Marcellus in gold `#e0b866`, and on the right the character summary ("Level 58 Deadeye · Lightning Arrow").
2. **Stage path:** guide stages as connected dots. Done stages are filled gold with a ✓. The current stage has a gold ring and a "You: Lv 58 of 65" line. Future stages are grey.
3. **Left: "Your gear vs the guide".** A 3×3 grid of clickable slot tiles, a paper-doll of gear. Order: Helmet, Amulet, Weapon / Body, Ring 1, Ring 2 / Gloves, Belt, Boots. Border colours:
   - red `#ef8a80` for a survival gap (tier 1)
   - green `#7ccf80` for missing guide mods or a guide unique
   - grey `#5a5f69` for on target
   - gold for the selected tile

   A legend sits below the grid.
4. **Right, top: slot detail.** Slot name and state, current item and guide item, progress bars (for example "Cold resistance 61 / 75%" or "Movement speed 10 / 30%"), a trade search button (or "Buy Headhunter ~3900 ex"), and "or craft on your <base>".
5. **Right, bottom: "Before the next stage, do".** Three small cards with a tier tag: PERMANENT (orange `#e9b872`) or CORE BUILD (blue `#6fb3dc`).
6. **Bottom strip: "From your inventory"**, taken from layout A. It shows the verdict card for the last item copied with Ctrl+C: a coloured kind chip (EQUIP green, SALVAGE grey, SELL yellow, CRAFT blue), a title and plus/minus lines. **Selecting a verdict also selects its slot on the doll.**
7. **Footer:** the not-affiliated notice.

Colours: background `#0b0d10` and `#14161a`, panels `#181a1f` and `#1c1f25`, borders `#2c313b`, text `#ece7da`, muted text `#9a9ca3`. Fonts: Inter for the UI, Marcellus for the brand.

**Overlay add-on (in game):**
- **Window:** a separate frameless, transparent, always-on-top window. Click-through everywhere except the pill and card. Use `setIgnoreMouseEvents(true, { forward: true })` and switch it off while the pointer is over the pill. It only shows text from the app, so it stays read-only.
- **Moving it:** freely movable anywhere on screen by its ⋮⋮ grip. Remember the position per monitor and offer "Reset position". Ctrl+Shift+S shows or hides it.
- **Pill (one line, 28 px tall):** grip, 16 px logo mark, red gap-count chip ("2 gaps") and the next step. The pill is 260 px wide. Long next steps end in "…" and the full text shows on hover. Don't put a "Next:" prefix in front of the step.
- **Card (optional, under the pill):** a header with the 14 px logo mark and "Exile Sherpa". **No "fan-made" tag:** Lukas asked for it to be removed. The not-affiliated notice stays in the main app. Below the header come the sections UPGRADE, DO NEXT and LAST ITEM. Each has a small gold label; the text is 11.5 px with 1.35 line height and wraps to at most 2 lines, then ends in "…". `overflow-wrap: anywhere` handles long item names. Overflow shows as "+N more … in the app". The card must never grow down over the game.
- The overlay was built as an add-on, not as a version 0.3 "overlay frames" feature. Keep it small and leave OCR out.

## 7. Guides as a data source (decided)

Maxroll build guides are detailed enough to drive the app's stages. They have level-gated variants (Lv 1+, 50+, 70+, 90+), a gem order per act, per-stage gear priorities, story rewards and a planner link. **The app must not scrape them.** Instead:
1. Lukas opens the guide's planner or PoB.
2. He exports each variant as a PoB code.
3. The app imports each code as a stage. This flow already exists in the Guide tab.

Maxroll's gear advice is prose without numbers, so the numeric targets come from the PoB items.


## 7a. Maxroll `.build` importer (added 14 Dec, Lukas approved)

Lukas exports a guide from Maxroll's in-game Build Planner as **one `.build` file per stage**. This is the guide input he will actually use. The files are JSON, not PoB, and he saves and imports them himself, so this doesn't count as scraping.

**Real fixtures:** `builds/test-data/minion-army-spirit-walker/`. There are 5 stages of Minion Army Spirit Walker (ascendancy `Huntress2`, author helmbreaker, planner link inside), plus `planner-screenshot.png`:

| File | Stage starts at | Passives / skills / slot entries | Uniques |
|---|---|---|---|
| 1-campaign-crossbow.build | Lv 1 (steps at 2, 8, 13, 20) | 41 / 17 / 13 | none |
| 2-campaign-minions-lv22.build | Lv 20 (steps to 50) | 101 / 48 / 17 | Enfolding Dawn, Trenchtimbre |
| 3-early-mapping.build | Lv 55 (gear from 60) | 116 / 11 / 17 | Tyranny's Grip, Trenchtimbre |
| 4-mid-ci.build | Lv 90 | 133 / 11 / 17 | + Evergrasping Ring, Nascent Hope |
| 5-late.build | Lv 95 (steps at 96) | 133 / 22 / 32 | + Blood of the Warrior, Kalandra's Touch, Rite of Passage |

**Format (top level):** `name`, `author`, `link` (maxroll planner URL), `description` (markup), `ascendancy` (an internal id, e.g. `Huntress2` = Spirit Walker), `passives[]`, `skills[]`, `inventory_slots[]`.
- **`passives[]`:** `{ id, level_interval: [from, to], additional_text? }`.
  - `id` is a string node id such as `attributes37` or `companions55`, not PoB's numeric id.
  - The order and the "Allocation Step #N" text give the allocation order.
- **`skills[]`:** `{ id, level_interval, additional_text?, support_skills: [{ id, level_interval }] }`.
  - `id` is a metadata path, e.g. `Metadata/Items/Gem/SkillGemWildProtector` or `Metadata/Items/Gems/SupportGemLoyalty`. Note that both `Gem/` and `Gems/` occur.
  - To get a name, strip the prefix and `SkillGem` or `SupportGem`, then map it with gem data. Watch for suffixes like `Two` and `Three` (`SupportGemRageThree` = Rage III).
- **`inventory_slots[]`:** `{ inventory_id, slot_x, slot_y, unique_name?, level_interval, additional_text }`.
  - `inventory_id` values: `Helm1`, `BodyArmour1`, `Gloves1`, `Boots1`, `Belt1`, `Amulet1`, `Ring1`, `Ring2`, `Weapon1`, `Offhand1` (weapon set 1), `Weapon2`, `Offhand2` (weapon set 2), `Flask1` (slot_x 0 = life, 1 = mana), and `Trinket1` (charms, by slot_x).
  - **The same slot can appear several times in one stage with different level intervals.** That is progression inside the stage, and late.build has 32 entries. Pick the entry whose interval contains the character's level.
  - `additional_text` uses Maxroll markup:
    - `<b>{…}` bold, `<m>{…}` heading, `<s>{…}` small, `<i>{…}` italic, `<rgb(r, g, b)>{…}` colour; lines end in `\r\n`.
    - The first line is the base type, sometimes with "(Int Base)" and similar.
    - Then a "Stat Priority" block with an optional `Required:` numbered list and an `Optional:` numbered list. Some slots have one unlabelled list; treat that as Required.
    - An optional "Notes" block follows.
    - Stat lines are trade-style templates ("# to maximum Life", "Pseudo +#% total Resistance", "#% increased Movement Speed", "1 to Level of all Minion Skills") with no target numbers.

**What there is not:** no item mods, no stat totals, no resist or life numbers, no PoB code.

**Mapping into the app (coordinator suggestion, agreed):**
1. **Stages:** one stage per file. The stage level is the minimum `level_interval[0]` across the file (1, 20, 55, 90, 95). Inside a stage, filter every list by the character's level.
2. **Gems and passives drive the gap checks:**
   - missing active gems and supports for the main skill
   - ascendancy points
   - the next passives in allocation order

   The next passive goes to "Before the next stage, do", e.g. "Next node: Bond of the Cat".
3. **Slot stat priorities feed the gear doll and the item verdicts.** A slot is green ("guide mods missing") when the equipped item lacks a Required stat, and a copied item is EQUIP when it adds Required stats over the current item. Map the templates to trade stat ids with the existing `trade-stats.json`; "Pseudo" lines map to pseudo stats. A `unique_name` makes that unique the target. Its price comes from poe.ninja, as before.
4. **Resist and life targets come from the character, not the guide:** resists capped at 75% from the endgame stages on, life or ES not lower than the previous character snapshot. Make the thresholds settings.
5. Keep the PoB import as a second guide source, because it carries real numbers when someone has one.

**Open question:** the passive ids (`attributes37`) need a lookup to names and positions. `packages/data/generated/tree.json` holds only notables, classes and ascendancies, with PoB's numeric ids. Check whether PoB-PoE2's tree data carries these string ids (MIT, preferred). If it doesn't, find another source with a clear licence, or show the raw id cleaned up as a fallback ("Attributes", "Companions"). Map `Huntress2` and the other ascendancy ids the same way.

**Tests to add:** parse all 5 fixtures. Then, for a character at levels 10, 30, 60, 92 and 97, check that the right stage and in-stage entries are picked. Check the markup stripping and the Required/Optional split against the Early Mapping helmet ("1 to Level of all Minion Skills", "Pseudo +#% total Resistance", ...).

## 8. Suggested order for the local thread

1. Install the tools in section 4a, then unzip the source, install, test, build and run, and confirm 61/61 tests pass on Windows.
2. Run the PC checklist with Lukas, collect his real data, and fix the 1.0 assumptions.
2a. Build the `.build` importer (section 7a) against the 5 real fixtures and make it the default guide source in the Guide tab (drop or pick several files at once).
3. Build the layout D main window in `apps/desktop/renderer`. It reuses the existing engine output; the doll needs one entry per slot.
4. Add the overlay window with drag, saved position, click-through, the wrapping rules above and the logo.
5. Bump to v0.3.0, update BUILD_NOTES.md and the README, run `pnpm dist:win`, and test the packaged zip.
6. After Lukas approves, create the private GitHub repo and push the history.
