// The inlane-to-flipper handoff on the shared chassis. Balls are fed down each inlane rail at several
// entry speeds, with the flipper down and with it held, and every one must come onto the flipper's
// face at its base, moving toward the tip, with no drop between the rail and the flipper: no ball
// falls through the junction untouched, and no ball drains straight from the inlane. Prints one line
// per check and exits non-zero on a failure.
import { createMachine, BOUNDS } from '../game/src/table/assemble.js';
import { createWorld, spawnLiveBall, stepWorld } from '../game/src/engine/world.js';
import { PHYSICS_STEP } from '../game/src/config.js';
import { closestOnSegment } from '../game/src/engine/physics.js';

const failures = [];
function check(name, ok, detail = '') {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`);
  if (!ok) failures.push(`${name}: ${detail}`);
}

const b = BOUNDS;
const BALL_R = 10.5;
const ENTRY_SPEEDS = [120, 200, 300, 420, 560, 700, 900, 1100];
/** Where along the rail the ball is put on it, as a fraction of the chain's length. */
const ENTRIES = [0.35, 0.6, 0.85];

/**
 * The chassis' inlane rails, as the points of each polyline. The chain starts at the segment that leaves
 * each side wall at the inlane's height and is followed end to end, so the check reads the rail the
 * physics actually has rather than a number written down beside it.
 */
function railsOf(table) {
  const rails = { left: [], right: [] };
  for (const side of ['left', 'right']) {
    const startX = side === 'left' ? b.left : b.laneInner;
    let segment = table.walls.find((w) => Math.abs(w.ax - startX) < 0.02 && Math.abs(w.ay - 470) < 0.02);
    const points = [];
    const seen = new Set();
    while (segment && !seen.has(segment)) {
      seen.add(segment);
      if (points.length === 0) points.push({ x: segment.ax, y: segment.ay, r: segment.r });
      points.push({ x: segment.bx, y: segment.by, r: segment.r });
      const end = segment;
      segment = table.walls.find((w) => w !== end && Math.abs(w.ax - end.bx) < 1e-6 && Math.abs(w.ay - end.by) < 1e-6);
    }
    rails[side] = points;
  }
  return rails;
}

/** The frame of a flipper: its arm direction, and the normal of the face a ball rests on. */
function frameOf(flipper) {
  const ax = Math.cos(flipper.angle);
  const ay = Math.sin(flipper.angle);
  const sign = flipper.side === -1 ? 1 : -1;
  return { ax, ay, nx: sign * ay, ny: -sign * ax };
}

/** Where a ball is in a flipper's frame: how far up the arm, and how far off it on the face's side. */
function place(flipper, ball) {
  const F = frameOf(flipper);
  return {
    along: (ball.x - flipper.x) * F.ax + (ball.y - flipper.y) * F.ay,
    face: (ball.x - flipper.x) * F.nx + (ball.y - flipper.y) * F.ny,
    towardTip: ball.vx * F.ax + ball.vy * F.ay,
  };
}

/** How far a ball's surface is from the nearest point of the rail: 0 while it rides the rail. */
function railClearance(rail, ball) {
  let best = Infinity;
  for (let i = 0; i < rail.length - 1; i += 1) {
    const near = closestOnSegment(ball.x, ball.y, rail[i].x, rail[i].y, rail[i + 1].x, rail[i + 1].y);
    best = Math.min(best, Math.hypot(ball.x - near.x, ball.y - near.y) - (rail[i].r + BALL_R));
  }
  return best;
}

/**
 * Place a ball on a rail of any length. A two-point rail has no interior segment to ride, so it is
 * sampled along its one span; the point is to measure what the physics does with the rail that is
 * there, whichever shape it has.
 */
function placeOnRail(world, rail, f, speed) {
  const i = Math.max(0, Math.min(rail.length - 2, Math.round(f * (rail.length - 1))));
  const a = rail[i];
  const next = rail[i + 1];
  let dx = next.x - a.x;
  let dy = next.y - a.y;
  const length = Math.hypot(dx, dy) || 1;
  dx /= length;
  dy /= length;
  // The ball rides the upper side of the rail, the side facing the middle of the table.
  let nx = dy;
  let ny = -dx;
  if (ny > 0) {
    nx = -nx;
    ny = -ny;
  }
  return spawnLiveBall(world, a.x + nx * (a.r + BALL_R), a.y + ny * (a.r + BALL_R), dx * speed, dy * speed);
}

/**
 * Feed one ball down one inlane and report what the handoff did.
 *
 * Contact is measured geometrically, as the ball's circle meeting the flipper's capsule, because that
 * is the physical fact. The engine's own `flipper` event is kept as a separate reading: it fires only
 * above an impact of 14 (it drives the flash and the sound), so a ball rolling softly onto the face
 * makes no event while plainly being in contact.
 *
 *  - `contacts`: steps in which the ball's circle met the flipper's capsule;
 *  - `hits`: the engine's own flipper events for this ball;
 *  - `first`: where along the arm the first contact happened, and its speed toward the tip then;
 *  - `onFaceTipward`: whether it was ever on the face moving toward the tip;
 *  - `passedUntouched`: whether it got past the flipper's span having never touched it;
 *  - `drained` / `drainedUntouched`: whether it left the table, and whether it did so untouched;
 *  - `maxGap`: the largest free space between ball and support while crossing the handoff.
 */
function handoff(table, rail, side, f, speed, hold) {
  const world = createWorld(table);
  const ball = placeOnRail(world, rail, f, speed);
  const flipper = side === 'left' ? table.flippers[0] : table.flippers[1];
  const held = { left: hold && side === 'left', right: hold && side === 'right' };
  let contacts = 0;
  let hits = 0;
  let first = null;
  let onFaceTipward = false;
  let passedUntouched = false;
  let drained = false;
  let maxGap = 0;
  for (let step = 0; step < 240 * 5; step += 1) {
    const events = stepWorld(world, PHYSICS_STEP, held);
    for (const event of events) if (event.type === 'flipper' && event.at === flipper) hits += 1;

    if (!world.balls.includes(ball)) {
      drained = true;
      break;
    }
    const at = place(flipper, ball);
    const pair = closestOnSegment(ball.x, ball.y, flipper.x, flipper.y,
      flipper.x + Math.cos(flipper.angle) * flipper.length,
      flipper.y + Math.sin(flipper.angle) * flipper.length);
    const toFlipper = Math.hypot(ball.x - pair.x, ball.y - pair.y) - (flipper.r + BALL_R);
    // Touching the capsule. The 0.5 allowance is the contact skin the solver resolves within a step.
    if (toFlipper <= 0.5) {
      contacts += 1;
      if (first === null) first = { along: at.along, face: at.face, towardTip: at.towardTip };
      if (at.towardTip > 0 && at.along > -2 && at.along <= flipper.length + 2) onFaceTipward = true;
    }
    if (at.face > 0 && at.along > -4 && at.along < 60) {
      maxGap = Math.max(maxGap, Math.min(toFlipper, railClearance(rail, ball)));
    }
    if (contacts === 0 && at.along > flipper.length + 12 && at.face < 0) passedUntouched = true;
  }
  return { contacts, hits, first, onFaceTipward, passedUntouched, drained, drainedUntouched: drained && contacts === 0, maxGap };
}


for (const side of ['left', 'right']) {
  const table = createMachine({ theme: 'foundry', build() {} });
  const rail = railsOf(table)[side];
  const flipper = side === 'left' ? table.flippers[0] : table.flippers[1];
  const F = frameOf(flipper);
  const tip = rail[rail.length - 1];
  const tipAlong = (tip.x - flipper.x) * F.ax + (tip.y - flipper.y) * F.ay;
  const tipFace = (tip.x - flipper.x) * F.nx + (tip.y - flipper.y) * F.ny;
  check(`${side} inlane rail is a connected chain`, rail.length >= 3, `${rail.length} segments`);
  check(
    `${side} rail's tip sits on the flipper's face at its base`,
    tipAlong > 0 && tipAlong < flipper.length / 3 && tipFace + tip.r <= flipper.r + 0.5,
    `tip ${tipAlong.toFixed(1)} along the arm, its top surface ${(tipFace + tip.r).toFixed(1)} from the arm's axis, the flipper's face ${flipper.r}`,
  );

  for (const hold of [false, true]) {
    const label = `flipper ${hold ? 'held' : 'down'}`;
    let misses = 0;
    let blind = 0;
    let gaps = 0;
    let backward = 0;
    let total = 0;
    const contacts = [];
    for (const f of ENTRIES) {
      for (const speed of ENTRY_SPEEDS) {
        const r = handoff(table, rail, side, f, speed, hold);
        total += 1;
        if (!r.first) misses += 1;
        else {
          contacts.push(r.first.along);
          if (r.first.towardTip <= 0) backward += 1;
        }
        if (r.drained && r.first === null) blind += 1;
        if (r.maxGap > 2) gaps += 1;
      }
    }
    check(`${side} inlane, ${label}: every ball comes onto the flipper's face`, misses === 0, `${misses} of ${total} never touched it`);
    check(`${side} inlane, ${label}: no ball drains straight from the inlane`, blind === 0, `${blind} drained untouched`);
    // The rail is fixed at the flipper's rest position, so the continuous handoff is only the down
    // case: with the flipper held up it has swung away from the rail's line, as it does on a real
    // table, and the ball drops the short distance onto the raised face (checked below).
    if (!hold) {
      check(`${side} inlane, ${label}: no ball falls between the rail and the flipper`, gaps === 0, `${gaps} of ${total} crossed a gap over 2 units`);
    }
    check(`${side} inlane, ${label}: the ball arrives moving toward the tip`, backward === 0, `${backward} arrived moving back`);
    const low = contacts.length ? Math.min(...contacts) : NaN;
    const high = contacts.length ? Math.max(...contacts) : NaN;
    check(
      `${side} inlane, ${label}: it lands on the base third of the face`,
      low > 0 && high <= flipper.length / 3 + 6,
      `contact ${low.toFixed(0)}..${high.toFixed(0)} along an ${flipper.length}-unit arm`,
    );
  }
}

if (failures.length > 0) {
  console.error(`\n${failures.length} check(s) failed:\n  ${failures.join('\n  ')}`);
  process.exitCode = 1;
} else {
  console.log('\nall checks passed');
}
