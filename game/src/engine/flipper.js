// A flipper: an arm that pivots with real angular speed.

/** How fast the arm accelerates toward its target, radians a second squared. */
const RISE_ACCEL = 210;
const FALL_ACCEL = 135;
/** The most the arm turns, radians a second, and so the most speed it can hand a ball. */
const MAX_OMEGA = 34;
/**
 * How hard the arm sheds speed as it nears its target, radians a second squared. The arm is allowed
 * at most sqrt(2 * BRAKE_ACCEL * remaining angle), which is the speed it can still stop from before
 * the stop, so it arrives at its target with nothing left to carry it past.
 */
const BRAKE_ACCEL = 1400;

/**
 * One flipper. `x`, `y` is the pivot; `down` is its resting angle and `up` its raised angle, in
 * radians in screen space; `side` is -1 for the left flipper and 1 for the right.
 */
export function createFlipper({ x, y, length, r, down, up, side, label }) {
  return {
    kind: 'flipper',
    x,
    y,
    length,
    r,
    down,
    up,
    side,
    label,
    angle: down,
    omega: 0,
    held: false,
    glow: 0,
    flash: 0,
  };
}

/** Advance one flipper by `dt` seconds toward its target angle, given whether its button is held. */
export function stepFlipper(flipper, held, dt) {
  flipper.held = held;
  const target = held ? flipper.up : flipper.down;
  const delta = target - flipper.angle;
  const dir = delta > 0 ? 1 : delta < 0 ? -1 : 0;

  if (dir === 0) {
    // Already on the stop: the arm is dead there, so nothing accelerates it off again.
    flipper.angle = target;
    flipper.omega = 0;
  } else {
    const accel = held ? RISE_ACCEL : FALL_ACCEL;
    // The button may change mid-swing; omega then points away from the new target and this same
    // term brakes it before it turns around.
    let omega = flipper.omega + dir * accel * dt;
    if (omega * dir > 0) {
      // Brake on the way in, so the arm arrives at its stop instead of slamming into it: the fastest
      // it may travel is what it can still shed over the angle left, and never more than MAX_OMEGA.
      const arrival = Math.sqrt(2 * BRAKE_ACCEL * Math.abs(delta));
      omega = dir * Math.min(Math.abs(omega), Math.min(MAX_OMEGA, arrival));
    } else {
      omega = Math.max(-MAX_OMEGA, Math.min(MAX_OMEGA, omega));
    }
    flipper.angle += omega * dt;
    if ((target - flipper.angle) * dir <= 0) {
      // The stop. The arm lands on it and holds: no reflection, so a held button cannot set the arm
      // buzzing against the stop and micro-kick a ball trapped on it.
      flipper.angle = target;
      omega = 0;
    }
    flipper.omega = omega;
  }

  if (flipper.glow > 0) flipper.glow = Math.max(0, flipper.glow - dt * 3.2);
  if (flipper.flash > 0) flipper.flash = Math.max(0, flipper.flash - dt * 4);
}

/** Where the arm's tip is. */
export function flipperTip(flipper) {
  return {
    x: flipper.x + Math.cos(flipper.angle) * flipper.length,
    y: flipper.y + Math.sin(flipper.angle) * flipper.length,
  };
}
