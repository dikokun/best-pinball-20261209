// The backglass instruments: the score window, the word bank, the running mode, the ball and
// ball-save

import { FONT } from '../config.js';
import { digits, glow, lighten, mix, plate, roundRect, trackedText, withAlpha } from './brush.js';
import { formatScore } from '../util/math.js';
import { scoopName } from '../rules/rules.js';

/** The score window: seven-segment style digits on a black glass. */
export function paintScoreWindow(ctx, w, theme, rules, screen) {
  const x = 30;
  const y = 122;
  const boxW = w - 60;
  const boxH = 104;
  const bg = ctx.createLinearGradient(x, y, x, y + boxH);
  bg.addColorStop(0, mix(theme.edge, '#000000', 0.4));
  bg.addColorStop(1, withAlpha(theme.edge, 0.9));
  roundRect(ctx, x, y, boxW, boxH, 8);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = withAlpha(theme.metal, 0.45);
  ctx.stroke();

  trackedText(ctx, 'SCORE', x + 16, y + 20, {
    font: `700 12px ${FONT.body}`,
    colour: withAlpha(theme.dim, 0.9),
    tracking: 3,
  });

  const value = screen === 'attract' ? 0 : rules.score;
  glow(ctx, x + boxW / 2, y + boxH * 0.62, boxW * 0.42, theme.hot, 0.14);
  digits(ctx, value, x + boxW - 18, y + boxH - 20, 52, lighten(theme.hot, 0.25));
  // A reflection along the top of the glass.
  ctx.save();
  roundRect(ctx, x, y, boxW, boxH, 8);
  ctx.clip();
  const shine = ctx.createLinearGradient(x, y, x, y + boxH * 0.5);
  shine.addColorStop(0, 'rgba(255,255,255,0.09)');
  shine.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = shine;
  ctx.fillRect(x, y, boxW, boxH * 0.5);
  ctx.restore();
}

/** The word bank: one lamp per letter, lit as the player collects them. */
export function paintWordBank(ctx, w, theme, rules) {
  const y = 262;
  const word = theme.word.split('');
  const totalW = word.length * 62;
  const startX = w / 2 - totalW / 2 + 31;
  trackedText(ctx, 'WORD BANK', 30, y - 22, {
    font: `700 11px ${FONT.body}`,
    colour: withAlpha(theme.dim, 0.9),
    tracking: 3,
  });
  word.forEach((letter, index) => {
    const lit = rules.letters[index];
    const x = startX + index * 62;
    if (lit) glow(ctx, x, y, 44, theme.accent, 0.5);
    plate(ctx, x - 24, y - 24, 48, 48, 8, lit ? withAlpha(theme.accent, 0.26) : withAlpha(theme.edge, 0.7), lit ? lighten(theme.accent, 0.35) : withAlpha(theme.metal, 0.35), 2);
    trackedText(ctx, letter, x, y + 1, {
      font: `800 26px ${FONT.display}`,
      colour: lit ? lighten(theme.text, 0.2) : withAlpha(theme.lampOff, 1),
      align: 'center',
    });
  });
  if (rules.letters.every(Boolean)) {
    trackedText(ctx, theme.wordLamp, w / 2, y + 40, {
      font: `700 11px ${FONT.body}`,
      colour: theme.hot,
      align: 'center',
      tracking: 2,
    });
  }
}

