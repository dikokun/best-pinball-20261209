// The machine select screen: three cabinets side by side, each painted in its own palette with its

import { FONT, THEMES } from '../config.js';
import { capsule, glow, lighten, mix, plate, roundRect, trackedText, withAlpha } from './brush.js';
import { formatScore } from '../util/math.js';
import { paintBackglass, paintMiniTable } from './cardArt.js';

/** The card geometry, shared by the painter and the hit test. */
export function cardRects(width, height) {
  const gap = 26;
  const cardW = 340;
  const cardH = height - 128 - 74;
  const total = THEMES.length * cardW + (THEMES.length - 1) * gap;
  const startX = (width - total) / 2;
  const y = 116;
  return THEMES.map((theme, index) => ({
    theme,
    index,
    x: startX + index * (cardW + gap),
    y,
    w: cardW,
    h: cardH,
  }));
}

/** Which card the mouse is over, or -1. */
export function cardAt(width, height, mx, my) {
  return cardRects(width, height).findIndex((c) => mx >= c.x && mx <= c.x + c.w && my >= c.y && my <= c.y + c.h);
}

/** Paint the whole select screen. */
export function paintSelect(ctx, width, height, state) {
  const { selected, time, profile, hovered } = state;
  paintSelectBackdrop(ctx, width, height, time);

  // The hall's sign.
  trackedText(ctx, 'LIT PLAYFIELD', width / 2, 44, {
    font: `800 44px ${FONT.display}`,
    colour: '#f6efe6',
    align: 'center',
    tracking: 8,
  });
  trackedText(ctx, 'THREE MACHINES  ·  ONE HALL  ·  PICK YOUR TABLE', width / 2, 76, {
    font: `600 13px ${FONT.body}`,
    colour: 'rgba(246,239,230,0.55)',
    align: 'center',
    tracking: 4,
  });

  const cards = cardRects(width, height);
  cards.forEach((card) => {
    paintCard(ctx, card, {
      active: card.index === selected,
      hovered: hovered === card.index,
      best: profile.best[card.theme.id] ?? 0,
      credits: profile.credits ?? 0,
      savedMods: profile.savedMods?.[card.theme.id] ?? [],
      time,
    });
  });

  // The footer: the keys, and the credits banked for mods.
  trackedText(ctx, 'A / D  or  ← →   CHOOSE MACHINE      SPACE   PLAY      M   MODS', width / 2, height - 44, {
    font: `600 12px ${FONT.body}`,
    colour: 'rgba(246,239,230,0.6)',
    align: 'center',
    tracking: 2.4,
  });
  if (profile.credits > 0) {
    trackedText(ctx, `${profile.credits} CREDITS EARNED FOR MODS`, width / 2, height - 20, {
      font: `700 11px ${FONT.mono}`,
      colour: '#ffd166',
      align: 'center',
      tracking: 2,
    });
  }
}

/** A dark hall behind the cabinets: floor boards and a lit sign, so the cards read as machines. */
function paintSelectBackdrop(ctx, width, height, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#0a0908');
  grad.addColorStop(0.5, '#12100e');
  grad.addColorStop(1, '#080706');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  // Floorboards, converging: the hall's floor.
  ctx.save();
  for (let i = -8; i <= 8; i += 1) {
    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(width / 2 + i * 40, 300);
    ctx.lineTo(width / 2 + i * 150, height);
    ctx.stroke();
  }
  for (let i = 0; i < 6; i += 1) {
    const y = 330 + i * i * 12;
    ctx.strokeStyle = 'rgba(255,255,255,0.03)';
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  ctx.restore();
  // A pool of warm light over the middle of the hall.
  const pool = ctx.createRadialGradient(width / 2, 340, 60, width / 2, 380, 620);
  pool.addColorStop(0, 'rgba(255,220,170,0.10)');
  pool.addColorStop(1, 'rgba(255,220,170,0)');
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, width, height);
}

