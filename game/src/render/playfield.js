// The painted surface of a table: the cabinet floor, each machine's own motif, the rails and
// posts, never claim a target is somewhere the ball will not bounce off.

import { capsule, darken, glow, lighten, mix, plate, trackedText, withAlpha } from './brush.js';
import { FONT } from '../config.js';
import { paintMotif } from './motifs.js';
import { paintDecals, paintInserts, paintPosts, paintTargets, paintStandups, paintBumpers, paintRamps, paintSaucers, paintSlings } from './toys.js';

/** Paint the whole playfield: floor, motif, rails, toys, inserts. */
export function paintPlayfield(ctx, table, time) {
  const theme = table.theme;
  paintFloor(ctx, table, theme);
  paintRichness(ctx, table, theme, time);
  paintMotif(ctx, table, theme, time);
  paintDecals(ctx, table, theme);
  paintInserts(ctx, table, theme, time);
  paintPosts(ctx, table, theme);
  paintTargets(ctx, table, theme);
  paintStandups(ctx, table, theme);
  paintBumpers(ctx, table, theme, time);
  paintRamps(ctx, table, theme, time);
  paintSaucers(ctx, table, theme, time);
  paintSlings(ctx, table, theme);
  paintFlippers(ctx, table, theme);
  paintRails(ctx, table, theme);
  paintApron(ctx, table, theme);
}

/** The cabinet floor: a dark plate with a vignette, so the lit toys read against it. */
function paintFloor(ctx, table, theme) {
  const w = 576;
  const h = 720;
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, lighten(theme.deep, 0.16));
  grad.addColorStop(0.45, lighten(theme.bg, 0.22));
  grad.addColorStop(1, lighten(theme.bg, 0.05));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  // A soft pool of light behind the toy cluster.
  const pool = ctx.createRadialGradient(288, 260, 40, 288, 300, 340);
  pool.addColorStop(0, withAlpha(theme.surface, 0.55));
  pool.addColorStop(1, withAlpha(theme.bg, 0));
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, w, h);
}

/** Flippers: a steel bat with a rubber face, which lights along its striking edge as it swings. */
function paintFlippers(ctx, table, theme) {
  for (const f of table.flippers) {
    const tipX = f.x + Math.cos(f.angle) * f.length;
    const tipY = f.y + Math.sin(f.angle) * f.length;
    const heat = Math.min(1, Math.abs(f.omega) / 26 + f.flash * 0.25);
    // The direction the striking face points, which is perpendicular to the bat, toward the centre.
    const perpX = Math.sin(f.angle) * f.side;
    const perpY = -Math.cos(f.angle) * f.side;
    ctx.save();
    // The shadow the bat casts.
    capsule(ctx, f.x + 4, f.y + 6, tipX + 4, tipY + 6, f.r);
    ctx.strokeStyle = withAlpha('#000000', 0.55);
    // The steel body.
    capsule(ctx, f.x, f.y, tipX, tipY, f.r);
    const grad = ctx.createLinearGradient(f.x - perpX * f.r, f.y - perpY * f.r, f.x + perpX * f.r, f.y + perpY * f.r);
    grad.addColorStop(0, darken(theme.metal, 0.45));
    grad.addColorStop(0.4, lighten(theme.metal, 0.25));
    grad.addColorStop(1, darken(theme.metal, 0.3));
    ctx.strokeStyle = grad;
    // The rubber face along the striking side, which is what the ball touches.
    capsule(ctx, f.x + perpX * f.r * 0.72, f.y + perpY * f.r * 0.72, tipX + perpX * f.r * 0.72, tipY + perpY * f.r * 0.72, f.r * 0.32);
    ctx.strokeStyle = heat > 0.15 ? lighten(theme.accent, 0.35) : mix(theme.accentDeep, theme.edge, 0.3);
    if (heat > 0.15) glow(ctx, (f.x + tipX) / 2, (f.y + tipY) / 2, f.length * 0.9, theme.accent, (heat - 0.15) * 0.55);
    // The pivot: a hub with a bolt in it.
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r * 1.25, 0, Math.PI * 2);
    const hub = ctx.createRadialGradient(f.x - 2, f.y - 3, 1, f.x, f.y, f.r * 1.25);
    hub.addColorStop(0, lighten(theme.metalLight, 0.2));
    hub.addColorStop(1, darken(theme.metal, 0.6));
    ctx.fillStyle = hub;
    ctx.fill();
    ctx.strokeStyle = withAlpha(theme.metalLight, 0.45);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r * 0.34, 0, Math.PI * 2);
    ctx.fillStyle = darken(theme.edge, 0.1);
    ctx.fill();
    ctx.restore();
  }
}

