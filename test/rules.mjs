// Headless play of a whole game: launch, flip at a ball near a flipper, and play until the game ends.
import { createMachine } from '../game/src/table/assemble.js';
import foundry from '../game/src/table/machines/foundry.js';
import reef from '../game/src/table/machines/reef.js';
import orbital from '../game/src/table/machines/orbital.js';
import { createWorld, spawnLaunchBall, plunge, stepWorld } from '../game/src/engine/world.js';
import { createRules, startGame, beginBall, handleEvent, advance, finishBall } from '../game/src/rules/rules.js';
import { PHYSICS_STEP } from '../game/src/config.js';
import { createRandom } from '../game/src/util/random.js';
import { formatScore } from '../game/src/util/math.js';

function play(spec, seed) {
  const table = createMachine(spec);
  const world = createWorld(table, { random: createRandom(seed) });
  const rules = createRules(table);
  startGame(rules);
  for (let i = 0; i < 240 * 400; i += 1) {
    if (rules.phase === 'ready') {
      if (!world.balls.some((b) => b.state === 'pending')) { spawnLaunchBall(world); }
      const ball = world.balls.find((b) => b.state === 'pending');
      plunge(world, ball, 2200 + (seed % 5) * 60);
      beginBall(rules);
    }
    const live = world.balls.find((b) => b.state === 'live');
    let held = { left: false, right: false };
    if (live && live.y > 500 && live.y < 640 && Math.abs(live.x - 288) < 250) {
      held = live.x < 288 ? { left: true, right: false } : { left: false, right: true };
    }
    const events = stepWorld(world, PHYSICS_STEP, held);
    for (const e of events) handleEvent(rules, e, world);
    advance(rules, PHYSICS_STEP);
    if (rules.justDrained) finishBall(rules);
    if (rules.phase === 'over') break;
    if (rules.phase === 'play' && world.balls.filter(b=>b.state!=='pending'&&b.state!=='dead').length === 0) {
      rules.justDrained = true;
    }
  }
  return { phase: rules.phase, score: rules.score, ball: rules.ball, modes: rules.modesDone.length, mb: rules.multiballsStarted, letters: rules.letters };
}

for (const spec of [foundry, reef, orbital]) {
  for (const seed of [1, 2]) {
    const r = play(spec, seed);
    console.log(`${(spec.theme).padEnd(14)} seed${seed}: ${r.phase.padEnd(5)} score=${formatScore(r.score).padStart(10)} ball=${r.ball} modes=${r.modes} multiballs=${r.mb} letters=${r.letters.map(b=>b?1:0).join('')}`);
  }
}
