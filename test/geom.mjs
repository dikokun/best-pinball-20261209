// A headless drive of each machine: launch, flip at a ball near a flipper, and report what happened.
// Run with `node test/geom.mjs`. Nothing here is shipped to the browser.
import { createMachine } from '../game/src/table/assemble.js';
import foundry from '../game/src/table/machines/foundry.js';
import reef from '../game/src/table/machines/reef.js';
import orbital from '../game/src/table/machines/orbital.js';
import { createWorld, spawnLaunchBall, spawnLiveBall, plunge, stepWorld } from '../game/src/engine/world.js';
import { PHYSICS_STEP } from '../game/src/config.js';
import { createRandom } from '../game/src/util/random.js';

function drive(spec, seed, fuzz) {
  const table = createMachine(spec);
  const world = createWorld(table, { random: createRandom(seed) });
  const counts = { drain: 0, rampEnter: 0, rampFinish: 0, saucer: 0, bumper: 0, standup: 0, target: 0, sling: 0, flip: 0 };
  const start = Date.now();
  for (let round = 0; round < 6; round += 1) {
    const ball = spawnLiveBall(world, 180 + (seed * 37 + round * 53) % 220, 300 + (round * 61) % 160, (seed % 2 ? 1 : -1) * 200, 0);
    let held = { left: false, right: false };
    for (let i = 0; i < 240 * 30; i += 1) {
      if (fuzz) {
        const b = world.balls.find((x) => x.state === 'live');
        const want = b && b.y > 520 && b.y < 615 && Math.abs(b.x - 288) < 230 ? (b.x < 288 ? 'left' : 'right') : null;
        held = { left: want === 'left', right: want === 'right' };
      }
      const events = stepWorld(world, PHYSICS_STEP, held);
      for (const e of events) counts[e.type] = (counts[e.type] ?? 0) + 1;
      if (world.balls.length === 0) break;
    }
  }
  console.log(`  ${table.theme.name.padEnd(16)} ${JSON.stringify(counts)} ${Date.now() - start}ms`);
}

for (const spec of [foundry, reef, orbital]) {
  drive(spec, 3, false);
  drive(spec, 5, true);
}