/** Rails: every wall, drawn as a chrome rail with a dark shadow under it. */
function paintRails(ctx, table, theme) {
  ctx.save();
  ctx.lineCap = 'round';
  for (const w of table.walls) {
    // Shadow.
    capsule(ctx, w.ax, w.ay + 4, w.bx, w.by + 4, w.r);
    ctx.strokeStyle = withAlpha('#000000', 0.5);
    // Body.
    capsule(ctx, w.ax, w.ay, w.bx, w.by, w.r);
    const grad = ctx.createLinearGradient(w.ax, w.ay - w.r, w.bx, w.by + w.r);
    grad.addColorStop(0, lighten(theme.metal, 0.3));
    grad.addColorStop(0.5, theme.metal);
    grad.addColorStop(1, darken(theme.metal, 0.55));
    ctx.strokeStyle = grad;
    // The highlight along the top.
    capsule(ctx, w.ax, w.ay - w.r * 0.45, w.bx, w.by - w.r * 0.45, w.r * 0.22);
    ctx.strokeStyle = withAlpha(theme.metalLight, 0.35);
  }
  ctx.restore();
}

/** The apron: the plate across the bottom, carrying the maker's name and the flipper button labels. */
function paintApron(ctx, table, theme) {
  const theme2 = theme;
  ctx.save();
  const grad = ctx.createLinearGradient(0, 640, 0, 720);
  grad.addColorStop(0, withAlpha(theme2.edge, 0));
  grad.addColorStop(0.4, withAlpha(theme2.edge, 0.85));
  grad.addColorStop(1, theme2.edge);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(28, 646);
  ctx.lineTo(548, 646);
  ctx.lineTo(548, 716);
  ctx.lineTo(28, 716);
  ctx.closePath();
  ctx.fill();
  // The maker's plate, set into the middle of the apron.
  plate(ctx, 176, 664, 224, 34, 6, withAlpha(theme2.plate, 0.9), withAlpha(theme2.metal, 0.5), 1.5);
  trackedText(ctx, 'LIT PLAYFIELD', 288, 676, {
    font: `700 13px ${FONT.display}`,
    colour: theme2.metalLight,
    align: 'center',
    tracking: 5,
  });
  trackedText(ctx, theme2.name.toUpperCase(), 288, 691, {
    font: `600 9px ${FONT.body}`,
    colour: withAlpha(theme2.dim, 0.9),
    align: 'center',
    tracking: 3,
  });
  ctx.restore();
}

/** The ball itself, with its trail, drawn above everything. */
export function paintBall(ctx, ball, table, time) {
  const theme = table.theme;
  if (ball.state === 'ramp' && ball.ride) {
    // On a ramp the ball rides above the playfield: draw it smaller and higher.
    const at = ball.ride.ramp.pointAt(Math.min(1, ball.ride.t));
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.ellipse(at.x, at.y + 12, ball.r * 0.9, ball.r * 0.4, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#000000';
    ctx.fill();
    ctx.restore();
    glow(ctx, at.x, at.y, ball.r * 2.6, theme.hot, 0.3);
    ctx.save();
    ctx.globalAlpha = 0.85;
    steelBallAt(ctx, at.x, at.y - 4, ball.r * 0.86);
    ctx.restore();
    return;
  }
  // The trail: a few ghost positions, fainter as they age.
  if (!ball.trail) ball.trail = [];
  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 7) ball.trail.shift();
  ctx.save();
  for (let i = 0; i < ball.trail.length; i += 1) {
    const t = ball.trail[i];
    const a = (i / ball.trail.length) * 0.22;
    ctx.fillStyle = withAlpha(theme.metalLight, a);
    ctx.beginPath();
    ctx.arc(t.x, t.y, ball.r * (0.5 + (i / ball.trail.length) * 0.4), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // The shadow on the floor.
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + 5, ball.r * 0.95, ball.r * 0.75, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#000000';
  ctx.fill();
  ctx.restore();
  steelBallAt(ctx, ball.x, ball.y, ball.r, theme.metalLight);
}

function steelBallAt(ctx, x, y, r, tint = '#ffffff') {
  const grad = ctx.createRadialGradient(x - r * 0.36, y - r * 0.42, r * 0.1, x, y, r);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.3, mix(tint, '#ffffff', 0.6));
  grad.addColorStop(0.75, '#98a4b0');
  grad.addColorStop(1, '#2c343d');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.34, y - r * 0.4, r * 0.22, r * 0.15, -0.6, 0, Math.PI * 2);
  ctx.fill();
}

/** Cabinet richness: centre medallion, lamp-insert rows, chevron lanes, sparkle field.
 *  Pure paint under the toys — the rivals' tables read dense and lit, never dark and empty. */
