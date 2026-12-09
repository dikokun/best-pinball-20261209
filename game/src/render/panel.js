// The backglass: the illuminated panel beside the table.

import { FONT } from '../config.js';
import { digits, glow, lighten, mix, plate, roundRect, trackedText, withAlpha } from './brush.js';
import { formatScore } from '../util/math.js';
import { scoopName } from '../rules/rules.js';
import { paintScoreWindow, paintWordBank, paintModeWindow, paintStatusRow, paintMessages, paintGimmick } from './panelRows.js';

/** Draw the whole panel; `state` is what the game wants shown. */
export function paintPanel(ctx, panel, state) {
  const { theme, rules, screen, best, time } = state;
  ctx.save();
  ctx.translate(panel.x, panel.y);

  paintHousing(ctx, panel.width, panel.height, theme);

  // The name plate across the top: this machine's name, its place and its tagline.
  paintNameplate(ctx, panel.width, theme, time);

  // The score window: the biggest thing on the panel, as on a real machine.
  paintScoreWindow(ctx, panel.width, theme, rules, screen);

  // The word bank F-I-R-E and the mode readout share the middle.
  paintWordBank(ctx, panel.width, theme, rules, time);
  paintModeWindow(ctx, panel.width, theme, rules, time);

  // The bottom row: ball in play, ball save, jackpot and combo.
  paintStatusRow(ctx, panel.width, panel.height, theme, rules, time);

  // The message line, which every award and mode call-out scrolls through.
  paintMessages(ctx, panel.width, panel.height, theme, rules, time);

  // The best score on this machine, and the line that says how to read the table.
  trackedText(ctx, `BEST ${formatScore(best)}`, panel.width - 22, panel.height - 18, {
    font: `600 11px ${FONT.mono}`,
    colour: withAlpha(theme.dim, 0.9),
    align: 'right',
    tracking: 1.5,
  });
  ctx.restore();
}

/** The wooden-and-steel housing the panel is set in. */
function paintHousing(ctx, w, h, theme) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, mix(theme.surface, '#000000', 0.2));
  grad.addColorStop(0.5, theme.deep);
  grad.addColorStop(1, mix(theme.deep, '#000000', 0.4));
  roundRect(ctx, 0, 0, w, h, 18);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = withAlpha(theme.edge, 0.95);
  ctx.stroke();
  // An inner bevel, lit from above.
  roundRect(ctx, 5, 5, w - 10, h - 10, 14);
  ctx.lineWidth = 2;
  const bevel = ctx.createLinearGradient(0, 0, 0, h);
  bevel.addColorStop(0, withAlpha(theme.metalLight, 0.35));
  bevel.addColorStop(0.12, withAlpha(theme.metalLight, 0.05));
  bevel.addColorStop(0.85, withAlpha(theme.edge, 0.3));
  bevel.addColorStop(1, withAlpha(theme.metal, 0.2));
  ctx.strokeStyle = bevel;
  ctx.stroke();
  // Four screws in the corners, so the panel reads as built rather than drawn.
  for (const [x, y] of [[20, 20], [w - 20, 20], [20, h - 20], [w - 20, h - 20]]) {
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fillStyle = withAlpha(theme.edge, 0.9);
    ctx.fill();
    ctx.strokeStyle = withAlpha(theme.metalLight, 0.28);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 2.6, y);
    ctx.lineTo(x + 2.6, y);
    ctx.strokeStyle = withAlpha(theme.metalLight, 0.22);
    ctx.stroke();
  }
}

