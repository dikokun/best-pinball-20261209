// The simulation: the toys, the balls, the ramps that carry them and the saucers that hold them.
// It scores nothing: every contact worth points goes onto `events` for the rules layer.

import { createBall, stepBall, inCircle, CONTACT_COOL } from './physics.js';
import { stepFlipper, flipperTip } from './flipper.js';
import { LAUNCH } from '../table/assemble.js';
import { GRAVITY, TABLE } from '../config.js';

/** How close to a ramp's mouth a ball must be to be taken by it. */
const MOUTH_REACH = 1;

/** How slow a ball must be to drop into a saucer rather than rattle out of it. */
const SAUCER_MAX_SPEED = 620;

/** How slow a ball in the launch lane must be before it is offered to the plunger again. */
const LANE_REST_SPEED = 90;
/**
 * How many times one ball may be fired back up the lane before it is called lost. The orbit can hand
 * a ball straight back into the lane; a few trips is a rally, but an endless one is a ball that can
 * never reach play and never drain.
 */
const LANE_RELOAD_LIMIT = 6;

/** Build a world over `table`. */
export function createWorld(table, { random } = {}) {
  const world = {
    table,
    random,
    balls: [],
    /** Ramp progress is 0..1 along the ramp's path, per ball riding it. */
    events: [],
    launchSpeed: LAUNCH.minSpeed,
    time: 0,
    /** How many balls a flipper has struck, and how many have left the table. The pair the checks use
     *  to tell "the inlane handed it over" from "it slipped away unplayable". */
    flipperTouches: 0,
    drains: 0,
    /** Drains of a ball that never touched a flipper, since it last left the plunger lane. */
    drainWithoutTouch: 0,
    /** Per ball: whether a flipper has touched it since it was last launched. */
    touched: new WeakSet(),
    /** The id the next ball will be given. */
    nextId: 1,
    /** 1 normally; a gimmick may reverse it (-1) or lighten it (0.58). */
    gravityScale: 1,
    /** Put a live ball on the playfield; the rules use this for multiball and ball save. */
    spawn(x, y, vx = 0, vy = 0) {
      return spawnLiveBall(world, x, y, vx, vy);
    },
  };
  return world;
}

/** A new ball resting in the plunger lane. */
export function spawnLaunchBall(world) {
  const ball = createBall(LAUNCH.x, LAUNCH.y, world.nextId);
  world.nextId += 1;
  ball.state = 'pending';
  world.touched.delete(ball);
  world.balls.push(ball);
  return ball;
}

/** A new live ball dropped on the playfield at (x, y), moving at (vx, vy). */
export function spawnLiveBall(world, x, y, vx = 0, vy = 0) {
  const ball = createBall(x, y, world.nextId);
  world.nextId += 1;
  ball.state = 'live';
  ball.vx = vx;
  ball.vy = vy;
  world.balls.push(ball);
  return ball;
}

/** Fire the ball waiting in the lane at `speed` units a second up the lane. */
export function plunge(world, ball, speed) {
  if (!ball || ball.state !== 'pending') return false;
  ball.state = 'live';
  ball.vx = 0;
  ball.vy = -Math.max(LAUNCH.minSpeed, Math.min(LAUNCH.maxSpeed, speed));
  ball.launchedAt = world.time;
  return true;
}

/** Tick every toy's cooldown, glow and flash by `dt`. */
function tickToys(table, dt) {
  const lists = [table.bumpers, table.standups, table.targets, table.slings, table.sensors, table.inserts];
  for (const list of lists) {
    for (const item of list) {
      if (item.cool > 0) item.cool = Math.max(0, item.cool - dt);
      if (item.glow > 0) item.glow = Math.max(0, item.glow - dt * 2.6);
      if (item.flash > 0) item.flash = Math.max(0, item.flash - dt * 4.4);
    }
  }
  for (const ramp of table.ramps) {
    if (ramp.glow > 0) ramp.glow = Math.max(0, ramp.glow - dt * 1.6);
    if (ramp.flash > 0) ramp.flash = Math.max(0, ramp.flash - dt * 4);
  }
  for (const target of table.targets) {
    // A target that has been knocked down rises again after a moment, unless its bank is held down.
    if (target.down > 0 && !target.heldDown) target.down = Math.max(0, target.down - dt * 1.4);
    if (target.rising > 0) {
      target.rising = Math.max(0, target.rising - dt);
      if (target.rising === 0) target.down = 0;
    }
  }
}

