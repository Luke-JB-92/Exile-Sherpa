# Contributing

Thanks for helping. Exile's Augury is a small hobby project, so replies can take a few days.

## Bug reports

Open an [issue](https://github.com/Luke-JB-92/Exiles-Augury/issues/new/choose) with:

- the Augury version (Settings > About) and the game version;
- what you did and what you expected;
- for a wrong item verdict, the item text: hover the item in game, press **Ctrl+Alt+C** and paste the text;
- if it helps, `diagnostics.log` from `%APPDATA%\Exile's Augury`. Check it first and remove anything you don't want to share.

Please don't post your account name or full Client.txt.

## Ideas

Open an issue first, before writing code, so we can agree it fits. Features that send input to the game, read the screen without a key press, or read game memory or files won't be accepted (see [DEVELOPING.md](DEVELOPING.md#ground-rules)).

## Pull requests

1. Fork, branch from `main`, keep the change focused.
2. Add or update a test for new logic: Vitest, next to the code it covers.
3. Run `pnpm typecheck` and `pnpm test`; both must pass.
4. For UI changes, add a screenshot (`SHERPA_DEMO=1 SHERPA_SCREENSHOT=out.png`).

By opening a pull request you agree that your contribution is licensed under [AGPL-3.0-or-later](LICENSE), like the rest of the project.