/** The name plate: the machine's title, lit like a backglass, plus where it stands. */
function paintNameplate(ctx, w, theme, time) {
  const y = 26;
  const plateW = w - 60;
  const plateH = 84;
  const x = 30;
  // The lit background of the plate.
  const bg = ctx.createLinearGradient(x, y, x, y + plateH);
  bg.addColorStop(0, withAlpha(theme.accentDeep, 0.5));
  bg.addColorStop(1, withAlpha(theme.edge, 0.75));
  roundRect(ctx, x, y, plateW, plateH, 10);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = withAlpha(theme.accent, 0.5);
  ctx.stroke();
  glow(ctx, x + plateW / 2, y + plateH / 2, plateW * 0.62, theme.accent, 0.14);
  // Scan lines, as a backglass has.
  ctx.save();
  roundRect(ctx, x, y, plateW, plateH, 10);
  ctx.clip();
  for (let i = 0; i < plateH; i += 4) {
    ctx.fillStyle = withAlpha(theme.edge, 0.16);
    ctx.fillRect(x, y + i, plateW, 1);
  }
  ctx.restore();

  const title = theme.name.toUpperCase();
  let size = 46;
  ctx.save();
  ctx.font = `800 ${size}px ${FONT.display}`;
  while (ctx.measureText(title).width > plateW - 40 && size > 20) {
    size -= 2;
    ctx.font = `800 ${size}px ${FONT.display}`;
  }
  ctx.restore();
  // The title, outlined so it holds against the lit plate.
  const cx = x + plateW / 2;
  trackedText(ctx, title, cx, y + 40, {
    font: `800 ${size}px ${FONT.display}`,
    colour: withAlpha(theme.edge, 0.9),
    align: 'center',
    tracking: 2,
  });
  trackedText(ctx, title, cx, y + 38, {
    font: `800 ${size}px ${FONT.display}`,
    colour: lighten(theme.text, 0.15),
    align: 'center',
    tracking: 2,
  });
  trackedText(ctx, theme.tagline.toUpperCase(), cx, y + plateH - 16, {
    font: `600 11px ${FONT.body}`,
    colour: withAlpha(theme.hot, 0.85),
    align: 'center',
    tracking: 2.4,
  });
}

/** The attract-mode panel: a big invitation over a dimmed table. */
export function paintPanelAttract(ctx, panel, state) {
  paintPanel(ctx, panel, state);
  const { theme, time } = state;
  ctx.save();
  ctx.translate(panel.x, panel.y);
  const w = panel.width;
  const h = panel.height;
  // A plate over the lower half, carrying the start prompt and the controls.
  const y = 236;
  roundRect(ctx, 22, y, w - 44, 210, 10);
  ctx.fillStyle = withAlpha(theme.edge, 0.86);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = withAlpha(theme.accent, 0.45);
  ctx.stroke();
  glow(ctx, w / 2, y + 60, 200, theme.accent, 0.16 + 0.06 * Math.sin(time * 3));
  trackedText(ctx, 'PRESS SPACE', w / 2, y + 46, {
    font: `800 40px ${FONT.display}`,
    colour: lighten(theme.text, 0.2),
    align: 'center',
    tracking: 2,
  });
  trackedText(ctx, 'TO PLAY THIS MACHINE', w / 2, y + 82, {
    font: `700 14px ${FONT.body}`,
    colour: withAlpha(theme.hot, 0.9),
    align: 'center',
    tracking: 3,
  });
  // The controls, in two columns, set as a real machine's instruction card.
  const rows = [
    ['LEFT FLIPPER', 'A or LEFT'],
    ['RIGHT FLIPPER', 'D or RIGHT'],
    ['PLUNGER / LAUNCH', 'SPACE or UP'],
    ['NUDGE THE TABLE', 'N'],
    ['CHANGE MACHINE', 'TAB'],
    ['PAUSE', 'ESC'],
  ];
  rows.forEach(([label, key], index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    const cx = 44 + col * ((w - 88) / 2 + 12);
    const cy = y + 116 + row * 26;
    trackedText(ctx, label, cx, cy, {
      font: `600 10px ${FONT.body}`,
      colour: withAlpha(theme.dim, 0.9),
      tracking: 1,
    });
    trackedText(ctx, key, cx + (w - 88) / 2 - 8, cy, {
      font: `700 10px ${FONT.mono}`,
      colour: withAlpha(theme.text, 0.85),
      align: 'right',
      tracking: 0.6,
    });
  });
  ctx.restore();
}
