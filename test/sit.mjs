import { createMachine } from '../game/src/table/assemble.js';
import { machineFor } from '../game/src/table/machines/index.js';
import { createWorld, spawnLaunchBall, plunge, stepWorld } from '../game/src/engine/world.js';
import { createRules, startGame, beginBall, handleEvent, advance } from '../game/src/rules/rules.js';
import { PHYSICS_STEP } from '../game/src/config.js';
const table = createMachine(machineFor('tidewater'));
const world = createWorld(table);
const rules = createRules(table);
startGame(rules); spawnLaunchBall(world); plunge(world, world.balls[0], 2000); beginBall(rules, 0.5);
for (let i=0;i<240*40;i++){
  const ev = stepWorld(world, PHYSICS_STEP, {left:false,right:false});
  for (const e of ev) if (e.type!=='wall') { handleEvent(rules,e,world); console.log((i/240).toFixed(2), e.type); }
  advance(rules, PHYSICS_STEP, {world});
  const b = world.balls[0];
  if (i%60===0 && b) console.log(`  ${(i/240).toFixed(2)}s ${b.x.toFixed(0)},${b.y.toFixed(0)} v=${Math.hypot(b.vx,b.vy).toFixed(0)} ${b.state} grav=${world.gravityScale}`);
}
