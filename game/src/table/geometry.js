// The shapes a playfield is built from: wall segments, arcs, pop bumpers, posts, standup targets,
// step reads and the painter draws, so a table's shape and its art are never two sets of numbers.

/** A straight wall segment from (ax, ay) to (bx, by), thickness 2 * r. */
export function wall(ax, ay, bx, by, r = 9, restitution = 0.5) {
  return { kind: 'wall', ax, ay, bx, by, r, restitution, friction: 0.04, flash: 0 };
}

/** Wall segments along an arc from `from` to `to` radians around (cx, cy). */
export function arc(cx, cy, radius, from, to, steps = 14, r = 9, restitution = 0.5) {
  const parts = [];
  for (let i = 0; i < steps; i += 1) {
    const a0 = from + ((to - from) * i) / steps;
    const a1 = from + ((to - from) * (i + 1)) / steps;
    parts.push(
      wall(
        cx + Math.cos(a0) * radius,
        cy + Math.sin(a0) * radius,
        cx + Math.cos(a1) * radius,
        cy + Math.sin(a1) * radius,
        r,
        restitution,
      ),
    );
  }
  return parts;
}

/** A pop bumper: a solid circle that fires the ball away and scores every fresh hit. */
export function bumper(id, x, y, r, label) {
  return { kind: 'bumper', id, x, y, r, label, restitution: 1.06, cool: 0, glow: 0, hits: 0, flash: 0 };
}

/** A rubber post: small and bouncy, scores nothing, shapes the shots. */
export function post(x, y, r = 9) {
  return { kind: 'post', x, y, r, flash: 0 };
}

/** A standup target: a round face that lights one letter of the table's word when hit. */
export function standup(id, x, y, r, label) {
  return { kind: 'standup', id, x, y, r, label, cool: 0, lit: false, glow: 0, flash: 0 };
}

/** A drop target: a flat face that falls when hit and rises again when its bank resets. */
export function dropTarget(id, ax, ay, bx, by, label) {
  return { kind: 'target', id, ax, ay, bx, by, r: 7, label, cool: 0, down: 0, flash: 0 };
}

/** A slingshot: a rubber face that throws the ball off along (nx, ny) with `kick` extra speed. */
export function sling(id, ax, ay, bx, by, nx, ny, kick = 660) {
  return { kind: 'sling', id, ax, ay, bx, by, r: 8, nx, ny, kick, cool: 0, glow: 0 };
}

/**
 * A ramp: a mouth the ball enters, a path it travels while held, and an exit with a speed. The
 * rules capture the ball at the mouth, carry it along the path, then eject it at the exit.
 */
export function ramp(id, { label, mouth, path, exit, exitSpeed = 620, width = 34, scores = 8000, enterSpeed = 300, inLane = false, dir = null }) {
  return {
    kind: 'ramp',
    id,
    label,
    inLane,
    /** The direction a ball must be travelling to be taken by this ramp, or null for any. */
    dir,
    mouth,
    path,
    exit,
    exitSpeed,
    width,
    baseScore: scores,
    enterSpeed,
    length: Math.max(1, pathLength(path)),
    /** The point `t` along the ramp's own path, with its direction. */
    pointAt(t) {
      return pointAlong(path, t);
    },
    glow: 0,
    flash: 0,
  };
}

/** A round sensor: entering it reports the shot `id` to the rules (a saucer holds the ball). */
export function sensor(id, x, y, r, label, { holds = false } = {}) {
  return { kind: 'sensor', id, x, y, r, label, holds, cool: 0, glow: 0, flash: 0, held: null, hold: 0 };
}

/** Points along a cubic bezier, for a ramp's path. */
export function bezier(p0, p1, p2, p3, steps = 20) {
  const points = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const u = 1 - t;
    points.push({
      x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
      y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
    });
  }
  return points;
}

/** Points along a circle from `from` to `to` radians around (cx, cy). */
export function ringPoints(cx, cy, radius, from, to, steps = 24) {
  const points = [];
  for (let i = 0; i <= steps; i += 1) {
    const a = from + ((to - from) * i) / steps;
    points.push({ x: cx + Math.cos(a) * radius, y: cy + Math.sin(a) * radius });
  }
  return points;
}

/** The point `t` (0..1) along a polyline, with its unit direction there. */
export function pointAlong(points, t) {
  const clamped = t < 0 ? 0 : t > 1 ? 1 : t;
  const lengths = [];
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    const length = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    lengths.push(length);
    total += length;
  }
  let target = clamped * total;
  for (let i = 0; i < lengths.length; i += 1) {
    const length = lengths[i];
    const a = points[i];
    const b = points[i + 1] ?? points[i];
    if (target <= length || i === lengths.length - 1) {
      const f = length > 0 ? target / length : 0;
      return {
        x: a.x + (b.x - a.x) * f,
        y: a.y + (b.y - a.y) * f,
        dx: length > 0 ? (b.x - a.x) / length : 0,
        dy: length > 0 ? (b.y - a.y) / length : 1,
        angle: length > 0 ? Math.atan2(b.y - a.y, b.x - a.x) : Math.PI / 2,
      };
    }
    target -= length;
  }
  const last = points[points.length - 1];
  return { x: last.x, y: last.y, dx: 0, dy: 1, angle: Math.PI / 2 };
}

/** The total length of a polyline. */
export function pathLength(points) {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  return total;
}

/** A lit insert: a target the rules set lit or flashing to say "shoot me". */
export function insert(id, x, y, r, label, colour = 'accent') {
  return { kind: 'insert', id, x, y, r, label, colour, lit: false, flash: 0 };
}

/** A painted shape the painter draws under the toys: {kind, points, fill, alpha, ...extra}. */
export function decal(kind, points, fill, alpha = 1, extra = {}) {
  return { kind, points, fill, alpha, ...extra };
}
