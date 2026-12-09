# Lit Playfield

Three themed pinball machines in plain static browser files, a make.fun `best-pinball-game-20261208-1600` entry. No build step, no network, no dependencies: `game/index.html` opens and plays.

## Status

Updated 2026-12-09. Works: all three machines play to game over, every mode finishes, the wizard opens, a held flipper holds dead on its stop with a ball cradled on it, the inlane rails hand the ball onto the flipper's base with no drop, and `test/table.mjs`, `test/flipper.mjs`, `test/inlane.mjs`, `test/e2e.mjs` pass. Open: the dossier cut (163,840 bytes) drops 6 source files (`main.ts` says so on stderr); the headless autopilots tap the flipper now, and their tap timing and shot choices were tuned against the old buzzing arm (`main.js` scene builders still hold, not retuned).

## Run

    node serve.ts --port 0
    node test/table.mjs     # rules and geometry
    node test/flipper.mjs   # the stop holds dead
    node test/inlane.mjs    # inlane handoff
    node test/e2e.mjs       # the real page in Chromium
    mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

## Map

- `game/src/rules/` modes, multiballs, wizard, skill shot, mods, score.
- `game/src/engine/` physics, world step, flippers, input, audio.
- `game/src/table/` `assemble.js` the shared chassis, `geometry.js` shapes, `machines/` one per machine.
- `game/src/render/` drawing only.
- `test/` the checks above; `main.ts` writes the dossier.

## Decisions

- `physics.js` shakes a stopped ball and calls it lost after 5 tries; a ball on a **held** flipper is exempt (cradled, not wedged).
- `flipper.js` brakes into its stop and zeroes omega there: no bounce, no buzz. Rise accel and `MAX_OMEGA` unchanged.
- `inlaneRail` ends with its top surface level with the flipper face 20 units up the arm; the tip must be inside the arm's length or the ball rolls off the outer end.
- `world.js` counts `flipperTouches` and `drainWithoutTouch`; `main.js` exposes `window.__game` and those on `__probe`, which is how the e2e reads the live arm and the live handoff. A check that reads a probe field must also fail when the field is absent, or a missing probe passes as a still arm.
- Each fix's test must fail on the commit before it: both suites run on `02fc5ec` with 18 failures each, and the isolation matrix (old rails plus new flipper, old flipper plus new rails) fails exactly the test that matches the reverted fix.
- Mode progress carries across balls, or the wizard never opens.
- One award word at a time (`popAward`).
