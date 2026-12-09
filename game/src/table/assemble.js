// The shared chassis every machine is built on: the cabinet, the arch, the walls, rails, slings,
// flippers and drain, which every table needs and none should restate. Each machine adds its toys.

import {
  arc,
  bezier,
  bumper,
  decal,
  dropTarget,
  insert,
  pathLength,
  pointAlong,
  post,
  ramp,
  ringPoints,
  sensor,
  sling,
  standup,
  wall,
} from './geometry.js';
import { createFlipper } from '../engine/flipper.js';
import { THEMES } from '../config.js';

/** Playfield extents, in table units, that every machine shares. */
export const BOUNDS = {
  left: 28,
  right: 548,
  /** The launch lane's inner wall; everything left of it is the playfield. */
  laneInner: 500,
  laneFloorY: 700,
  /** The arch: a circle centred here whose top half is the ceiling. */
  dome: { x: 288, y: 296, r: 260 },
  drainY: 716,
  centreX: 288,
  flipperY: 602,
  flipperSpan: 96,
  flipperLength: 82,
  flipperR: 10,
  restAngle: 0.56,
  upAngle: -0.30,
};

/** Where a new ball rests, and how hard the plunger can throw it. */
export const LAUNCH = { x: 527, y: 672, minSpeed: 1450, maxSpeed: 2350 };

/**
 * The inlane rails, as numbers. `startY` is the height they leave the side walls at; the rail bends
 * off that straight line to end with its top surface on the flipper's face `along` up the arm (a third
 * of the flipper's 82 units), where the ball sits `seat` from the arm's axis. `endR` is the rail's own
 * radius at its tip, and `bend`/`tail` shape the bend: how far it holds the old line before turning,
 * and how far back from the end it has finished turning. Measured against the physics: with these, a
 * ball arriving at any inlane speed lands on the face at 20-50 units, always toward the tip.
 */
const INLANE = { startY: 470, along: 20, seat: 20.5, endR: 5, bend: 60, tail: 46, steps: 14 };

/** The geometry kit a machine's build function is handed, so a machine file imports nothing. */
export const KIT = {
  arc,
  bezier,
  bumper,
  decal,
  dropTarget,
  insert,
  pathLength,
  pointAlong,
  post,
  ramp,
  ringPoints,
  sensor,
  sling,
  standup,
  wall,
  launch: LAUNCH,
  bounds: BOUNDS,
};

/**
 * One inlane rail, as the segments of the shared chassis. The rail runs from the side wall down the
 * line the old straight rail took, then bends onto the flipper's own line and stops with its top
 * surface level with the flipper's face (`INLANE.along` up the arm), so a ball rolls off the rail and
 * straight onto the flipper with no step and no gap to fall through. `side` is -1 for the left rail.
 */
function inlaneRail(bounds, side) {
  const start = side === -1 ? { x: bounds.left, y: INLANE.startY } : { x: bounds.laneInner, y: INLANE.startY };
  // The straight run's aim, as the old rail had it, and the flipper's own frame.
  const aim = side === -1 ? { x: bounds.centreX - bounds.flipperSpan + 44, y: 584 } : { x: bounds.centreX + bounds.flipperSpan - 44, y: 584 };
  const pivot = { x: bounds.centreX + side * bounds.flipperSpan, y: bounds.flipperY };
  const arm = { x: -side * Math.cos(bounds.restAngle), y: Math.sin(bounds.restAngle) };
  const normal = { x: -side * Math.sin(bounds.restAngle), y: -Math.cos(bounds.restAngle) };
  // The end: the rail's body sits inside the flipper's own body, so its top surface is level with the
  // flipper's face and a ball rolling off it is already seated on the flipper.
  const endPerp = bounds.flipperR - INLANE.endR;
  const end = {
    x: pivot.x + arm.x * INLANE.along + normal.x * endPerp,
    y: pivot.y + arm.y * INLANE.along + normal.y * endPerp,
  };
  const aimLength = Math.hypot(aim.x - start.x, aim.y - start.y);
  const run = { x: (aim.x - start.x) / aimLength, y: (aim.y - start.y) / aimLength };
  const control1 = { x: start.x + run.x * INLANE.bend, y: start.y + run.y * INLANE.bend };
  const control2 = { x: end.x - arm.x * INLANE.tail, y: end.y - arm.y * INLANE.tail };
  const parts = [];
  let previous = start;
  for (let i = 1; i <= INLANE.steps; i += 1) {
    const t = i / INLANE.steps;
    const u = 1 - t;
    const point = {
      x: u * u * u * start.x + 3 * u * u * t * control1.x + 3 * u * t * t * control2.x + t * t * t * end.x,
      y: u * u * u * start.y + 3 * u * u * t * control1.y + 3 * u * t * t * control2.y + t * t * t * end.y,
    };
    // The radius tapers to the end, so the rail's top surface stays on the flipper's face.
    const radius = 9 + (INLANE.endR - 9) * t;
    parts.push(wall(previous.x, previous.y, point.x, point.y, radius, 0.22));
    previous = point;
  }
  return parts;
}

