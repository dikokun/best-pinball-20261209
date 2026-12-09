// The flipper stop, held down for two simulated seconds. The arm must arrive at its stop and hold
// dead there: no bounce off the stop, no buzz, and no micro-kick to a ball resting on it. Prints one
// line per check and exits non-zero on a failure.
import { createMachine, BOUNDS } from '../game/src/table/assemble.js';
import { createWorld, spawnLiveBall, stepWorld } from '../game/src/engine/world.js';
import { PHYSICS_STEP } from '../game/src/config.js';

const failures = [];
function check(name, ok, detail = '') {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`);
  if (!ok) failures.push(`${name}: ${detail}`);
}

const HOLD_SECONDS = 2;
const STEPS = Math.round(HOLD_SECONDS / PHYSICS_STEP);
/** The arm's angle must not move by any measurable amount. */
const TOLERANCE = 1e-3;
/**
 * A cradled ball's net drift. Zero would be a claim about the contact solver, not the flipper: a ball
 * pressed against the rail's tapered tip still micro-resolves there, about 0.014 units (a fortieth of
 * a pixel) over two seconds, while the arm itself does not move at all. Anything the old bouncing arm
 * did is orders of magnitude larger, because it moved the face under the ball.
 */
const DRIFT_TOLERANCE = 0.05;

/**
 * Hold one flipper for HOLD_SECONDS and report every change of the arm, and of a ball resting on it.
 * With `withBall` a ball is set down on the held face and carried to the base of the arm, which is
 * where a trapped ball ends up; it is placed clear of the inlane rail's tip so the reading is about the
 * flipper alone and not about the rail touching the ball.
 */
function holdOne(side, { withBall }) {
  const table = createMachine({ theme: 'foundry', build() {} });
  const flipper = side === 'left' ? table.flippers[0] : table.flippers[1];
  const world = createWorld(table);
  const held = { left: side === 'left', right: side === 'right' };
  // Let the arm settle on its stop before the hold starts, so the check is about the hold and not
  // about the swing.
  for (let i = 0; i < 240; i += 1) stepWorld(world, PHYSICS_STEP, held);

  let ball = null;
  if (withBall) {
    // A ball set down on the held face and left to roll down to the cradle. It starts well up the arm,
    // away from the inlane rail's tip at the base, so nothing but the flipper can touch it.
    const ax = Math.cos(flipper.angle);
    const ay = Math.sin(flipper.angle);
    const nx = flipper.side === -1 ? ay : -ay;
    const ny = flipper.side === -1 ? -ax : ax;
    ball = spawnLiveBall(world, flipper.x + ax * 58 + nx * 20.6, flipper.y + ay * 58 + ny * 20.6, 0, 0);
    // Let it settle and go quiet before the hold is measured.
    for (let i = 0; i < 240; i += 1) stepWorld(world, PHYSICS_STEP, held);
  }

  // If the arm is not still under a held button, the ball is being thrown around by it and any reading
  // of the cradle is meaningless: the caller treats a missing ball as a failure of its own.
  const ballSeparated = !withBall || !world.balls.includes(ball);

  let omegaSignChanges = 0;
  let lastSign = 0;
  let minAngle = Infinity;
  let maxAngle = -Infinity;
  let ballMaxSpeed = 0;
  let ballDrift = 0;
  const start = ball ? { x: ball.x, y: ball.y } : null;
  for (let i = 0; i < STEPS; i += 1) {
    stepWorld(world, PHYSICS_STEP, held);
    const sign = flipper.omega > 0 ? 1 : flipper.omega < 0 ? -1 : 0;
    if (sign !== 0 && lastSign !== 0 && sign !== lastSign) omegaSignChanges += 1;
    if (sign !== 0) lastSign = sign;
    minAngle = Math.min(minAngle, flipper.angle);
    maxAngle = Math.max(maxAngle, flipper.angle);
    if (ball && world.balls.includes(ball)) {
      ballMaxSpeed = Math.max(ballMaxSpeed, Math.hypot(ball.vx, ball.vy));
      // Net displacement, not path length: a solver's micro-jitter has a speed but goes nowhere.
      ballDrift = Math.max(ballDrift, Math.hypot(ball.x - start.x, ball.y - start.y));
    }
  }
  return {
    span: maxAngle - minAngle,
    angle: flipper.angle,
    omegaSignChanges,
    ballMaxSpeed,
    ballDrift,
    ballOnTable: !ballSeparated,
    shakes: ball ? ball.shakes : 0,
    atStop: Math.abs(flipper.angle - flipper.down) < TOLERANCE || Math.abs(flipper.angle - flipper.up) < TOLERANCE,
  };
}

/** Hold the button, let it go, and hold again: the arm must land on both stops dead, both times. */
function releaseCheck(side) {
  const table = createMachine({ theme: 'foundry', build() {} });
  const flipper = side === 'left' ? table.flippers[0] : table.flippers[1];
  const world = createWorld(table);
  const held = { left: side === 'left', right: side === 'right' };
  const released = { left: false, right: false };
  const results = [];
  for (const [label, state, target] of [['raised', held, flipper.up], ['lowered', released, flipper.down]]) {
    for (let i = 0; i < 120; i += 1) stepWorld(world, PHYSICS_STEP, state);
    let signChanges = 0;
    let lastSign = 0;
    let min = Infinity;
    let max = -Infinity;
    for (let i = 0; i < 240; i += 1) {
      stepWorld(world, PHYSICS_STEP, state);
      const sign = flipper.omega > 0 ? 1 : flipper.omega < 0 ? -1 : 0;
      if (sign !== 0 && lastSign !== 0 && sign !== lastSign) signChanges += 1;
      if (sign !== 0) lastSign = sign;
      min = Math.min(min, flipper.angle);
      max = Math.max(max, flipper.angle);
    }
    results.push({ label, span: max - min, off: Math.abs(flipper.angle - target), signChanges });
  }
  return results;
}

for (const side of ['left', 'right']) {
  const plain = holdOne(side, { withBall: false });
  check(`${side} flipper: held 2 s, the arm does not move`, plain.span < TOLERANCE, `angle span ${plain.span.toExponential(2)}`);
  check(`${side} flipper: held 2 s, omega never changes sign`, plain.omegaSignChanges === 0, `${plain.omegaSignChanges} changes`);
  check(`${side} flipper: held 2 s, the arm is on its stop`, plain.atStop, `angle ${plain.angle.toFixed(4)}`);

  const loaded = holdOne(side, { withBall: true });
  // The arm's own stillness must hold with a ball on it too: a loaded flipper is heavier, and that is
  // the case where a stop that only almost brakes would show up as a buzz.
  check(`${side} flipper: held 2 s with a ball on it, the arm does not move`, loaded.span < TOLERANCE, `angle span ${loaded.span.toExponential(2)}`);
  check(`${side} flipper: held 2 s with a ball on it, omega never changes sign`, loaded.omegaSignChanges === 0, `${loaded.omegaSignChanges} changes`);
  check(`${side} flipper: held 2 s with a ball on it, the arm is on its stop`, loaded.atStop, `angle ${loaded.angle.toFixed(4)}`);
  // If the arm is still moving under a held button it is throwing the ball about, and a "stillness"
  // reading taken after the ball has already flown off would pass for no reason.
  check(`${side} flipper: the ball stays on the held flipper`, loaded.ballOnTable, loaded.ballOnTable ? 'on the face' : 'the held arm threw it off the face');
  check(`${side} flipper: a ball resting on a held flipper is not kicked`, loaded.ballOnTable && loaded.ballMaxSpeed < 10, `peak speed ${loaded.ballOnTable ? loaded.ballMaxSpeed.toFixed(1) : 'n/a (no ball)'}`);
  check(`${side} flipper: a ball resting on a held flipper sits still`, loaded.ballOnTable && loaded.ballDrift < DRIFT_TOLERANCE, `net drift ${loaded.ballOnTable ? loaded.ballDrift.toFixed(4) : 'n/a (no ball)'}`);
  check(`${side} flipper: a resting ball is never shaken off a held flipper`, loaded.ballOnTable && loaded.shakes === 0, `${loaded.shakes} shakes`);

  for (const r of releaseCheck(side)) {
    check(`${side} flipper: ${r.label}, the arm holds its stop`, r.span < TOLERANCE && r.off < TOLERANCE, `span ${r.span.toExponential(2)}, ${r.off.toExponential(2)} off`);
  }
}

// The swing the table already had must not get slower or weaker: a held flipper still throws a ball
// resting near its tip, which is the shot the game is built on.
for (const side of ['left', 'right']) {
  const table = createMachine({ theme: 'foundry', build() {} });
  const flipper = side === 'left' ? table.flippers[0] : table.flippers[1];
  const world = createWorld(table);
  const ax = Math.cos(flipper.down);
  const ay = Math.sin(flipper.down);
  const nx = flipper.side === -1 ? ay : -ay;
  const ny = flipper.side === -1 ? -ax : ax;
  spawnLiveBall(world, flipper.x + ax * 72 + nx * 20.5, flipper.y + ay * 72 + ny * 20.5, 0, 0);
  let peak = 0;
  for (let i = 0; i < 240; i += 1) {
    stepWorld(world, PHYSICS_STEP, { left: side === 'left', right: side === 'right' });
    const ball = world.balls[0];
    if (!ball) break;
    peak = Math.max(peak, Math.hypot(ball.vx, ball.vy));
  }
  check(`${side} flipper: the swing still throws a ball hard`, peak > 900, `peak ball speed ${peak.toFixed(0)}`);
}

void BOUNDS;

if (failures.length > 0) {
  console.error(`\n${failures.length} check(s) failed:\n  ${failures.join('\n  ')}`);
  process.exitCode = 1;
} else {
  console.log('\nall checks passed');
}
