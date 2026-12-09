// The one gimmick each machine has: the thing that changes how it plays and that no other machine
// shares. Each has its own gauge and its own way to be fired.

import { clamp } from '../util/math.js';

/** Build the gimmick state for a theme id. */
export function createGimmick(themeId) {
  const base = {
    themeId,
    /** 0..1: how far through the gauge is. */
    gauge: 0,
    /** Seconds until the gimmick's next automatic event, and how long its effect lasts. */
    timer: 0,
    active: false,
    /** For The Tip: how many charges are left this ball. */
    charges: 0,
    /** For The Spin: which quarter turn the reactor sits at. */
    quarter: 0,
    /** A one-line description the select screen prints. */
    name: '',
    blurb: '',
  };
  switch (themeId) {
    case 'tidewater':
      return { ...base, name: 'The Tide', blurb: 'Score to raise the water; the tide turns and the ball floats.' };
    case 'orbital':
      return { ...base, name: 'The Spin', blurb: 'The reactor turns the table every 18 seconds.' };
    case 'foundry':
    default:
      return { ...base, name: 'The Tip', blurb: 'Press N to tip the crucible and reverse gravity.' };
  }
}


/** Reset the gimmick at the start of a ball. */
export function resetGimmick(gimmick, table) {
  const before = { ...gimmick };
  Object.assign(gimmick, createGimmick(before.themeId));
  gimmick.quarter = before.quarter ?? 0;
  if (gimmick.themeId === 'foundry') gimmick.charges = 1;
  if (gimmick.themeId === 'orbital') applyQuarterTurn(table, gimmick.quarter);
}

/** Move the reactor's bumpers to the quarter turn `quarter` (0..3), around the ring's centre. */
export function applyQuarterTurn(table, quarter) {
  const ring = table.zones.reactor;
  if (!ring) return;
  const centre = { x: ring.x, y: ring.y };
  const shapes = [
    { x: 0, y: -72 },
    { x: -88, y: 0 },
    { x: 88, y: 0 },
    { x: 0, y: 72 },
  ];
  table.bumpers.forEach((bumper, index) => {
    const shape = shapes[index % shapes.length];
    const angle = (Math.PI / 2) * quarter;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    bumper.x = centre.x + shape.x * cos - shape.y * sin;
    bumper.y = centre.y + shape.x * sin + shape.y * cos;
  });
}

/**
 * Advance the gimmick by `dt` seconds. `ctx` carries what it needs to reach the world: {world,
 * rules, table, events}. Returns nothing; the effects are written onto the world and the rules.
 */
export function stepGimmick(gimmick, dt, ctx) {
  const { world, rules } = ctx;
  switch (gimmick.themeId) {
    case 'foundry': {
      // The Tip: a charge per ball; tipping reverses gravity for four seconds.
      if (gimmick.active) {
        gimmick.timer = Math.max(0, gimmick.timer - dt);
        gimmick.gauge = gimmick.timer / 4;
        if (gimmick.timer === 0) {
          gimmick.active = false;
          world.gravityScale = 1;
        }
      }
      break;
    }
    case 'tidewater': {
      // The Tide: score raises the water; the tide turns on its own clock and floats the ball.
      gimmick.gauge = clamp(rules.score / 400000, 0, 1);
      gimmick.timer = Math.max(0, gimmick.timer - dt);
      if (gimmick.timer === 0 && !gimmick.active) {
        gimmick.active = true;
        gimmick.timer = 8;
        world.gravityScale = 0.58;
        rules.awards.push({ points: 0, label: 'The tide turns' });
      } else if (gimmick.active && gimmick.timer === 0) {
        gimmick.active = false;
        gimmick.timer = 26;
        world.gravityScale = 1;
        rules.awards.push({ points: 0, label: 'Slack water' });
      }
      if (!gimmick.active && gimmick.timer === 0) gimmick.timer = 26;
      break;
    }
    case 'orbital': {
      // The Spin: the reactor turns a quarter turn; the board rearranges under the player.
      gimmick.timer = Math.max(0, gimmick.timer - dt);
      gimmick.gauge = 1 - gimmick.timer / 18;
      if (gimmick.timer === 0) {
        gimmick.timer = 18;
        gimmick.quarter = (gimmick.quarter + 1) % 4;
        applyQuarterTurn(ctx.table, gimmick.quarter);
        rules.awards.push({ points: 0, label: 'The reactor turns' });
      }
      break;
    }
    default:
      break;
  }
}

/** The player pressed the gimmick's button. Returns a line to show, or null if nothing happened. */
export function fireGimmick(gimmick, ctx) {
  if (gimmick.themeId !== 'foundry') return null;
  if (gimmick.charges <= 0 || gimmick.active) return null;
  gimmick.charges -= 1;
  gimmick.active = true;
  gimmick.timer = 4;
  gimmick.gauge = 1;
  ctx.world.gravityScale = -1;
  return 'The crucible tips: gravity reversed';
}
