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

  // The two inlane rails: from each side rail down over the middle of that flipper's face, so a ball
  // is delivered onto the flipper and rolls toward its tip instead of settling at the pivot.
  table.walls.push(wall(b.left, 470, 236, 584, 9, 0.22));
  table.walls.push(wall(b.laneInner, 470, 340, 584, 9, 0.22));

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
