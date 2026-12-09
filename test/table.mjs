// A headless check of the rules and the table geometry, which the browser check cannot see.
// Every machine must: finish all four modes given enough play, never leave a ball resting where no
// flip can reach it, and reach game over. Prints one line per check and exits non-zero on a failure.
import { createMachine } from '../game/src/table/assemble.js';
import { machineFor } from '../game/src/table/machines/index.js';
import { createWorld, spawnLaunchBall, spawnLiveBall, plunge, stepWorld } from '../game/src/engine/world.js';
import { createRules, startGame, beginBall, handleEvent, advance, finishBall } from '../game/src/rules/rules.js';
import { PHYSICS_STEP } from '../game/src/config.js';
import { createRandom } from '../game/src/util/random.js';

const failures = [];
function check(name, ok, detail = '') {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`);
  if (!ok) failures.push(`${name}: ${detail}`);
}

const IDS = ['foundry', 'tidewater', 'orbital'];

/**
 * Drive a game, flipping only when `flip` says so; returns what happened. The flipper is tapped, not
 * pinned down: a ball is flipped when it is in reach of a flipper and the button has been up for a
 * moment, which is how the game is played. Holding the button down used to work by accident, because
 * the arm bounced off its stop and kept kicking a ball trapped on it; now that the arm holds dead on
 * its stop, a held flipper is a cradle and never a shot.
 */
function play(id, seed, seconds = 400, flip = true) {
  const table = createMachine(machineFor(id));
  const world = createWorld(table, { random: createRandom(seed) });
  const rules = createRules(table);
  startGame(rules);
  const finished = [];
  /** Steps left in the current tap, and how long the button must stay up between taps. */
  let tap = 0;
  let cooldown = 0;
  for (let i = 0; i < 240 * seconds; i += 1) {
    if (rules.phase === 'ready') {
      if (!world.balls.some((b) => b.state === 'pending')) spawnLaunchBall(world);
      plunge(world, world.balls.find((b) => b.state === 'pending'), 2200);
      beginBall(rules, 0.8);
    }
    const live = world.balls.filter((b) => b.state === 'live').sort((a, b2) => b2.y - a.y)[0];
    if (!flip || !live) {
      tap = 0;
      cooldown = 0;
    } else {
      const inReach = live.y > 500 && live.y < 660 && Math.abs(live.x - 288) < 260;
      if (tap > 0) tap -= 1;
      else if (cooldown > 0) cooldown -= 1;
      else if (inReach) {
        // 125 ms down, 125 ms up: a tap that reaches the stop and comes back, as a player's finger does.
        tap = 30;
        cooldown = 30;
      }
    }
    const side = live && live.x < 288 ? 'left' : 'right';
    const held = tap > 0 && flip && live
      ? { left: side === 'left', right: side === 'right' }
      : { left: false, right: false };
    const events = stepWorld(world, PHYSICS_STEP, held);
    for (const event of events) handleEvent(rules, event, world);
    advance(rules, PHYSICS_STEP, { world });
    for (const award of rules.awards) if (/ done$/.test(award.label)) finished.push(award.label.replace(' done', ''));
    rules.awards.length = 0;
    if (rules.justDrained) finishBall(rules);
    if (rules.phase === 'over') break;
  }
  return { finished, phase: rules.phase, modesDone: rules.modesDone.length };
}

// 1. Every mode of every machine is finishable, so the wizard can open.
for (const id of IDS) {
  const finished = new Set();
  for (let seed = 1; seed <= 6; seed += 1) for (const name of play(id, seed).finished) finished.add(name);
  const wanted = (await import('../game/src/rules/modes.js')).modesFor(id).map((m) => m.name);
  const missing = wanted.filter((name) => !finished.has(name));
  check(`${id}: every mode can be finished`, missing.length === 0, missing.join(', '));
}

// 2. No ball can rest forever anywhere on any machine.
for (const id of IDS) {
  let stuck = 0;
  let shaken = 0;
  for (let y = 80; y <= 700; y += 14) for (let x = 40; x <= 496; x += 14) {
    const world = createWorld(createMachine(machineFor(id)));
    const ball = spawnLiveBall(world, x, y, 0, 0);
    for (let i = 0; i < 240 * 40; i += 1) {
      const events = stepWorld(world, PHYSICS_STEP, { left: false, right: false });
      for (const event of events) if (event.type === 'shake') shaken += 1;
      if (ball.state !== 'live') break;
    }
    if (ball.state === 'live') stuck += 1;
  }
  check(`${id}: no ball rests forever`, stuck === 0, `${stuck} resting after 40 s`);
  // A shake is a rescue, not the normal way a ball leaves: it should be rare against so many drops.
  check(`${id}: wedges are rare`, shaken < 400, `${shaken} shakes over 1409 drops`);
}

// 3. A game nobody plays still ends, so the game-over card is reachable: a launched ball that is
//    never flipped must drain three times and finish the game.
for (const id of IDS) {
  const result = play(id, 1, 400, false);
  check(`${id}: an unplayed game reaches game over`, result.phase === 'over', result.phase);
}

if (failures.length > 0) {
  console.error(`\n${failures.length} check(s) failed:\n  ${failures.join('\n  ')}`);
  process.exitCode = 1;
} else {
  console.log('\nall checks passed');
}
