// The art on a hall card: a machine's backglass painted to fill the card's top panel, and a
// miniature of card cannot advertise a machine that is not there.

import { FONT } from '../config.js';
import { capsule, glow, lighten, mix, plate, roundRect, withAlpha } from './brush.js';

/** A machine's backglass: its motif, painted to fill a card's top panel. */
export function paintBackglass(ctx, x, y, w, h, theme, time, active) {
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, theme.bg);
  grad.addColorStop(1, mix(theme.deep, theme.accentDeep, 0.22));
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
  const cx = x + w / 2;
  const cy = y + h * 0.62;

  if (theme.art === 'foundry') {
    // A furnace mouth with fire in it.
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2 + time * 0.2;
      ctx.strokeStyle = withAlpha(theme.metal, 0.18);
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(cx, cy, 44 + i * 13, a, a + 1.1);
      ctx.stroke();
    }
    glow(ctx, cx, cy + 12, 96, theme.accent, 0.55 + 0.1 * Math.sin(time * 2.6));
    ctx.beginPath();
    ctx.arc(cx, cy + 16, 40, 0, Math.PI * 2);
    ctx.fillStyle = theme.edge;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy + 20, 30, 0, Math.PI * 2);
    const fire = ctx.createRadialGradient(cx, cy + 26, 4, cx, cy + 20, 32);
    fire.addColorStop(0, '#fff6d8');
    fire.addColorStop(0.45, theme.hot);
    fire.addColorStop(1, theme.accentDeep);
    ctx.fillStyle = fire;
    ctx.fill();
    // Ladle sparks.
    for (let i = 0; i < 22; i += 1) {
      const t = (time * 0.5 + i * 0.21) % 1;
      const sx = cx + Math.sin(i * 2.3) * (30 + t * 90);
      const sy = cy + 6 - t * 120;
      ctx.fillStyle = withAlpha(theme.hot, (1 - t) * 0.7);
      ctx.beginPath();
      ctx.arc(sx, sy, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (theme.art === 'reef') {
    // A wreck seen through water, with a bell.
    for (let i = 0; i < 6; i += 1) {
      ctx.strokeStyle = withAlpha(theme.cool, 0.1);
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(x + 10 + i * 42, y);
      ctx.lineTo(x + 34 + i * 42, y + h);
      ctx.stroke();
    }
    ctx.strokeStyle = withAlpha(theme.metal, 0.42);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x + 20, y + h * 0.72);
    ctx.quadraticCurveTo(cx, y + h * 0.5, x + w - 20, y + h * 0.7);
    ctx.stroke();
    ctx.strokeStyle = withAlpha(theme.metal, 0.3);
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i += 1) {
      const m = x + 30 + i * 34;
      ctx.beginPath();
      ctx.moveTo(m, y + h * 0.68);
      ctx.lineTo(m, y + h * 0.86);
      ctx.stroke();
    }
    glow(ctx, cx, cy - 10, 62, theme.accent, 0.5 + 0.08 * Math.sin(time * 2));
    ctx.beginPath();
    ctx.arc(cx, cy - 10, 22, Math.PI, 0);
    ctx.lineTo(cx + 22, cy + 18);
    ctx.lineTo(cx - 22, cy + 18);
    ctx.closePath();
    const bell = ctx.createLinearGradient(cx, cy - 30, cx, cy + 20);
    bell.addColorStop(0, lighten(theme.hot, 0.3));
    bell.addColorStop(1, theme.accentDeep);
    ctx.fillStyle = bell;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy + 20, 4, 0, Math.PI * 2);
    ctx.fillStyle = theme.hot;
    ctx.fill();
    for (let i = 0; i < 16; i += 1) {
      const t = (time * 0.3 + i * 0.17) % 1;
      ctx.strokeStyle = withAlpha(theme.cool, (1 - t) * 0.35);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy + 4, 26 + t * 70, -0.9, 0.9);
      ctx.stroke();
    }
  } else {
    // The station: a ring with a ship docking.
    for (let i = 0; i < 40; i += 1) {
      ctx.fillStyle = withAlpha(theme.metalLight, 0.2 + 0.3 * ((i * 7) % 5) / 5);
      ctx.beginPath();
      ctx.arc(x + ((i * 137) % w), y + ((i * 71) % h), i % 6 === 0 ? 1.4 : 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = withAlpha(theme.metal, 0.5);
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = withAlpha(theme.metalLight, 0.2);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 68, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + time * 0.16;
      ctx.strokeStyle = withAlpha(theme.accent, 0.55);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 46, cy + Math.sin(a) * 46);
      ctx.lineTo(cx + Math.cos(a) * 66, cy + Math.sin(a) * 66);
      ctx.stroke();
    }
    glow(ctx, cx, cy, 44, theme.accent, 0.4);
    ctx.beginPath();
    ctx.arc(cx, cy, 20, 0, Math.PI * 2);
    ctx.fillStyle = theme.hot;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, 11, 0, Math.PI * 2);
    ctx.fillStyle = theme.edge;
    ctx.fill();
  }

  // The glass' shading, so the art reads as printed under glass.
  const glass = ctx.createLinearGradient(x, y, x, y + h);
  glass.addColorStop(0, 'rgba(255,255,255,0.10)');
  glass.addColorStop(0.4, 'rgba(255,255,255,0)');
  glass.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = glass;
  ctx.fillRect(x, y, w, h);
}

