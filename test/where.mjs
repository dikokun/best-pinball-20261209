// Print a heat map of one machine with a flipping autopilot, and list where each toy sits, so the
// layout can be judged against the traffic rather than guessed at. Development tool.
import { createMachine } from '../game/src/table/assemble.js';
import foundry from '../game/src/table/machines/foundry.js';
import { createWorld, spawnLaunchBall, plunge, stepWorld } from '../game/src/engine/world.js';
import { PHYSICS_STEP } from '../game/src/config.js';

const table = createMachine(foundry);
const grid = Array.from({ length: 24 }, () => new Array(16).fill(0));
const w = createWorld(table);
let drains = 0;
for (let n = 0; n < 30; n++) {
  const b = spawnLaunchBall(w);
  plunge(w, b, 1800 + (n % 5) * 120);
  for (let i = 0; i < 240 * 60; i++) {
    const live = w.balls.find((x) => x.state === 'live');
    const held = live && live.y > 480 && live.y < 650 && Math.abs(live.x - 288) < 260
      ? (live.x < 288 ? { left: true, right: false } : { left: false, right: true }) : { left: false, right: false };
    const ev = stepWorld(w, PHYSICS_STEP, held);
    for (const e of ev) if (e.type === 'drain') drains++;
    const cur = w.balls.find((x) => x.state === 'live');
    if (cur) grid[Math.min(23, Math.floor(cur.y / 30))][Math.min(15, Math.max(0, Math.floor((cur.x - 16) / 34)))]++;
    if (!w.balls.length) break;
  }
  w.balls.length = 0;
}
const max = Math.max(...grid.flat()); const ch = ' .:-=+*#%@';
for (let y = 0; y < 24; y++) console.log(String(y * 30).padStart(4) + ' |' + grid[y].map((v) => ch[Math.min(9, Math.ceil((v / max) * 9))]).join(''));
console.log('drains', drains);
