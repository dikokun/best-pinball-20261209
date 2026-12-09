import { createMachine } from '../game/src/table/assemble.js';
import { machineFor } from '../game/src/table/machines/index.js';
import { createWorld, spawnLaunchBall, plunge, stepWorld } from '../game/src/engine/world.js';
import { createRules, startGame, beginBall, handleEvent, advance } from '../game/src/rules/rules.js';
import { PHYSICS_STEP } from '../game/src/config.js';
const table = createMachine(machineFor('foundry'));
const world = createWorld(table);
const rules = createRules(table);
startGame(rules); spawnLaunchBall(world); plunge(world, world.balls[0], 2000); beginBall(rules, 0.5);
let counts = {};
for (let i=0;i<240*30;i++){
  const ev = stepWorld(world, PHYSICS_STEP, {left:false,right:false});
  for (const e of ev){ counts[e.type]=(counts[e.type]||0)+1; handleEvent(rules,e,world); }
  advance(rules, PHYSICS_STEP, {world});
  const b = world.balls[0];
  if (i%240===0 && b) console.log(`${(i/240).toFixed(0)}s ${b.x.toFixed(0)},${b.y.toFixed(0)} v=${Math.hypot(b.vx,b.vy).toFixed(0)} ${b.state} score=${Math.floor(rules.score)}`);
}
console.log(counts);
