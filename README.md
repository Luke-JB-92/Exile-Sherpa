# Exile Sherpa

A read-only desktop coach for **Path of Exile 2**. You load the guide you follow, and Sherpa compares your character with it. It tells you what to do next, which gear slot to fix first and what to do with any item you copy in game.

![The in-game overlay: a town reminder, a fresh item verdict and the next two steps](docs/img/overlay.png)

*The optional overlay, with demo data.*

> This product isn't affiliated with or endorsed by Grinding Gear Games in any way. Path of Exile is a trademark of Grinding Gear Games.

## What it does

- **Follows your guide.** Import a guide as Maxroll planner `.build` exports (one file per stage) or Path of Building codes. Sherpa picks the stage that fits your level and shows the path from one stage to the next.
- **Ranks what to do next.** It covers missing resistances and life, missed permanent bonuses (ascendancy trials, side quests), missing skill and support gems, gem levels and passives. The most urgent comes first, with a short line on how to fix it.
- **Shows your gear against the guide.** A gear doll marks each slot as a survival gap, missing guide mods, or on target. For each slot you get a poe.ninja price or a prepared trade search.
- **Checks items you copy.** Hover an item in game and press Ctrl+C. Sherpa answers **EQUIP**, **SELL**, **CRAFT BASE**, **SALVAGE** or **KEEP**, with the reasons. It looks at what the guide wants in that slot, the resistance caps, your weapon type and your other skills. It also recognises good bases to craft on. Flasks and charms are judged on their own numbers (recovery, uses, charm type).
- **Plans crafts.** The Crafting tab lays out currency steps toward the guide's mods for a base you own, using PoE2 1.0 rules: essences, omens, alloys, fluxes, catalysts and Vaal Orbs on uniques.
- **Overlay (optional).** A small, click-through card on top of the game. It shows your last item verdict, your next step and your best upgrade. When you reach town, it reminds you to update your Path of Building.

## Fair play: what Sherpa reads and what it doesn't

Sherpa follows [GGG's rules for third-party tools](https://www.pathofexile.com/developer/docs#policies):

- It reads **the clipboard**, once per Ctrl+C you press, and **the game's `Client.txt` log** (level, zone, town).
- If you point it at your **Path of Building** save, it reads that too.
- It **never** sends keys or mouse input to the game, reads game memory or game files, or uses the GGG API.
- Online, it fetches prices from [poe.ninja](https://poe.ninja) and item pictures from GGG's public image server. Offline mode in Settings turns both off.

## Install (Windows)

1. Download `Exile-Sherpa-<version>-win-x64.zip` from [Releases](../../releases), unzip it anywhere and run `Exile Sherpa.exe`. It isn't code-signed, so Windows SmartScreen may ask once.
2. In **Guide**, import your guide's `.build` files or PoB codes.
3. In **Settings**, paste your character's PoB code, or point Sherpa at your saved PoB build so it updates whenever you save there.
4. Play in **windowed fullscreen** if you want the overlay.

| Key | Action |
| --- | --- |
| Ctrl+C on an item | Item verdict |
| Ctrl+Shift+S | Overlay on/off |
| Ctrl+Shift+D | Open or close the overlay card |
| Ctrl+Shift+G | Gear check: then Ctrl+C each equipped item to update the gear doll without PoB |

Settings and state live in `%APPDATA%\Exile Sherpa`.

## Build from source

Needs Node 22+ and pnpm 10.

```sh
pnpm install
pnpm test        # Vitest: core logic, data, app engine, end-to-end
pnpm typecheck
pnpm build       # apps/desktop/dist
pnpm --filter @exile-sherpa/desktop start
pnpm dist:win    # zip in apps/desktop/release
```

`SHERPA_DEMO=1` starts with demo data. `SHERPA_USER_DATA=<dir>` uses a separate settings folder.

| Path | Contents |
| --- | --- |
| `packages/core` | Pure logic, no I/O: PoB and Maxroll decoding, Ctrl+C item parser, Client.txt parser, gap ranking, item verdicts, crafting planner, trade links |
| `packages/data` | Game data generated from Path of Building and Exiled Exchange 2 (scripts in `scripts/`), plus the poe.ninja client |
| `apps/desktop` | Electron app: the state engine (unit-tested), clipboard and log watching, main window and overlay (React) |
| `docs` | Build notes with every design decision, research and the UI spec |

## Credits

Item, tree and gem data come from [Path of Building Community (PoE2)](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2). Trade stat ids and item picture links come from [Exiled Exchange 2](https://github.com/Kvan7/Exiled-Exchange-2). Both are MIT. Prices come from [poe.ninja](https://poe.ninja). Game data and item pictures are © Grinding Gear Games. Full list: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Licence

[AGPL-3.0-or-later](LICENSE).