/** A tiny plan of the table: the three differ in where their toys sit, which is the point. */
export function paintMiniTable(ctx, x, y, w, h, theme) {
  const sx = w / 576;
  const sy = h / 720;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, sy);
  roundRect(ctx, 0, 0, 576, 720, 10 / sx);
  ctx.fillStyle = withAlpha(theme.bg, 0.9);
  ctx.fill();
  ctx.lineWidth = 3 / sx;
  ctx.strokeStyle = withAlpha(theme.metal, 0.5);
  ctx.stroke();
  // The cabinet's outline.
  ctx.strokeStyle = withAlpha(theme.metal, 0.4);
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(288, 296, 260, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(28, 296);
  ctx.lineTo(28, 700);
  ctx.moveTo(548, 296);
  ctx.lineTo(548, 700);
  ctx.moveTo(500, 700);
  ctx.lineTo(500, 404);
  ctx.stroke();
  // The flippers.
  ctx.strokeStyle = theme.metalLight;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(192, 602);
  ctx.lineTo(240, 630);
  ctx.moveTo(384, 602);
  ctx.lineTo(336, 630);
  ctx.stroke();

  // This machine's own toys. The layout numbers match each machine file, so the plan is true.
  const layout = {
    foundry: {
      bumpers: [[216, 246], [360, 246], [288, 176]],
      targets: [[438, 412], [459, 366], [438, 472]],
      saucer: [214, 400],
      letters: [[96, 330], [172, 300], [404, 300], [480, 330]],
    },
    tidewater: {
      bumpers: [[180, 232], [288, 200], [396, 232]],
      targets: [[128, 402], [112, 446], [128, 490]],
      saucer: [336, 372],
      letters: [[104, 232], [86, 308], [300, 292], [380, 292]],
    },
    orbital: {
      bumpers: [[288, 156], [226, 230], [350, 230], [288, 302]],
      targets: [[120, 412], [136, 458], [120, 504]],
      saucer: [356, 400],
      letters: [[150, 246], [128, 320], [426, 320], [448, 246]],
    },
  }[theme.id];

  for (const [bx, by] of layout.bumpers) {
    ctx.beginPath();
    ctx.arc(bx, by, 26, 0, Math.PI * 2);
    ctx.fillStyle = withAlpha(theme.hot, 0.85);
    ctx.fill();
    ctx.strokeStyle = withAlpha(theme.accentDeep, 0.9);
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  for (const [tx, ty] of layout.targets) {
    ctx.fillStyle = withAlpha(theme.accent, 0.75);
    ctx.fillRect(tx - 14, ty - 12, 28, 24);
  }
  ctx.beginPath();
  ctx.arc(layout.saucer[0], layout.saucer[1], 20, 0, Math.PI * 2);
  ctx.fillStyle = withAlpha(theme.accentDeep, 0.9);
  ctx.fill();
  ctx.strokeStyle = theme.hot;
  ctx.lineWidth = 4;
  ctx.stroke();
  for (const [lx, ly] of layout.letters) {
    ctx.beginPath();
    ctx.arc(lx, ly, 15, 0, Math.PI * 2);
    ctx.fillStyle = withAlpha(theme.accent, 0.8);
    ctx.fill();
  }
  ctx.restore();
}

