import { createMachine } from '../game/src/table/assemble.js';
import foundry from '../game/src/table/machines/foundry.js';
import { createWorld, spawnLiveBall, stepWorld } from '../game/src/engine/world.js';
import { PHYSICS_STEP } from '../game/src/config.js';

const table = createMachine(foundry);
console.log('bumpers', table.bumpers.map(b => `${b.id}@${b.x},${b.y} r${b.r}`));
const w = createWorld(table);
spawnLiveBall(w, 216, 100, 0, 300);
for (let i = 0; i < 240 * 3; i++) {
  const ev = stepWorld(w, PHYSICS_STEP, { left: false, right: false });
  for (const e of ev) if (e.type !== 'wall') console.log((i/240).toFixed(2), e.type, e.at?.id ?? '', e.speed?.toFixed?.(0));
  const b = w.balls[0];
  if (!b) break;
  if (i % 40 === 0) console.log(`  ${(i/240).toFixed(2)} ${b.x.toFixed(0)},${b.y.toFixed(0)} v=${Math.hypot(b.vx,b.vy).toFixed(0)}`);
}