/** The mode window: the running mission's name and a progress bar, or what to shoot to start one. */
export function paintModeWindow(ctx, w, theme, rules, time) {
  const x = 30;
  const y = 316;
  const boxW = w - 60;
  const boxH = 92;
  const active = Boolean(rules.mode);
  plate(ctx, x, y, boxW, boxH, 8, withAlpha(theme.edge, 0.72), withAlpha(active ? theme.accent : theme.metal, active ? 0.6 : 0.3), 2);
  if (active) glow(ctx, x + boxW / 2, y + boxH / 2, boxW * 0.55, theme.accent, 0.1 + 0.05 * Math.sin(time * 5));
  trackedText(ctx, active ? 'MODE RUNNING' : 'NO MODE', x + 14, y + 18, {
    font: `700 11px ${FONT.body}`,
    colour: active ? theme.accent : withAlpha(theme.dim, 0.8),
    tracking: 3,
  });
  if (active) {
    trackedText(ctx, rules.mode.name.toUpperCase(), x + 14, y + 44, {
      font: `800 20px ${FONT.display}`,
      colour: lighten(theme.text, 0.1),
      tracking: 1,
    });
    // The progress bar.
    const barX = x + 14;
    const barY = y + 64;
    const barW = boxW - 28;
    const frac = rules.mode.progress / rules.mode.goal;
    plate(ctx, barX, barY, barW, 14, 7, withAlpha(theme.edge, 0.9), withAlpha(theme.metal, 0.3), 1);
    plate(ctx, barX, barY, Math.max(3, barW * frac), 14, 7, theme.accent, null, 0);
    trackedText(ctx, `${rules.mode.progress} / ${rules.mode.goal}  ${rules.mode.hint.toUpperCase()}`, barX + barW, barY + 26, {
      font: `600 11px ${FONT.body}`,
      colour: withAlpha(theme.dim, 0.95),
      align: 'right',
      tracking: 0.5,
    });
  } else {
    trackedText(ctx, `SHOOT THE ${scoopName(rules).toUpperCase()}`, x + 14, y + 48, {
      font: `800 22px ${FONT.display}`,
      colour: withAlpha(theme.text, 0.85),
      tracking: 1,
    });
    trackedText(ctx, 'to start a mode on this machine', x + 14, y + 70, {
      font: `500 11px ${FONT.body}`,
      colour: withAlpha(theme.dim, 0.9),
      tracking: 0,
    });
  }
}

/** The bottom status row: ball, save, jackpot, combo. */
export function paintStatusRow(ctx, w, h, theme, rules, time) {
  const y = 424;
  const cellW = (w - 60 - 24) / 4;
  const cells = [
    {
      label: 'BALL',
      value: rules.phase === 'attract' ? '-' : `${rules.ball} / ${rules.ball + rules.ballsLeft - 1}`,
      lit: false,
    },
    {
      label: 'BALL SAVE',
      value: rules.ballSaveTimer > 0 && rules.ballSaveTimer < 900 ? `${Math.ceil(rules.ballSaveTimer)}s` : rules.ballSaveTimer >= 900 ? 'FULL' : 'OFF',
      lit: rules.ballSaveTimer > 0,
    },
    {
      label: rules.superLit ? 'SUPER JACKPOT' : 'JACKPOT',
      value: formatScore(rules.jackpotLit || rules.superLit ? (rules.superLit ? 200000 + rules.jackpotValue : rules.jackpotValue) : 0),
      lit: rules.jackpotLit || rules.superLit,
      flash: rules.superLit,
    },
    {
      label: 'COMBO',
      value: rules.combo > 1 ? `x${rules.combo}` : '-',
      lit: rules.combo > 1,
    },
  ];
  cells.forEach((cell, index) => {
    const x = 30 + index * (cellW + 8);
    const pulse = cell.flash ? 0.5 + 0.5 * Math.sin(time * 10) : 1;
    plate(ctx, x, y, cellW, 62, 6, withAlpha(theme.edge, 0.7), withAlpha(cell.lit ? theme.accent : theme.metal, (cell.lit ? 0.55 : 0.24) * pulse), 1.5);
    if (cell.lit) glow(ctx, x + cellW / 2, y + 31, cellW * 0.8, theme.accent, 0.1 * pulse);
    trackedText(ctx, cell.label, x + cellW / 2, y + 15, {
      font: `700 9px ${FONT.body}`,
      colour: withAlpha(cell.lit ? theme.accent : theme.dim, 0.95),
      align: 'center',
      tracking: 1.6,
    });
    trackedText(ctx, cell.value, x + cellW / 2, y + 40, {
      font: `700 20px ${FONT.mono}`,
      colour: cell.lit ? lighten(theme.hot, 0.15) : withAlpha(theme.text, 0.7),
      align: 'center',
    });
  });
}

