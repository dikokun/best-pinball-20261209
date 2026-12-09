// Each machine's painted motif: the art under the toys, in that machine's own palette.

import { darken, lighten, mix, withAlpha } from './brush.js';

/** Paint the machine's own motif behind its toys. */
export function paintMotif(ctx, table, theme, time) {
  ctx.save();
  switch (theme.art) {
    case 'foundry':
      paintFoundry(ctx, theme, time);
      break;
    case 'reef':
      paintReef(ctx, theme, time);
      break;
    default:
      paintOrbital(ctx, theme, time);
      break;
  }
  ctx.restore();
}

/** Molten Foundry: a furnace arch, ladles of molten metal, riveted plates. */
function paintFoundry(ctx, theme, time) {
  // The furnace arch behind the bumper nest: a brick ring with a fire in its mouth.
  ctx.save();
  ctx.beginPath();
  ctx.arc(288, 296, 258, Math.PI, Math.PI * 2);
  ctx.lineWidth = 26;
  ctx.strokeStyle = darken(theme.plate, 0.25);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(288, 296, 258, Math.PI, Math.PI * 2);
  ctx.lineWidth = 18;
  ctx.strokeStyle = theme.surface;
  ctx.stroke();
  // Bricks along the arch.
  for (let i = 0; i <= 26; i += 1) {
    const a = Math.PI + (Math.PI * i) / 26;
    const x = 288 + Math.cos(a) * 258;
    const y = 296 + Math.sin(a) * 258;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillStyle = i % 2 ? withAlpha(theme.edge, 0.5) : withAlpha(theme.metal, 0.22);
    ctx.fillRect(-6, -11, 12, 22);
    ctx.restore();
  }
  // The pour: a channel of molten metal running down from the furnace.
  const channel = ctx.createLinearGradient(0, 150, 0, 460);
  channel.addColorStop(0, withAlpha(theme.accent, 0.4));
  channel.addColorStop(0.7, withAlpha(theme.accentDeep, 0.22));
  channel.addColorStop(1, withAlpha(theme.bg, 0));
  ctx.fillStyle = channel;
  ctx.beginPath();
  ctx.moveTo(252, 150);
  ctx.lineTo(324, 150);
  ctx.lineTo(306, 470);
  ctx.lineTo(270, 470);
  ctx.closePath();
  ctx.fill();
  // Slag heaps either side of the apron, drawn as riveted steel plates.
  for (const side of [-1, 1]) {
    const cx = 288 + side * 214;
    ctx.save();
    ctx.translate(cx, 648);
    ctx.fillStyle = withAlpha(darken(theme.plate, 0.2), 0.85);
    ctx.beginPath();
    ctx.ellipse(0, 0, 66, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = withAlpha(theme.metal, 0.3);
    ctx.lineWidth = 2;
    ctx.stroke();
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.arc(i * 22, -4, 2.4, 0, Math.PI * 2);
      ctx.fillStyle = withAlpha(theme.metalLight, 0.45);
      ctx.fill();
    }
    ctx.restore();
  }
  // Two plate seams down the floor, so the table reads as cast metal.
  for (const x of [96, 384]) {
    ctx.strokeStyle = withAlpha(theme.edge, 0.55);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, 430);
    ctx.lineTo(x - 12, 700);
    ctx.stroke();
  }
  ctx.restore();
}

/** Tidewater Reef: a wreck silhouette, weed, and shafts of light in the water. */
function paintReef(ctx, theme, time) {
  ctx.save();
  // Light shafts.
  for (let i = 0; i < 5; i += 1) {
    const x = 70 + i * 104;
    const shaft = ctx.createLinearGradient(x, 0, x + 40, 520);
    shaft.addColorStop(0, withAlpha(theme.cool, 0.16));
    shaft.addColorStop(1, withAlpha(theme.cool, 0));
    ctx.fillStyle = shaft;
    ctx.beginPath();
    ctx.moveTo(x, 40);
    ctx.lineTo(x + 26, 40);
    ctx.lineTo(x + 86, 520);
    ctx.lineTo(x + 40, 520);
    ctx.closePath();
    ctx.fill();
  }
  // The wreck's hull, drawn as a ribbed plate across the top of the table.
  ctx.beginPath();
  ctx.arc(288, 296, 250, Math.PI * 1.06, Math.PI * 1.94);
  ctx.lineWidth = 12;
  ctx.strokeStyle = withAlpha(theme.metal, 0.35);
  ctx.stroke();
  for (let i = 0; i < 9; i += 1) {
    const a = Math.PI * (1.08 + (0.84 * i) / 8);
    const x = 288 + Math.cos(a) * 250;
    const y = 296 + Math.sin(a) * 250;
    ctx.strokeStyle = withAlpha(theme.metal, 0.18);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(288 + Math.cos(a) * 226, 296 + Math.sin(a) * 226);
    ctx.stroke();
  }
  // Weed along the apron.
  for (let i = 0; i < 26; i += 1) {
    const x = 34 + i * 20;
    const sway = Math.sin(time * 0.9 + i * 0.7) * 5;
    ctx.strokeStyle = withAlpha(theme.accentDeep, 0.4);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, 700);
    ctx.quadraticCurveTo(x + sway, 660, x + sway * 1.6, 622 - (i % 4) * 8);
    ctx.stroke();
  }
  // Bubbles rising, a hint of motion.
  for (let i = 0; i < 14; i += 1) {
    const t = (time * 0.24 + i * 0.13) % 1;
    const x = 60 + ((i * 97) % 460);
    const y = 660 - t * 560;
    ctx.fillStyle = withAlpha(theme.cool, 0.1 + (1 - t) * 0.12);
    ctx.beginPath();
    ctx.arc(x, y, 2 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Orbital Nine: the station ring, starfield, and a docking gantry. */
function paintOrbital(ctx, theme, time) {
  ctx.save();
  // Starfield: two depths, so it reads as space rather than noise.
  for (let i = 0; i < 90; i += 1) {
    const x = (i * 137.5) % 576;
    const y = (i * 89.3) % 700;
    const big = i % 7 === 0;
    const twinkle = 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(time * 1.4 + i));
    ctx.fillStyle = withAlpha(theme.metalLight, (big ? 0.5 : 0.26) * twinkle);
    ctx.beginPath();
    ctx.arc(x, y, big ? 1.5 : 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
  // The ring: two concentric arcs with struts, behind the playfield.
  ctx.strokeStyle = withAlpha(theme.metal, 0.4);
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.arc(288, 296, 244, Math.PI * 0.98, Math.PI * 2.02);
  ctx.stroke();
  ctx.strokeStyle = withAlpha(theme.edge, 0.6);
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(288, 296, 244, Math.PI * 0.98, Math.PI * 2.02);
  ctx.stroke();
  for (let i = 0; i < 12; i += 1) {
    const a = Math.PI * (1 + i / 12);
    ctx.strokeStyle = withAlpha(theme.metalLight, 0.14);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(288 + Math.cos(a) * 232, 296 + Math.sin(a) * 232);
    ctx.lineTo(288 + Math.cos(a) * 256, 296 + Math.sin(a) * 256);
    ctx.stroke();
  }
  // The gantry: a truss across the apron.
  ctx.strokeStyle = withAlpha(theme.metal, 0.3);
  ctx.lineWidth = 3;
  for (let i = 0; i < 8; i += 1) {
    const x = 60 + i * 64;
    ctx.beginPath();
    ctx.moveTo(x, 664);
    ctx.lineTo(x + 32, 700);
    ctx.stroke();
  }
  ctx.restore();
}

