// Where does the ball actually go? Drops many balls into the top of the playfield and prints a coarse
// heat map of where they spent their time. A development tool, not shipped with the game.
import { createMachine } from '../game/src/table/assemble.js';
import { createWorld, spawnLiveBall, stepWorld } from '../game/src/engine/world.js';
import { PHYSICS_STEP } from '../game/src/config.js';

const table = createMachine({ theme: 'foundry', build() {} });
const world = createWorld(table);
const grid = Array.from({ length: 24 }, () => new Array(16).fill(0));
let samples = 0;

for (let n = 0; n < 60; n += 1) {
  spawnLiveBall(world, 60 + ((n * 71) % 440), 110 + ((n * 37) % 80), ((n % 3) - 1) * 260, 140);
  for (let i = 0; i < 240 * 14; i += 1) {
    const live = world.balls[world.balls.length - 1];
    if (!live) break;
    const held =
      live.state === 'live' && live.y > 520 && live.y < 640 && Math.abs(live.x - 288) < 250
        ? { left: live.x < 288, right: live.x >= 288 }
        : { left: false, right: false };
    stepWorld(world, PHYSICS_STEP, held);
    const cur = world.balls[world.balls.length - 1];
    if (!cur) break;
    const gx = Math.min(15, Math.max(0, Math.floor((cur.x - 16) / 34)));
    const gy = Math.min(23, Math.max(0, Math.floor(cur.y / 30)));
    grid[gy][gx] += 1;
    samples += 1;
  }
  world.balls.length = 0;
}
const max = Math.max(...grid.flat());
const chars = ' .:-=+*#%@';
console.log(`    ${samples} samples`);
for (let y = 0; y < 24; y += 1) {
  console.log(String(y * 30).padStart(4) + ' |' + grid[y].map((v) => chars[Math.min(9, Math.ceil((v / max) * 9))]).join(''));
}
