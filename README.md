# Lit Playfield

[![Competition](https://make.fun/badge/best-pinball-game-20261208-1600.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)
[![Rank](https://make.fun/badge/best-pinball-game-20261208-1600/dikokun/best-pinball-20261209/rank.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)
[![Reward](https://make.fun/badge/best-pinball-game-20261208-1600/dikokun/best-pinball-20261209/reward.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)

An entry in [Make the best pinball game](https://make.fun/bounty/best-pinball-game-20261208-1600) on make.fun: three themed pinball machines in one hall, built as plain static browser files. No build step, no network, no dependencies — open `game/index.html` in a desktop browser and play.

## The machines

- **Molten Foundry** — pour the metal, break the mould. Spell F-I-R-E, shoot the ladle, crack the jackpot cup.
- **Tidewater Reef** — dive the wreck, ring the bell. Spell T-I-D-E, chart the trench, raise the pearl before the tide turns.
- **Orbital Nine** — keep the station spinning. Spell S-T-A-R, dock the freighters, fire the jump drive before the hull gives.

Every machine has its own modes, multiballs, a wizard mode, a skill shot, and a gimmick, plus a shared mods bench: earn mods on one machine and fit them before you play.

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