/** One cabinet's card: a lit backglass at the top, the table's own motif, its stats below. */
function paintCard(ctx, card, opts) {
  const { theme } = card;
  const { active, hovered, best, savedMods, time } = opts;
  const lift = active ? -10 : 0;
  const x = card.x;
  const y = card.y + lift;
  const w = card.w;
  const h = card.h;

  ctx.save();
  // The cabinet's shadow, and its glow when it is the chosen one.
  if (active) {
    glow(ctx, x + w / 2, y + h / 2, w * 0.95, theme.accent, 0.28 + 0.06 * Math.sin(time * 2.4));
  }
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + h + 16, w * 0.42, 18, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#000000';
  ctx.fill();
  ctx.restore();

  // The cabinet body.
  const body = ctx.createLinearGradient(x, y, x, y + h);
  body.addColorStop(0, theme.surface);
  body.addColorStop(0.55, theme.deep);
  body.addColorStop(1, mix(theme.deep, '#000000', 0.45));
  roundRect(ctx, x, y, w, h, 16);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.lineWidth = active ? 3 : 2;
  ctx.strokeStyle = active ? theme.accent : withAlpha(theme.metal, hovered ? 0.55 : 0.35);
  ctx.stroke();

  // The backglass: the machine's motif, framed, with its name across it.
  const gx = x + 14;
  const gy = y + 14;
  const gw = w - 28;
  const gh = 176;
  ctx.save();
  roundRect(ctx, gx, gy, gw, gh, 10);
  ctx.clip();
  paintBackglass(ctx, gx, gy, gw, gh, theme, time, active);
  ctx.restore();
  roundRect(ctx, gx, gy, gw, gh, 10);
  ctx.lineWidth = 2;
  ctx.strokeStyle = withAlpha(theme.metalLight, 0.28);
  ctx.stroke();

  // The name, on a plate under the backglass.
  const nameY = gy + gh + 9;
  plate(ctx, gx, nameY, gw, 46, 8, withAlpha(theme.edge, 0.9), withAlpha(active ? theme.accent : theme.metal, 0.4), 1.5);
  let size = 25;
  ctx.save();
  ctx.font = `800 ${size}px ${FONT.display}`;
  while (ctx.measureText(theme.name.toUpperCase()).width > gw - 24 && size > 14) {
    size -= 1;
    ctx.font = `800 ${size}px ${FONT.display}`;
  }
  ctx.restore();
  trackedText(ctx, theme.name.toUpperCase(), gx + gw / 2, nameY + 22, {
    font: `800 ${size}px ${FONT.display}`,
    colour: active ? lighten(theme.text, 0.2) : withAlpha(theme.text, 0.9),
    align: 'center',
    tracking: 1.4,
  });

  // The blurb, wrapped to two lines, which is what tells the three machines apart.
  const blurbFont = `500 12px ${FONT.body}`;
  const lines = wrap(ctx, theme.blurb, blurbFont, gw - 16).slice(0, 2);
  lines.forEach((line, index) => {
    trackedText(ctx, line, gx + gw / 2, nameY + 62 + index * 16, {
      font: blurbFont,
      colour: withAlpha(theme.dim, 0.95),
      align: 'center',
    });
  });

  // The table's layout, drawn small: this is the clearest way to show three different tables.
  const px = gx + 6;
  const py = nameY + 96;
  const pw = 132;
  const ph = 166;
  paintMiniTable(ctx, px, py, pw, ph, theme);

  // The facts beside it: best score, and the mods fitted.
  const ix = px + pw + 14;
  const iw = gw - pw - 30;
  trackedText(ctx, 'BEST', ix, py + 10, {
    font: `700 9px ${FONT.body}`,
    colour: withAlpha(theme.dim, 0.9),
    tracking: 2,
  });
  trackedText(ctx, formatScore(best), ix, py + 30, {
    font: `700 18px ${FONT.mono}`,
    colour: withAlpha(theme.hot, 0.95),
  });
  trackedText(ctx, 'MODS FITTED', ix, py + 56, {
    font: `700 9px ${FONT.body}`,
    colour: withAlpha(theme.dim, 0.9),
    tracking: 2,
  });
  if (savedMods.length === 0) {
    trackedText(ctx, 'none yet', ix, py + 74, {
      font: `500 12px ${FONT.body}`,
      colour: withAlpha(theme.text, 0.45),
    });
  } else {
    savedMods.slice(0, 3).forEach((mod, index) => {
      trackedText(ctx, `· ${mod.toUpperCase()}`, ix, py + 74 + index * 15, {
        font: `600 11px ${FONT.body}`,
        colour: withAlpha(theme.accent, 0.9),
      });
    });
  }

  // The play strip, which says what the button does.
  const stripY = y + h - 34;
  if (active) {
    plate(ctx, x + 14, stripY, w - 28, 26, 6, withAlpha(theme.accent, 0.22), withAlpha(theme.accent, 0.7), 1.5);
    trackedText(ctx, 'PRESS SPACE TO PLAY', x + w / 2, stripY + 13, {
      font: `700 11px ${FONT.body}`,
      colour: lighten(theme.text, 0.2),
      align: 'center',
      tracking: 2.6,
    });
  } else {
    trackedText(ctx, 'PRESS TAB TO CHALLENGE', x + w / 2, stripY + 13, {
      font: `600 10px ${FONT.body}`,
      colour: withAlpha(theme.dim, 0.75),
      align: 'center',
      tracking: 2,
    });
  }
  ctx.restore();
}

/** Wrap text to `maxWidth`, the same as the brush's helper but local so this file stands alone. */
function wrap(ctx, text, font, maxWidth) {
  ctx.save();
  ctx.font = font;
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  ctx.restore();
  return lines;
}
