# Exile Sherpa

A small, read-only desktop coach for Path of Exile 2. It compares your character
with the guide you follow (Maxroll build planner `.build` files, or Path of
Building codes, one per guide stage) and ranks two things:

- **Next best activity** (ascendancy trial, missing gems, gem levels, passives, next stage)
- **Next best gear slot**, with how to fix it (poe.ninja price or a prepared trade search)

From v0.2 it also gives a verdict (Equip / Sell / Craft base / Salvage) for any
item you copy in game with Ctrl+C.

From v0.3 the main window shows a gear doll (each slot red / gold / green
against the guide), and an optional in-game overlay (a small click-through pill
and card, toggled with Ctrl+Shift+S) shows the next step, best upgrade and the
last copied item. Use windowed fullscreen in game.

From v0.4 Sherpa can follow your saved Path of Building build (save in PoB and
the character updates), a gear check (Ctrl+Shift+G, then Ctrl+C each equipped
item) updates the doll without PoB, and Ctrl+Shift+D opens the overlay card
from the game.

**Fan-made, not affiliated with or endorsed by Grinding Gear Games.** It reads
only the clipboard and the game's `Client.txt` log: no game memory, no game
files, no automated input, no GGG API.

## Layout

| Path | Contents |
| --- | --- |
| `packages/core` | Pure logic: PoB code decoding and XML parsing, Ctrl+C item parser, Client.txt line parser, gap detector, ranker, item verdicts, trade links. No I/O. |
| `packages/data` | Game data extracted from Path of Building (tree 1_0 ascendancies, item bases), trade stat ids, campaign bonuses, poe.ninja client with cache. |
| `apps/desktop` | Electron main process (clipboard watcher, Client.txt tail, global shortcut, persistence) and React UI. |
| `scripts` | Data extraction (`extract_pob.py`, `trade_stats.py`) and fixture generation (`make-fixtures.mjs`). |

## Develop

```sh
pnpm install
pnpm test                 # Vitest: core, data, desktop engine, end-to-end
pnpm typecheck
pnpm --filter @exile-sherpa/desktop build
pnpm --filter @exile-sherpa/desktop start
pnpm dist:win             # Windows zip in apps/desktop/release (no signing, no Wine)
```

Useful environment variables for the desktop app: `SHERPA_DEMO=1` (load demo
data), `SHERPA_USER_DATA=<dir>` (separate settings folder),
`SHERPA_SCREENSHOT=<file.png>` (capture the window and exit; exit code 2 if the
renderer logged errors), `SHERPA_TAB=guide|settings`.

## Licence

AGPL-3.0-or-later (see `LICENSE`), as the project brief recommends so that the
POE2_HTC crafting engine can be added later. Third-party data and libraries:
`THIRD_PARTY_NOTICES.md`.
