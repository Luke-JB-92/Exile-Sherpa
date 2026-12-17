# Developing Exile's Augury

## Setup

Needs Node 22+ and pnpm 10 (the version is pinned in `package.json`).

```sh
pnpm install
pnpm test        # all Vitest suites: core logic, data, app engine, end-to-end
pnpm typecheck   # tsc for core, data and desktop
pnpm build       # apps/desktop/dist
pnpm --filter @exile-sherpa/desktop start
pnpm dist:win    # installer (Setup .exe) and portable zip in apps/desktop/release
```

Run one test file with `pnpm vitest run packages/core/test/rank.test.ts`, or one test by name with `pnpm vitest run -t "picks the stage"`.

## Environment variables

| Variable | Effect |
| --- | --- |
| `SHERPA_DEMO=1` | Start with demo data (guide, character, a copied ring) |
| `SHERPA_USER_DATA=<dir>` | Use a separate settings folder |
| `SHERPA_SCREENSHOT=<file.png>` | Capture the window and exit; exit code 2 if the page logged errors |
| `SHERPA_TAB=guide\|settings\|overlay` | Open on that tab; `overlay` draws the overlay card in the main window |

`SHERPA_DEMO=1 SHERPA_SCREENSHOT=out.png` is the quickest way to check a UI change.

## Layout

Data flows one way: `data` and `core` are pure, `apps/desktop` owns all I/O.

| Path | Contents |
| --- | --- |
| `packages/core` | No I/O: PoB and Maxroll decoding, Ctrl+C item parser, Client.txt parser, gap ranking, gear doll, item verdicts, flask and charm judge, crafting planner, trade links |
| `packages/data` | Game data generated from Path of Building and Exiled Exchange 2, the campaign bonus list, and the poe.ninja client |
| `apps/desktop/src/main` | Electron: `engine.ts` is the whole app state machine (Electron-free and unit-tested); `main.ts` wires windows, clipboard, Client.txt, PoB file watcher and shortcuts |
| `apps/desktop/src/renderer` | React: main window (`App.tsx`), Crafting tab, overlay |
| `scripts` | Data extraction (`extract_*.py`, `trade_stats.py`, `item_icons.py`) and test fixtures |
| `test` | End-to-end tests |
| `docs` | `BUILD_NOTES.md` (every design decision, numbered), research, UI spec |

Mod text is normalised to a template (numbers become `#`), and templates are the join key across the app: item comparison, trade stat ids and guide targets.

The main window and overlay talk to the main process over one channel pair: `sherpa:state` pushes the full `ViewState`, and `sherpa:cmd` carries a `SherpaCommand`. A new feature usually means a field in `ViewState` or a command in `apps/desktop/src/shared/types.ts`, handled in `engine.ts` and drawn in the renderer.

## Regenerating game data

The files in `packages/data/generated/` come from local checkouts of the MIT-licensed sources:

Path of Building PoE2 feeds `extract_pob.py`, `extract_gems.py`, `extract_crafting.py` and `extract_skill_weapons.py`; a source checkout or an installed PoB both work. Exiled Exchange 2 feeds `trade_stats.py` and `item_icons.py`. Each script takes the source path and the output path:

```sh
python scripts/extract_pob.py <PathOfBuilding-PoE2> <output>
```

The first lines of each script show exactly which files it reads.

## Checking mod weights against Path of Building

`pnpm pob:check` (Windows) runs your installed Path of Building PoE2 without its window (Python 3 needed) on every build saved in `Documents\Path of Building (PoE2)\Builds` (or `POB_BUILDS=<folder>`). It tries each craftable mod at its top roll on a ring and fails when a weight in `packages/core/src/modRules.ts` is far from what PoB measures. Report: `tools/pob-check/.user/report.md`. Not part of `pnpm test`.

## Ground rules

These keep the app within GGG's third-party rules and the licence. They aren't up for change in a pull request:

- **Read-only:** no input sent to the game, no reading game memory or game files (only `Client.txt` and the clipboard), no GGG API, no scraping of guide sites.
- **Clipboard:** read once per manual key press (GGG's overlay rule).
- **Not official:** nothing may suggest the app is official. The "not affiliated" notice stays in the main window and in Settings > About.
- **Licences:** no code copied from GPL/AGPL projects or projects with an unclear licence. MIT data is fine when credited in `THIRD_PARTY_NOTICES.md`.
- **Fixtures:** test fixtures are synthetic. Real guide exports belong to their authors and stay out of the repo (`packages/core/test/fixtures/maxroll/` is gitignored; its test skips without them).
