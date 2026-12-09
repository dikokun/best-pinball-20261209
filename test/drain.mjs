// Does a game end when nobody flips? Launch, do nothing, and report the balls and the end phase.
import { createMachine } from '../game/src/table/assemble.js';
import { machineFor } from '../game/src/table/machines/index.js';
import { createWorld, spawnLaunchBall, plunge, stepWorld } from '../game/src/engine/world.js';
import { createRules, startGame, beginBall, handleEvent, advance, finishBall } from '../game/src/rules/rules.js';
import { PHYSICS_STEP } from '../game/src/config.js';
import { createRandom } from '../game/src/util/random.js';

for (const id of ['foundry', 'tidewater', 'orbital']) {
  const table = createMachine(machineFor(id));
  const world = createWorld(table, { random: createRandom(9) });
  const rules = createRules(table);
  startGame(rules);
  let launches = 0;
  let maxSeconds = 0;
  let t = 0;
  for (let i = 0; i < 240 * 600; i += 1) {
    if (rules.phase === 'ready') {
      spawnLaunchBall(world);
      plunge(world, world.balls.find((b) => b.state === 'pending'), 2000);
      beginBall(rules, 0.5);
      launches += 1;
    }
    const events = stepWorld(world, PHYSICS_STEP, { left: false, right: false });
    for (const e of events) handleEvent(rules, e, world);
    advance(rules, PHYSICS_STEP, { world });
    if (rules.justDrained) { finishBall(rules); maxSeconds = Math.max(maxSeconds, t); t = 0; }
    t += PHYSICS_STEP;
    if (rules.phase === 'over') break;
    if (!world.balls.length) { rules.justDrained = true; }
  }
  console.log(`${id.padEnd(10)} launches=${launches} phase=${rules.phase} score=${Math.floor(rules.score)} longestBall=${maxSeconds.toFixed(1)}s`);
}
