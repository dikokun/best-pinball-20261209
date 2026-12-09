# Lit Playfield

Three themed pinball machines in plain static browser files, a make.fun `best-pinball-game-20261208-1600` entry. No build step, no network, no dependencies: `game/index.html` opens and plays.

## Status

Updated 2026-12-09. Works: all three machines play to game over, every mode finishes, the wizard opens, multiballs and the skill shot pay, the mods screen works, the hall's printed keys (A / D, ← / →) move the choice, and `test/table.mjs` plus `test/e2e.mjs` pass. Open: the dossier text cap (163,840 bytes) still cuts 6 source files, 36,600 bytes, because `game/` is 197 KB of code; the cut is reported on stderr by `main.ts`. `browser_local_open` timed out twice against a live `serve.ts` when last tried, so the browser checks ran through playwright-core instead.

## Run

    node serve.ts --port 0            # prints the URL to open
    node test/table.mjs               # rules and table geometry, headless
    node test/e2e.mjs                 # drives the real page in Chromium
    mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json

`test/e2e.mjs` needs `CHROME` and `PLAYWRIGHT` set to a Chromium binary and playwright-core's entry point.

## Map

- `game/src/rules/` the rules of one machine: modes, multiballs, wizard, skill shot, mods, gimmicks, score.
- `game/src/engine/` the simulation: physics against capsules and circles, the world step, flippers, input, audio.
- `game/src/table/` the chassis every machine shares (`assemble.js`), the shape builders (`geometry.js`), and one file per machine under `machines/`.
- `game/src/render/` drawing only: `playfield.js` the surface, `toys.js` the toys, `panel.js` + `panelRows.js` the backglass, `select.js` + `cardArt.js` the hall, `mods.js` the mods screen.
- `test/` the two checks above; `main.ts` writes the dossier; `shots.json` names the three screenshot scenes.

## Decisions

- A ball can never rest forever: `physics.js` shakes a ball that has stopped (or jittered inside one small circle) and calls it lost after 5 tries. The shake direction comes from the ball id and shake count, never a clock, so a seed still replays.
- Drop-target banks are collinear against their backplate, and sling rubbers stop short of the funnel rail: a ball-sized notch between two surfaces is the one bug class that came back repeatedly.
- A mode carries its progress across balls; resetting it on a drain abandoned every mode one shot short, so the wizard could never open.
- One award word on the table at a time (`popAward`), because two printed over each other and over the insert labels.
