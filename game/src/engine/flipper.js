// A flipper: an arm that pivots with real angular speed.

/** How fast the arm accelerates toward its target, radians a second squared. */
const RISE_ACCEL = 210;
const FALL_ACCEL = 135;
/** The most the arm turns, radians a second, and so the most speed it can hand a ball. */
const MAX_OMEGA = 34;
/** How far past its stop the arm may be pushed by momentum before it gives up, radians. */
const OVERRUN = 0.05;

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
  if (Math.abs(delta) > 1e-4) {
    const accel = held ? RISE_ACCEL : FALL_ACCEL;
    flipper.omega += Math.sign(delta) * accel * dt;
  } else {
    flipper.omega *= 0.55;
  }
  flipper.omega = Math.max(-MAX_OMEGA, Math.min(MAX_OMEGA, flipper.omega));
  flipper.angle += flipper.omega * dt;

  // The stops: the arm may swing a little past its target (a springy rubber stop) and then must not
  // keep accelerating away from where it is meant to be.
  const low = Math.min(flipper.down, flipper.up) - OVERRUN;
  const high = Math.max(flipper.down, flipper.up) + OVERRUN;
  if (flipper.angle < low) {
    flipper.angle = low;
    if (flipper.omega < 0) flipper.omega *= -0.2;
  } else if (flipper.angle > high) {
    flipper.angle = high;
    if (flipper.omega > 0) flipper.omega *= -0.2;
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