/** Advance the world by one fixed step. Returns the events raised during it. */
export function stepWorld(world, dt, flipperHeld) {
  const table = world.table;
  world.time += dt;
  const events = world.events;
  events.length = 0;

  for (const flipper of table.flippers) {
    stepFlipper(flipper, flipper.label === 'left' ? flipperHeld.left : flipperHeld.right, dt);
  }

  tickToys(table, dt);

  // A saucer that has been told to let go kicks its ball back out, up the table.
  for (const sensor of table.sensors) {
    if (sensor.hold > 0) {
      sensor.hold = Math.max(0, sensor.hold - dt);
      if (sensor.hold === 0 && sensor.held) {
        const ball = sensor.held;
        sensor.held = null;
        ball.saucer = null;
        ball.held = false;
        ball.state = 'live';
        // Eject toward a flipper, not straight back up: a scoop that returns its own ball is a dead
        // end the player cannot control. The side alternates so neither flipper is favoured.
        const side = (sensor.ejects ?? 0) % 2 === 0 ? 1 : -1;
        sensor.ejects = (sensor.ejects ?? 0) + 1;
        ball.x = sensor.x + side * (sensor.r * 0.5);
        ball.y = sensor.y + sensor.r * 0.6;
        ball.vx = side * 470;
        ball.vy = -70;
        ball.lastSaucer = sensor;
        ball.lastSaucerAt = world.time;
        sensor.glow = 1;
        events.push({ type: 'saucerEject', sensor, x: ball.x, y: ball.y });
      }
    }
  }

  for (let index = world.balls.length - 1; index >= 0; index -= 1) {
    const ball = world.balls[index];

    if (ball.state === 'pending') {
      ball.x = LAUNCH.x;
      ball.y = LAUNCH.y;
      ball.vx = 0;
      ball.vy = 0;
      continue;
    }

    if (ball.state === 'ramp') {
      const ride = ball.ride;
      const ramp = ride.ramp;
      const speed = ride.speed;
      ride.t += (speed / ramp.length) * dt;
      const at = ramp.pointAt(Math.min(1, ride.t));
      ball.x = at.x;
      ball.y = at.y;
      ball.roll += speed * dt;
      if (ride.t >= 1) {
        ball.state = 'live';
        ball.ride = null;
        ball.x = ramp.exit.x;
        ball.y = ramp.exit.y;
        ball.vx = ramp.exit.dx * ramp.exitSpeed;
        ball.vy = ramp.exit.dy * ramp.exitSpeed;
        ball.lastRamp = ramp;
        ball.lastRampAt = world.time;
        ramp.flash = 1;
        events.push({ type: 'rampFinish', ramp, x: ball.x, y: ball.y });
      }
      continue;
    }

    if (ball.state === 'saucer') {
      const sensor = ball.saucer;
      ball.x = sensor.x;
      ball.y = sensor.y;
      ball.vx = 0;
      ball.vy = 0;
      continue;
    }

    stepBall(ball, table, dt, GRAVITY * world.gravityScale, events);

    // Record what the ball did on this step, for the checks: a flipper it struck, and a ball that left
    // the table before any flipper ever touched it (the inlane slipping it away unplayable).
    for (const event of events) {
      if (event.type === 'flipper') {
        world.flipperTouches += 1;
        world.touched.add(ball);
      }
    }

    // A ball in the launch lane that has come to rest rolls back onto the plunger and is fired again.
    // It is NOT set back to 'pending': a pending ball is only ever launched from the ready phase, so
    // a ball that wandered into the lane mid-ball would leave the game waiting on a ball nobody can
    // fire. It is fired from the very bottom of the lane so it reaches the orbit's mouth, and a ball
    // that has just come off the orbit cannot be taken by it again (that check is on lastRamp below).
    if (ball.x > table.bounds.laneInner + 4 && ball.y > 430 && Math.hypot(ball.vx, ball.vy) < LANE_REST_SPEED) {
      // A ball that is already inside a ramp is riding it, not resting in the lane.
      ball.laneReloads = (ball.laneReloads ?? 0) + 1;
      if (ball.laneReloads > LANE_RELOAD_LIMIT) {
        // Fired back and forth between the lane and the orbit too many times: the ball is dead.
        events.push({ type: 'ballLost', x: ball.x, y: ball.y });
        ball.state = 'dead';
        continue;
      }
      ball.x = LAUNCH.x;
      ball.y = LAUNCH.y;
      ball.vx = 0;
      ball.vy = -LAUNCH.maxSpeed;
      ball.launchedAt = world.time;
      ball.lastRamp = null;
      ball.lastRampAt = -9;
      events.push({ type: 'laneReload', x: ball.x, y: ball.y });
      continue;
    }

    // Ramp mouths: a fast ball crossing the mouth is taken by the ramp. A lane ramp only takes a ball
    // that is in the launch lane, so the orbit never swallows a ball on the playfield side.
    for (const ramp of table.ramps) {
      if (ramp.inLane && ball.x < table.bounds.laneInner) continue;
      const speed = Math.hypot(ball.vx, ball.vy);
      if (speed < ramp.enterSpeed) continue;
      if (ramp.dir && (ball.vx / speed) * ramp.dir.x + (ball.vy / speed) * ramp.dir.y < 0.2) continue;
      // A ball that has just left a ramp cannot immediately re-enter it.
      if (ball.lastRamp === ramp && world.time - (ball.lastRampAt ?? -9) < 0.5) continue;
      if (!inCircle(ball, ramp.mouth.x, ramp.mouth.y, ramp.mouth.r * MOUTH_REACH)) continue;
      ball.state = 'ramp';
      ball.ride = { ramp, t: 0, speed: Math.max(ramp.enterSpeed, Math.min(speed * 0.86, 1150)) };
      ball.vx = 0;
      ball.vy = 0;
      ramp.glow = 1;
      events.push({ type: 'rampEnter', ramp, x: ball.x, y: ball.y });
      break;
    }
    if (ball.state === 'ramp') continue;

    // Saucers: a slow ball inside one drops in and is held.
    for (const sensor of table.sensors) {
      if (!sensor.holds || sensor.held) continue;
      if (ball.lastSaucer === sensor && world.time - (ball.lastSaucerAt ?? -9) < 1.2) continue;
      if (!inCircle(ball, sensor.x, sensor.y, sensor.r)) continue;
      if (Math.hypot(ball.vx, ball.vy) > SAUCER_MAX_SPEED) continue;
      sensor.held = ball;
      sensor.flash = 1;
      sensor.glow = 1;
      ball.state = 'saucer';
      ball.saucer = sensor;
      ball.held = true;
      ball.x = sensor.x;
      ball.y = sensor.y;
      ball.vx = 0;
      ball.vy = 0;
      events.push({ type: 'saucer', sensor, x: ball.x, y: ball.y });
      break;
    }
    if (ball.state === 'saucer') continue;

    // The drain.
    if (ball.y > TABLE.drainY) {
      events.push({ type: 'drain', ball, x: ball.x, y: ball.y });
      world.balls.splice(index, 1);
      ball.state = 'dead';
      world.drains += 1;
      if (!world.touched.has(ball)) world.drainWithoutTouch += 1;
      continue;
    }

    // A ball the table gave up on (wedged past its shakes) leaves the same way a drained one does.
    if (ball.state === 'dead') {
      events.push({ type: 'drain', ball, x: ball.x, y: ball.y });
      world.balls.splice(index, 1);
      world.drains += 1;
      if (!world.touched.has(ball)) world.drainWithoutTouch += 1;
    }
  }

  return events;
}

export { CONTACT_COOL };
