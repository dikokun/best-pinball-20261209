// The mods screen: credits earned with score buy table mods that hold for every later game on that
// machine, so a bad game still moves the player forward.

import { FONT } from '../config.js';
import { glow, lighten, plate, roundRect, trackedText, withAlpha } from './brush.js';
import { MODS } from '../rules/rules.js';

/** The row geometry, shared by the painter and the hit test. */
export function modRows(width, height) {
  const rowH = 78;
  const gap = 10;
  const w = Math.min(760, width - 120);
  const x = (width - w) / 2;
  const startY = 214;
  return MODS.map((mod, index) => ({ mod, index, x, y: startY + index * (rowH + gap), w, h: rowH }));
}

/** Which mod row the mouse is over, or -1. */
export function modAt(width, height, mx, my) {
  return modRows(width, height).findIndex((r) => mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h);
}

/** Paint the mods screen over the select backdrop. */
export function paintMods(ctx, width, height, state) {
  const { theme, time, profile, fitted, hovered } = state;
  ctx.save();
  // A dim scrim, so the cabinet behind reads as out of focus.
  ctx.fillStyle = 'rgba(6,5,4,0.82)';
  ctx.fillRect(0, 0, width, height);

  trackedText(ctx, 'TABLE MODS', width / 2, 76, {
    font: `800 40px ${FONT.display}`,
    colour: lighten(theme.text, 0.15),
    align: 'center',
    tracking: 7,
  });
  trackedText(ctx, `${theme.name.toUpperCase()}  ·  FITTED FOR EVERY GAME ON THIS MACHINE`, width / 2, 112, {
    font: `600 12px ${FONT.body}`,
    colour: withAlpha(theme.dim, 0.9),
    align: 'center',
    tracking: 3,
  });

  // The credit purse.
  plate(ctx, width / 2 - 150, 138, 300, 48, 8, withAlpha(theme.edge, 0.85), withAlpha(theme.accent, 0.5), 2);
  glow(ctx, width / 2, 162, 170, theme.hot, 0.1);
  trackedText(ctx, 'CREDITS', width / 2 - 128, 162, {
    font: `700 12px ${FONT.body}`,
    colour: withAlpha(theme.dim, 0.95),
    tracking: 2,
  });
  trackedText(ctx, String(profile.credits ?? 0), width / 2 + 128, 162, {
    font: `800 28px ${FONT.mono}`,
    colour: theme.hot,
    align: 'right',
  });

  for (const row of modRows(width, height)) {
    paintModRow(ctx, row, {
      theme,
      time,
      owned: fitted.has(row.mod.id),
      affordable: (profile.credits ?? 0) >= row.mod.cost,
      hovered: hovered === row.index,
    });
  }

  // The footer: how the game reads, and what the keys do.
  const footerY = height - 54;
  trackedText(
    ctx,
    'EARN 1 CREDIT PER 40,000 POINTS  ·  MODS STAY FITTED ON THIS MACHINE',
    width / 2,
    footerY,
    { font: `600 11px ${FONT.body}`, colour: withAlpha(theme.dim, 0.85), align: 'center', tracking: 2 },
  );
  trackedText(ctx, 'CLICK A MOD TO FIT IT  ·  M or ESC TO GO BACK', width / 2, footerY + 22, {
    font: `700 11px ${FONT.body}`,
    colour: withAlpha(theme.text, 0.75),
    align: 'center',
    tracking: 2,
  });
  ctx.restore();
}

