// Ball physics: one circle against capsules (walls, rails, flippers) and circles (bumpers, posts).
// Never reads a clock: it is called once per fixed step and reports every contact as an event.

/** Ball radius in playfield units. */
export const BALL_RADIUS = 10.5;

/** The fastest a ball may travel, in units a second: keeps a fast shot inside one substep. */
export const MAX_BALL_SPEED = 2400;

/** Share of the tangential velocity a bounce keeps: a ball rolls on, it does not skid. */
const TANGENT_KEEP = 0.92;

/** How long a bumper, sling or target ignores further contacts after it fires, in seconds. */
export const CONTACT_COOL = 0.075;

/** Below this speed a rolling ball gets a nudge, so it never freezes on a slope. */
const MIN_ROLL_SPEED = 34;

/**
 * A ball below this speed counts as resting, and one that stays inside STALL_RADIUS of where it was
 * STALL_LIMIT seconds ago counts as stalled however fast it is jittering. Either way the table is
 * shaken (see the end of stepBall): a ball caught in a pocket between two toys would otherwise
 * bounce in place for ever, and the game would wait on a ball that can never drain.
 */
const REST_SPEED = 48;
/** How long a ball may rest before the table is shaken, in seconds. */
const REST_LIMIT = 1.1;
/** How far a ball must travel in STALL_LIMIT seconds to count as moving, and that window. */
const STALL_RADIUS = 26;
const STALL_LIMIT = 2.4;
/** How hard the shake throws a wedged ball, in units a second. */
const SHAKE_SPEED = 420;
/** How many shakes a ball gets before it is called lost, so a pocket can never hold up a game. */
const SHAKE_LIMIT = 5;

/** Nearest point to (x, y) on the segment a-b, as {x, y, t}; t is 0 at a and 1 at b. */
export function closestOnSegment(x, y, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSq = dx * dx + dy * dy;
  let t = lengthSq > 1e-9 ? ((x - ax) * dx + (y - ay) * dy) / lengthSq : 0;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  return { x: ax + dx * t, y: ay + dy * t, t };
}

/** Reflect the ball off a normal; returns the speed it arrived with along that normal. */
function reflect(ball, nx, ny, restitution, friction, surfaceVx, surfaceVy) {
  const relVx = ball.vx - surfaceVx;
  const relVy = ball.vy - surfaceVy;
  const normalSpeed = relVx * nx + relVy * ny;
  if (normalSpeed > 0) return 0;
  const tangentX = relVx - nx * normalSpeed;
  const tangentY = relVy - ny * normalSpeed;
  const keep = 1 - friction * (1 - TANGENT_KEEP);
  ball.vx = tangentX * keep - nx * normalSpeed * restitution + surfaceVx;
  ball.vy = tangentY * keep - ny * normalSpeed * restitution + surfaceVy;
  return -normalSpeed;
}

/**
 * Push `ball` out of a capsule of radius `radius` and bounce it. `surface` is the velocity of the
 * body that hit it ({vx, vy}); leave it out for a wall that does not move. Returns the impact speed
 * along the normal (0 when there was no contact).
 */
export function bounceCapsule(ball, ax, ay, bx, by, radius, restitution, friction, surface) {
  const near = closestOnSegment(ball.x, ball.y, ax, ay, bx, by);
  let nx = ball.x - near.x;
  let ny = ball.y - near.y;
  let distance = Math.hypot(nx, ny);
  const reach = ball.r + radius;
  if (distance >= reach) return 0;
  if (distance < 1e-6) {
    // Dead centre on the line: push out along the segment's own normal so the ball never sticks.
    const dx = bx - ax;
    const dy = by - ay;
    const length = Math.hypot(dx, dy) || 1;
    nx = -dy / length;
    ny = dx / length;
    distance = 1e-6;
  } else {
    nx /= distance;
    ny /= distance;
  }
  ball.x += nx * (reach - distance);
  ball.y += ny * (reach - distance);
  return reflect(ball, nx, ny, restitution, friction, surface ? surface.vx : 0, surface ? surface.vy : 0);
}