/** The shared cabinet, lane, orbit, funnels, slingshots and flippers, added to `table`. */
function addChassis(table) {
  const b = BOUNDS;
  const c = b.dome;

  // The cabinet: the arch over the top, and a side rail down each side.
  table.walls.push(...arc(c.x, c.y, c.r, Math.PI, Math.PI * 2, 56, 9, 0.5));
  table.walls.push(wall(b.left, c.y, b.left, b.laneFloorY, 9));
  table.walls.push(wall(b.right, c.y, b.right, b.laneFloorY, 9));

  // The launch lane: its inner wall, its floor.
  table.walls.push(wall(b.laneInner, b.laneFloorY, b.laneInner, 404, 8));
  table.walls.push(wall(b.laneInner, b.laneFloorY, b.right, b.laneFloorY, 6));

  // The orbit: up the lane, over the top-right corner, and out well inside the playfield, heading
  // down and left, so the ball comes back into the open field and never straight back into the lane.
  table.ramps.push(
    ramp('orbit', {
      label: 'orbit',
      mouth: { x: 526, y: 500, r: 32 },
      dir: { x: 0, y: -1 },
      path: bezier({ x: 526, y: 500 }, { x: 532, y: 250 }, { x: 512, y: 168 }, { x: 404, y: 136 }),
      exit: { x: 404, y: 136, dx: -0.34, dy: 0.94 },
      exitSpeed: 300,
      scores: 4000,
      enterSpeed: 300,
      inLane: true,
    }),
  );

  // The two inlane rails: from each side rail, down and along the flipper's own line, ending with
  // their top surface on the flipper's face at the base third. See inlaneRail for why the end curls.
  table.walls.push(...inlaneRail(b, -1));
  table.walls.push(...inlaneRail(b, 1));

  // The slingshots, nested above the funnels. Each rubber stops short of the funnel rail and leaves a
  // ball-wide gap open on both sides: an end reaching the rail made a wedge no flip could reach.
  table.slings.push(sling('sling-l', 116, 452, 176, 500, 0.62, -0.79, 800));
  table.slings.push(sling('sling-r', 412, 452, 352, 500, -0.62, -0.79, 800));

  table.flippers.push(
    createFlipper({
      x: b.centreX - b.flipperSpan,
      y: b.flipperY,
      length: b.flipperLength,
      r: b.flipperR,
      down: b.restAngle,
      up: b.upAngle,
      side: -1,
      label: 'left',
    }),
    createFlipper({
      x: b.centreX + b.flipperSpan,
      y: b.flipperY,
      length: b.flipperLength,
      r: b.flipperR,
      down: Math.PI - b.restAngle,
      up: Math.PI - b.upAngle,
      side: 1,
      label: 'right',
    }),
  );
}

/**
 * Assemble the machine `spec` describes. A spec is {theme, build(table, KIT)}: the shared chassis
 * goes in first, then the spec places its toys. Returns the table the physics and painter read.
 */
export function createMachine(spec) {
  const theme = typeof spec.theme === 'string' ? THEMES.find((t) => t.id === spec.theme) ?? THEMES[0] : spec.theme;
  const table = {
    theme,
    bounds: BOUNDS,
    walls: [],
    flippers: [],
    slings: [],
    bumpers: [],
    posts: [],
    standups: [],
    targets: [],
    ramps: [],
    sensors: [],
    inserts: [],
    decals: [],
    /** The letter bank: one standup per letter of the theme's word, in order. */
    bank: [],
    zones: {},
    spec,
    /** Place the theme's four letters on standups at `positions`, in the theme's word order. */
    zipLetters(positions) {
      const letters = table.theme.word.split('');
      positions.forEach(([x, y], index) => {
        const target = standup(`letter-${index}`, x, y, 15, letters[index]);
        table.standups.push(target);
        table.bank.push(target);
      });
    },
  };
  addChassis(table);
  spec.build(table, KIT);
  return table;
}