/** One mod's row: what it does, what it costs, and whether it is fitted. */
function paintModRow(ctx, row, opts) {
  const { theme, time, owned, affordable, hovered } = opts;
  const { x, y, w, h } = row;
  const usable = owned || affordable;
  ctx.save();
  if (owned) glow(ctx, x + w / 2, y + h / 2, w * 0.5, theme.accent, 0.1);
  plate(
    ctx,
    x,
    y,
    w,
    h,
    8,
    withAlpha(owned ? theme.accentDeep : theme.edge, owned ? 0.55 : 0.75),
    withAlpha(owned ? theme.accent : usable ? theme.metal : theme.metal, owned ? 0.7 : usable ? 0.45 : 0.2),
    owned ? 2 : 1.5,
  );
  if (hovered && usable) {
    roundRect(ctx, x, y, w, h, 8);
    ctx.strokeStyle = withAlpha(theme.accent, 0.5);
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // The mod's name and what it does.
  trackedText(ctx, row.mod.name.toUpperCase(), x + 22, y + 26, {
    font: `800 17px ${FONT.display}`,
    colour: withAlpha(theme.text, usable ? 0.95 : 0.45),
    tracking: 1,
  });
  trackedText(ctx, row.mod.blurb, x + 22, y + 50, {
    font: `500 12px ${FONT.body}`,
    colour: withAlpha(theme.dim, usable ? 0.9 : 0.45),
  });
  // The price, or the fitted stamp.
  if (owned) {
    plate(ctx, x + w - 130, y + h / 2 - 15, 108, 30, 6, withAlpha(theme.accent, 0.3), theme.accent, 1.5);
    trackedText(ctx, 'FITTED', x + w - 76, y + h / 2, {
      font: `800 13px ${FONT.body}`,
      colour: lighten(theme.text, 0.2),
      align: 'center',
      tracking: 2,
    });
  } else {
    const label = `${row.mod.cost} CR`;
    plate(
      ctx,
      x + w - 130,
      y + h / 2 - 15,
      108,
      30,
      6,
      withAlpha(affordable ? theme.accent : theme.edge, affordable ? 0.24 : 0.6),
      withAlpha(affordable ? theme.accent : theme.metal, affordable ? 0.8 : 0.25),
      1.5,
    );
    trackedText(ctx, label, x + w - 76, y + h / 2, {
      font: `800 14px ${FONT.mono}`,
      colour: affordable ? theme.hot : withAlpha(theme.dim, 0.5),
      align: 'center',
      tracking: 1,
    });
  }
  // A lamp on the left that is lit when the mod is fitted.
  ctx.beginPath();
  ctx.arc(x + 11, y + h / 2, 4, 0, Math.PI * 2);
  ctx.fillStyle = owned ? theme.accent : withAlpha(theme.lampOff, 1);
  ctx.fill();
  if (owned) glow(ctx, x + 11, y + h / 2, 18, theme.accent, 0.5 + 0.1 * Math.sin(time * 4));
  ctx.restore();
}

/** The pause veil and its card. */
export function paintPause(ctx, width, height, theme) {
  ctx.save();
  ctx.fillStyle = 'rgba(5,4,3,0.7)';
  ctx.fillRect(0, 0, width, height);
  const w = 460;
  const h = 232;
  const x = (width - w) / 2;
  const y = (height - h) / 2;
  plate(ctx, x, y, w, h, 12, withAlpha(theme.deep, 0.97), withAlpha(theme.accent, 0.55), 2);
  glow(ctx, width / 2, y + 58, 200, theme.accent, 0.14);
  trackedText(ctx, 'PAUSED', width / 2, y + 56, {
    font: `800 42px ${FONT.display}`,
    colour: lighten(theme.text, 0.15),
    align: 'center',
    tracking: 6,
  });
  const lines = [
    ['ESC', 'resume'],
    ['TAB', 'change machine'],
    ['M', 'table mods'],
    ['Q', 'back to the hall'],
  ];
  lines.forEach(([key, what], index) => {
    const ly = y + 104 + index * 26;
    trackedText(ctx, key, x + 150, ly, {
      font: `700 12px ${FONT.mono}`,
      colour: theme.hot,
      align: 'right',
      tracking: 1,
    });
    trackedText(ctx, what, x + 178, ly, {
      font: `500 12px ${FONT.body}`,
      colour: withAlpha(theme.text, 0.8),
    });
  });
  ctx.restore();
}

/** The game-over card: the final score, whether it beat the best, and the way back in. */
export function paintGameOver(ctx, width, height, state) {
  const { theme, score, best, isBest, ball, modes, multiballs, time } = state;
  ctx.save();
  ctx.fillStyle = 'rgba(5,4,3,0.76)';
  ctx.fillRect(0, 0, width, height);
  // The card is set high and narrow enough to clear the backglass' score window, so the final score
  // shows twice (card and panel) and neither copy is half-covered.
  const w = 560;
  const h = 400;
  const x = (width - w) / 2;
  const y = Math.max(16, (height - h) / 2 - 26);
  plate(ctx, x, y, w, h, 14, withAlpha(theme.deep, 0.98), withAlpha(theme.accent, 0.5), 2);
  if (isBest) glow(ctx, width / 2, y + 120, 300, theme.hot, 0.2 + 0.06 * Math.sin(time * 3));

  trackedText(ctx, 'GAME OVER', width / 2, y + 50, {
    font: `800 44px ${FONT.display}`,
    colour: lighten(theme.text, 0.15),
    align: 'center',
    tracking: 6,
  });
  trackedText(ctx, theme.name.toUpperCase(), width / 2, y + 82, {
    font: `600 12px ${FONT.body}`,
    colour: withAlpha(theme.dim, 0.9),
    align: 'center',
    tracking: 3,
  });

  // The final score, the biggest thing on the card.
  trackedText(ctx, isBest ? 'NEW BEST SCORE' : 'FINAL SCORE', width / 2, y + 122, {
    font: `700 12px ${FONT.body}`,
    colour: isBest ? theme.hot : withAlpha(theme.dim, 0.95),
    align: 'center',
    tracking: 3,
  });
  trackedText(ctx, Math.floor(score).toLocaleString('en-US'), width / 2, y + 172, {
    font: `800 56px ${FONT.mono}`,
    colour: isBest ? lighten(theme.hot, 0.25) : lighten(theme.text, 0.1),
    align: 'center',
  });

  // The run's stats, in three columns.
  const stats = [
    ['BALLS PLAYED', String(ball)],
    ['MODES DONE', String(modes)],
    ['MULTIBALLS', String(multiballs)],
  ];
  stats.forEach(([label, value], index) => {
    const cx = x + w / 2 + (index - 1) * 168;
    trackedText(ctx, label, cx, y + 220, {
      font: `700 10px ${FONT.body}`,
      colour: withAlpha(theme.dim, 0.9),
      align: 'center',
      tracking: 2,
    });
    trackedText(ctx, value, cx, y + 248, {
      font: `700 24px ${FONT.mono}`,
      colour: withAlpha(theme.text, 0.9),
      align: 'center',
    });
  });

  const stripY = y + h - 96;
  plate(ctx, x + 24, stripY, w - 48, 32, 6, withAlpha(theme.accent, 0.2), withAlpha(theme.accent, 0.65), 1.5);
  trackedText(ctx, 'PRESS SPACE TO PLAY AGAIN', x + w / 2, stripY + 16, {
    font: `800 14px ${FONT.body}`,
    colour: lighten(theme.text, 0.2),
    align: 'center',
    tracking: 2.4,
  });
  trackedText(ctx, 'TAB  change machine        M  fit table mods        ESC  back to the hall', x + w / 2, stripY + 52, {
    font: `600 11px ${FONT.body}`,
    colour: withAlpha(theme.dim, 0.85),
    align: 'center',
    tracking: 0.8,
  });
  ctx.restore();
}
