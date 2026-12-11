# DRAGON HOARD

[![Competition](https://make.fun/badge/best-pinball-game-20261208-1600.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)
[![Rank](https://make.fun/badge/best-pinball-game-20261208-1600/dikokun/best-pinball-20261209/rank.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)
[![Reward](https://make.fun/badge/best-pinball-game-20261208-1600/dikokun/best-pinball-20261209/reward.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)

An entry in [Make the best pinball game](https://make.fun/bounty/best-pinball-game-20261208-1600) on make.fun: a 3D dragon-castle pinball table built with vendored Three.js as plain static browser files. No build step, no network — open `game/index.html` in a desktop browser and play.

Wake the dragon, ride the lava ramps, crack the hoard. Five pop bumpers, H-O-A-R-D letter discs, six gold drop targets, two side ramps, a crown scoop, rollover lanes, standup targets, a kickback, a ball lock, a spinner, four missions, multiball with a 15,000,000 jackpot, and the HOARD WIZARD finale.

## Controls

- **A / D or ← / →** — choose a machine in the hall; hold to flip in play (Shift keys work too)
- **Space** — play the selected machine; hold and release to shoot the plunger
- **Tab** — cycle machines, **1 / 2 / 3** — jump straight to one, **M** — mods, **Q** — back to the hall, **N** — fire the machine's gimmick

## Layout

- `game/` — the playable game: `index.html` plus every script it loads under `game/src/` (engine, table, rules, render)
- `screenshots/` — the three entry screenshots, real renders of the game's own code
- `main.ts` — writes the entry dossier; `serve.ts` — a local static server for play-testing
- `test/` — headless table/rules checks and a browser end-to-end run
- `vendor/makefun-game.ts` — the competition kit's harness file, copied unchanged

## Run it

    node serve.ts --port 0     # prints the URL to open
    node test/table.mjs        # rules and table geometry, headless
    node test/e2e.mjs          # drives the real page in Chromium

Licensed under MIT — see `LICENSE`.