/** The same for a solid circle (bumper, post, standup face). */
export function bounceCircle(ball, cx, cy, radius, restitution, friction, surface) {
  let nx = ball.x - cx;
  let ny = ball.y - cy;
  let distance = Math.hypot(nx, ny);
  const reach = ball.r + radius;
  if (distance >= reach) return 0;
  if (distance < 1e-6) {
    nx = 0;
    ny = -1;
    distance = 1e-6;
  } else {
    nx /= distance;
    ny /= distance;
  }
  ball.x += nx * (reach - distance);
  ball.y += ny * (reach - distance);
  return reflect(ball, nx, ny, restitution, friction, surface ? surface.vx : 0, surface ? surface.vy : 0);
}

/** Whether a ball's centre is inside the circle (cx, cy, r) grown by `pad`. */
export function inCircle(ball, cx, cy, r, pad = 0) {
  return Math.hypot(ball.x - cx, ball.y - cy) < r + pad;
}

/** Advance one ball by `dt` seconds under `gravity` and resolve every contact on `table`. */
export function stepBall(ball, table, dt, gravity, events) {
  if (ball.held) return;

  ball.vy += gravity * dt;
  ball.vx *= 1 - 0.06 * dt;
  ball.vy *= 1 - 0.02 * dt;

  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > MAX_BALL_SPEED) {
    ball.vx *= MAX_BALL_SPEED / speed;
    ball.vy *= MAX_BALL_SPEED / speed;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.roll += Math.hypot(ball.vx, ball.vy) * dt;

  for (let i = 0; i < table.walls.length; i += 1) {
    const w = table.walls[i];
    const impact = bounceCapsule(ball, w.ax, w.ay, w.bx, w.by, w.r, w.restitution, w.friction);
    if (impact > 260) events.push({ type: 'wall', speed: impact, x: ball.x, y: ball.y });
  }

  for (let i = 0; i < table.bumpers.length; i += 1) {
    const b = table.bumpers[i];
    const impact = bounceCircle(ball, b.x, b.y, b.r, b.restitution, 0.02);
    if (impact > 14 && b.cool <= 0) {
      b.cool = CONTACT_COOL;
      b.flash = 1;
      events.push({ type: 'bumper', at: b, speed: impact, x: ball.x, y: ball.y });
    }
  }

  for (let i = 0; i < table.posts.length; i += 1) {
    const p = table.posts[i];
    const impact = bounceCircle(ball, p.x, p.y, p.r, 0.62, 0.1);
    if (impact > 200) events.push({ type: 'post', speed: impact, x: ball.x, y: ball.y });
  }

  for (let i = 0; i < table.standups.length; i += 1) {
    const s = table.standups[i];
    const impact = bounceCircle(ball, s.x, s.y, s.r, 0.5, 0.08);
    if (impact > 14 && s.cool <= 0) {
      s.cool = CONTACT_COOL;
      s.flash = 1;
      events.push({ type: 'standup', at: s, speed: impact, x: ball.x, y: ball.y });
    }
  }

  for (let i = 0; i < table.targets.length; i += 1) {
    const t = table.targets[i];
    if (t.down > 0.6) continue;
    const impact = bounceCapsule(ball, t.ax, t.ay, t.bx, t.by, t.r, 0.4, 0.14);
    if (impact > 14 && t.cool <= 0) {
      t.cool = CONTACT_COOL;
      t.flash = 1;
      events.push({ type: 'target', at: t, speed: impact, x: ball.x, y: ball.y });
    }
  }

  for (let i = 0; i < table.slings.length; i += 1) {
    const s = table.slings[i];
    const impact = bounceCapsule(ball, s.ax, s.ay, s.bx, s.by, s.r, 0.24, 0.08);
    // A real slingshot fires on any touch, however slow: it is the rubber, not the ball's speed, that
    // throws the ball. Waiting for a fast ball let one come to rest against the rubber, where the
    // sling never fired and no flip could reach it.
    if (impact > 0 && s.cool <= 0) {
      s.cool = CONTACT_COOL;
      s.glow = 1;
      ball.vx += s.nx * s.kick;
      ball.vy += s.ny * s.kick;
      events.push({ type: 'sling', at: s, speed: impact, x: ball.x, y: ball.y });
    }
  }

  let onHeldFlipper = false;
  for (let i = 0; i < table.flippers.length; i += 1) {
    const flipper = table.flippers[i];
    const tipX = flipper.x + Math.cos(flipper.angle) * flipper.length;
    const tipY = flipper.y + Math.sin(flipper.angle) * flipper.length;
    const near = closestOnSegment(ball.x, ball.y, flipper.x, flipper.y, tipX, tipY);
    if (Math.hypot(ball.x - near.x, ball.y - near.y) >= ball.r + flipper.r) continue;
    // A ball touching a held flipper is cradled, not wedged: the player is holding it there.
    if (flipper.held) onHeldFlipper = true;
    const surface = {
      vx: -flipper.omega * (near.y - flipper.y),
      vy: flipper.omega * (near.x - flipper.x),
    };
    const impact = bounceCapsule(ball, flipper.x, flipper.y, tipX, tipY, flipper.r, 0.26, 0.12, surface);
    if (impact > 14) {
      flipper.flash = 1;
      events.push({ type: 'flipper', at: flipper, speed: impact, swing: Math.abs(flipper.omega), x: ball.x, y: ball.y });
    }
  }

  // A ball that has slowed to nothing on a slope gets a nudge downhill, so it never freezes.
  if (Math.hypot(ball.vx, ball.vy) < MIN_ROLL_SPEED) {
    ball.vx += (ball.vx >= 0 ? 1 : -1) * MIN_ROLL_SPEED * dt * 1.6;
    ball.vy += MIN_ROLL_SPEED * dt * 1.6;
  }

  // A ball wedged in a pocket never drains, and the game would wait on it forever. Once it has rested,
  // or jittered inside one small circle, long enough the table shakes it: each shake throws it harder
  // and to the other side, and after SHAKE_LIMIT tries it is called lost. The direction comes from the
  // ball's id and shake count, never a clock, so the same seed still replays the same game. A ball on a
  // held flipper is the exception: it is exactly where the player is holding it, and shaking it off
  // would take away the cradle, so it is neither shaken nor counted as wedged.
  const resting = Math.hypot(ball.vx, ball.vy) < REST_SPEED;
  const stalled = Math.hypot(ball.x - ball.stallX, ball.y - ball.stallY) < STALL_RADIUS;
  if (onHeldFlipper) {
    ball.restTimer = 0;
    ball.stallTimer = 0;
  } else {
    ball.restTimer = resting ? ball.restTimer + dt : 0;
    ball.stallTimer = stalled ? ball.stallTimer + dt : 0;
  }
  if (!stalled) {
    ball.stallX = ball.x;
    ball.stallY = ball.y;
  }
  if (!onHeldFlipper && (ball.restTimer >= REST_LIMIT || ball.stallTimer >= STALL_LIMIT)) {
    ball.restTimer = 0;
    ball.stallTimer = 0;
    ball.shakes += 1;
    if (ball.shakes > SHAKE_LIMIT) {
      events.push({ type: 'ballLost', x: ball.x, y: ball.y });
      ball.state = 'dead';
      return;
    }
    const side = (ball.id + ball.shakes) % 2 === 0 ? 1 : -1;
    ball.vx = side * (SHAKE_SPEED * 0.55 + ball.shakes * 110);
    ball.vy = -(SHAKE_SPEED + ball.shakes * 90);
    events.push({ type: 'shake', x: ball.x, y: ball.y });
  }
}

/** A new ball at (x, y). */
export function createBall(x, y, id = 0) {
  return {
    id,
    x,
    y,
    vx: 0,
    vy: 0,
    r: BALL_RADIUS,
    roll: 0,
    spin: 0,
    held: false,
    /** Set while a ramp carries it: {ramp, t}. */
    ride: null,
    /** Set while a saucer holds it: the sensor. */
    saucer: null,
    glow: 0,
    trail: [],
    /** How long it has rested or jittered in one place, and how many times it was shaken loose. */
    restTimer: 0,
    stallTimer: 0,
    stallX: x,
    stallY: y,
    shakes: 0,
  };
}