/** The message line and the last award, which is what makes a shot feel like it landed. */
export function paintMessages(ctx, w, h, theme, rules, time) {
  const x = 30;
  const y = 494;
  const boxW = w - 60;
  const boxH = 154;
  plate(ctx, x, y, boxW, boxH, 8, withAlpha(theme.edge, 0.6), withAlpha(theme.metal, 0.22), 1.5);

  // The last shot award, large: the feedback the player reads.
  if (rules.lastAward > 0 && rules.phase !== 'attract') {
    trackedText(ctx, rules.lastShot.toUpperCase(), x + 16, y + 30, {
      font: `700 13px ${FONT.body}`,
      colour: theme.dim,
      tracking: 2,
    });
    glow(ctx, x + boxW / 2, y + 62, boxW * 0.4, theme.hot, 0.12);
    digits(ctx, rules.lastAward, x + boxW - 16, y + 84, 42, lighten(theme.hot, 0.2));
  }

  // The machine's own gimmick: its name and its gauge, which is how the player reads when The Tip is
  // ready, how far the tide has turned, or how long until the reactor spins again.
  paintGimmick(ctx, x, y, boxW, theme, rules, time);

  // The message line: what the table is telling the player to do. With nothing to say the line still
  // has to be true: a ball in play is not waiting for Space, so the fallback follows the phase rather
  // than always inviting a launch.
  const msgY = y + boxH - 30;
  ctx.fillStyle = withAlpha(theme.edge, 0.85);
  ctx.fillRect(x + 10, msgY - 16, boxW - 20, 30);
  const message = rules.message || fallbackLine(rules);
  const blink = rules.messageTimer > 0 ? 1 : 0.35 + 0.35 * Math.sin(time * 3);
  trackedText(ctx, message.toUpperCase(), x + boxW / 2, msgY - 1, {
    font: `700 13px ${FONT.body}`,
    colour: withAlpha(theme.hot, blink),
    align: 'center',
    tracking: 1.5,
  });
}

/** What the panel says when the table has nothing more pressing to say. */
function fallbackLine(rules) {
  if (rules.phase === 'ready') return 'Space to launch';
  if (rules.phase === 'play') return rules.multiball ? 'Multiball: keep it alive' : 'Use A and D to flip';
  if (rules.phase === 'attract') return 'Space to play';
  return 'Space to play again';
}

/** The machine's gimmick: its name, its gauge, and the key that fires it. */
export function paintGimmick(ctx, x, y, boxW, theme, rules, time) {
  const gimmick = rules.gimmick;
  if (!gimmick || !gimmick.name) return;
  const gy = y + 100;
  const active = Boolean(gimmick.active);
  const gauge = Math.max(0, Math.min(1, gimmick.gauge ?? 0));
  const manual = gimmick.themeId === 'foundry';
  trackedText(ctx, gimmick.name.toUpperCase(), x + 16, gy, {
    font: `700 9px ${FONT.body}`,
    colour: withAlpha(active ? theme.hot : theme.accent, 0.95),
    tracking: 1.6,
  });
  // The gauge: filled while the gimmick is running, otherwise how far it has charged.
  const barX = x + 84;
  const barW = boxW - 84 - 62;
  plate(ctx, barX, gy - 4, barW, 9, 4, withAlpha(theme.edge, 0.9), withAlpha(theme.metal, 0.28), 1);
  plate(ctx, barX, gy - 4, Math.max(3, barW * gauge), 9, 4, active ? theme.hot : theme.accent, null, 0);
  if (active) glow(ctx, barX + barW / 2, gy, barW * 0.5, theme.hot, 0.16 + 0.07 * Math.sin(time * 8));
  const ready = manual && gimmick.charges > 0 && !active;
  trackedText(ctx, manual ? (ready ? 'N  READY' : 'N') : active ? 'ON' : 'NEXT', x + boxW - 16, gy, {
    font: `700 9px ${FONT.mono}`,
    colour: withAlpha(active || ready ? theme.hot : theme.dim, 0.95),
    align: 'right',
    tracking: 1.2,
  });
}