function paintRichness(ctx, table, theme, time) {
  ctx.save();
  // Sparkle field across the whole cabinet.
  for (let i = 0; i < 90; i += 1) {
    const x = ((i * 173) % 540) + 18;
    const y = ((i * 271) % 660) + 24;
    const tw = 0.25 + 0.55 * Math.abs(Math.sin(time * 1.7 + i * 1.3));
    ctx.fillStyle = withAlpha(theme.hot, 0.16 * tw);
    ctx.beginPath();
    ctx.arc(x, y, 1.6 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  // Centre medallion behind the jackpot saucer: concentric lit rings + rays.
  const cx = 288; const cy = 408;
  for (const [r, a] of [[118, 0.10], [92, 0.14], [66, 0.18]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = withAlpha(theme.accent, a + 0.25);
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = withAlpha(theme.surface, a);
    ctx.fill();
  }
  for (let i = 0; i < 24; i += 1) {
    const ang = (i / 24) * Math.PI * 2 + time * 0.05;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * 70, cy + Math.sin(ang) * 70);
    ctx.lineTo(cx + Math.cos(ang) * 114, cy + Math.sin(ang) * 114);
    ctx.strokeStyle = withAlpha(theme.hot, i % 2 ? 0.35 : 0.15);
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }
  // Lamp-insert rows sweeping the lower playfield, chasing in sequence.
  for (let row = 0; row < 3; row += 1) {
    for (let i = 0; i < 9; i += 1) {
      const x = 108 + i * 45;
      const y = 520 + row * 34 + Math.abs(i - 4) * 5;
      const lit = Math.floor(time * 3 + i + row * 3) % 4 === 0;
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fillStyle = lit ? theme.lampOn : withAlpha(theme.lampOff, 0.9);
      ctx.fill();
      ctx.strokeStyle = withAlpha(theme.metalLight, 0.5);
      ctx.lineWidth = 1.2;
      ctx.stroke();
      if (lit) glow(ctx, x, y, 20, theme.accent, 0.5);
    }
  }
  // Chevron lanes pointing up both outlanes.
  for (const sx of [52, 524]) {
    for (let i = 0; i < 5; i += 1) {
      const y = 300 + i * 52;
      ctx.beginPath();
      ctx.moveTo(sx - 13, y + 12);
      ctx.lineTo(sx, y - 8);
      ctx.lineTo(sx + 13, y + 12);
      ctx.strokeStyle = withAlpha(theme.accent, 0.55 - i * 0.07);
      ctx.lineWidth = 4;
      ctx.stroke();
    }
  }
  for (const sx of [30, 546]) {
    const panel = ctx.createLinearGradient(sx - 22, 0, sx + 22, 0);
    panel.addColorStop(0, withAlpha(theme.accentDeep, 0.0));
    panel.addColorStop(0.5, withAlpha(theme.accent, 0.30));
    panel.addColorStop(1, withAlpha(theme.accentDeep, 0.0));
    ctx.fillStyle = panel;
    ctx.fillRect(sx - 22, 60, 44, 580);
  }
  ctx.save();
  ctx.translate(288, 622);
  ctx.font = `900 32px ${FONT.display}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = withAlpha(theme.hot, 0.22);
  ctx.fillText(theme.name.toUpperCase(), 0, 0);
  ctx.restore();
  for (let i = 0; i < 5; i += 1) {
    const a = Math.PI * (0.18 + i * 0.16);
    const x = 288 - Math.cos(a) * 232;
    const y = 300 - Math.sin(a) * 232;
    const lit = Math.floor(time * 2 + i) % 5 === 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * 0.6 + i);
    ctx.beginPath();
    for (let p = 0; p < 10; p += 1) {
      const r = p % 2 ? 5 : 12;
      const ang = (p / 10) * Math.PI * 2;
      if (p === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
      else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
    }
    ctx.closePath();
    ctx.fillStyle = lit ? theme.hot : withAlpha(theme.lampOff, 0.95);
    ctx.fill();
    ctx.strokeStyle = withAlpha(theme.metalLight, 0.6);
    ctx.stroke();
    ctx.restore();
    if (lit) glow(ctx, x, y, 26, theme.hot, 0.55);
  }
  for (const [x, flip] of [[150, 1], [426, -1]]) {
    for (let i = 0; i < 3; i += 1) {
      const y = 466 + i * 40;
      ctx.beginPath();
      ctx.moveTo(x - 16 * flip, y);
      ctx.lineTo(x + 14 * flip, y + 16);
      ctx.lineTo(x - 16 * flip, y + 32);
      ctx.strokeStyle = withAlpha(theme.cool, 0.5 - i * 0.12);
      ctx.lineWidth = 5;
      ctx.stroke();
    }
  }
  ctx.restore();
}
