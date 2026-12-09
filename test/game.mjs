// Headless full-game drive: launch, flip at a ball near a flipper, and report every rule that fires.
// Development tool, not shipped.
import { createMachine } from '../game/src/table/assemble.js';
import { machineFor } from '../game/src/table/machines/index.js';
import { createWorld, spawnLaunchBall, plunge, stepWorld } from '../game/src/engine/world.js';
import { createRules, startGame, beginBall, handleEvent, advance, finishBall } from '../game/src/rules/rules.js';
import { PHYSICS_STEP } from '../game/src/config.js';
import { createRandom } from '../game/src/util/random.js';

function play(themeId, seed, seconds = 900) {
  const table = createMachine(machineFor(themeId));
  const world = createWorld(table, { random: createRandom(seed) });
  const rules = createRules(table);
  startGame(rules);
  const seen = { modes: [], multiballs: 0, wizard: 0, skill: 0, gimmick: [] };
  let lastMode = null;
  for (let i = 0; i < 240 * seconds; i += 1) {
    if (rules.phase === 'ready') {
      if (!world.balls.some((b) => b.state === 'pending')) spawnLaunchBall(world);
      const ball = world.balls.find((b) => b.state === 'pending');
      plunge(world, ball, 1200 + (i % 7) * 200);
      beginBall(rules, 0.8);
    }
    const live = world.balls.find((b) => b.state === 'live');
    const held = live && live.y > 500 && live.y < 648 && Math.abs(live.x - 288) < 250
      ? (live.x < 288 ? { left: true, right: false } : { left: false, right: true })
      : { left: false, right: false };
    const events = stepWorld(world, PHYSICS_STEP, held);
    for (const e of events) handleEvent(rules, e, world);
    advance(rules, PHYSICS_STEP, { world });
    if (rules.mode && rules.mode !== lastMode) { seen.modes.push(rules.mode.name); lastMode = rules.mode; }
    for (const a of rules.awards) {
      if (/multiball/i.test(a.label)) seen.multiballs += 1;
      if (/crucible|tide|reactor/i.test(a.label)) seen.gimmick.push(a.label);
    }
    rules.awards.length = 0;
    if (rules.justDrained) finishBall(rules);
    if (rules.phase === 'over') break;
    if (rules.phase === 'play' && !world.balls.some((b) => b.state !== 'dead' && b.state !== 'pending')) rules.justDrained = true;
  }
  return { score: rules.score, ball: rules.ball, phase: rules.phase, ...seen, modesDone: rules.modesDone.length, wizardRunning: rules.wizardRunning };
}

for (const id of ['foundry', 'tidewater', 'orbital']) {
  const r = play(id, 5);
  console.log(`${id.padEnd(10)} score=${String(Math.floor(r.score)).padStart(9)} ball=${r.ball} done=${r.modesDone} mb=${r.multiballs} modesRun=${r.modes.join('/')} gimmick=${r.gimmick.length}`);
}
