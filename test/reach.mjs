// How high a flipper shot can carry a ball, and how often a toy at a given height is hit.
import { createMachine } from '../game/src/table/assemble.js';
import { createWorld, spawnLiveBall, stepWorld } from '../game/src/engine/world.js';
import { PHYSICS_STEP } from '../game/src/config.js';

const spec = { theme: 'foundry', build() {} };
const table = createMachine(spec);
const world = createWorld(table);
// Launch from the left flipper position at various upward angles and see the apex.
for (const angle of [-1.0, -0.8, -0.6, -0.4]) {
  const w = createWorld(createMachine(spec));
  const b = spawnLiveBall(w, 196, 590, Math.cos(angle) * 1400, Math.sin(angle) * 1400);
  let apex = 999;
  for (let i = 0; i < 240 * 3; i++) {
    stepWorld(w, PHYSICS_STEP, { left: false, right: false });
    const bb = w.balls[0];
    if (!bb) break;
    apex = Math.min(apex, bb.y);
  }
  console.log(`angle ${angle}: apex y=${apex.toFixed(0)}`);
}
