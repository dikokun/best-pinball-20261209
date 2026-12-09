// The scene: the cabinet the playfield sits in, the playfield itself, the backglass panel beside
// it,

import { CANVAS, FONT, VIEW } from '../config.js';
import { darken, lighten, mix, plate, roundRect, trackedText, withAlpha } from './brush.js';
import { paintBall, paintPlayfield } from './playfield.js';
import { paintPanel, paintPanelAttract } from './panel.js';
import { paintSelect } from './select.js';
import { paintGameOver, paintMods, paintPause } from './mods.js';

/** The screens the game moves between. */
export const SCREEN_SELECT = 'select';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Create the renderer: one 2D context, one canvas, scaled to fit the window. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  /** Fit the 1280x720 logical canvas into the window, keeping the aspect ratio. */
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const fit = Math.min(w / CANVAS.width, h / CANVAS.height);
    scale = fit * dpr;
    offsetX = ((w - CANVAS.width * fit) / 2) * dpr;
    offsetY = ((h - CANVAS.height * fit) / 2) * dpr;
  }

  resize();
  window.addEventListener('resize', resize);

  return {
    ctx,
    resize,
    /** Convert a client-space point to the 1280x720 logical canvas. */
    toLogical(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const x = ((clientX - rect.left) * (canvas.width / rect.width) - offsetX) / scale;
      const y = ((clientY - rect.top) * (canvas.height / rect.height) - offsetY) / scale;
      return { x, y };
    },
    draw(state) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#080706';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, CANVAS.width, CANVAS.height);
      ctx.clip();
      if (state.screen === SCREEN_SELECT) {
        paintSelect(ctx, CANVAS.width, CANVAS.height, {
          selected: state.selected,
          hovered: state.hoveredCard,
          time: state.time,
          profile: state.profile,
        });
      } else if (state.showMods) {
        // The mods screen sits over the select hall, dimmed.
        paintSelect(ctx, CANVAS.width, CANVAS.height, {
          selected: state.selected,
          hovered: -1,
          time: state.time,
          profile: state.profile,
        });
        drawMods(ctx, state);
      } else {
        drawMachine(ctx, state);
      }
      ctx.restore();
      ctx.restore();
    },
  };
}

/** The playfield, the cabinet around it, and the panel. */
function drawMachine(ctx, state) {
  const theme = state.theme;
  const pf = VIEW.playfield;

  // The hall's floor behind the cabinet.
  const floor = ctx.createLinearGradient(0, 0, 0, CANVAS.height);
  floor.addColorStop(0, '#0a0908');
  floor.addColorStop(1, '#050403');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);

  // The cabinet: a body around the playfield with a lit rail down each side.
  ctx.save();
  ctx.translate(pf.x, pf.y);
  ctx.scale(pf.scale, pf.scale);
  const bodyGrad = ctx.createLinearGradient(0, 0, 576, 0);
  bodyGrad.addColorStop(0, mix(theme.edge, theme.plate, 0.4));
  bodyGrad.addColorStop(0.08, darken(theme.plate, 0.25));
  bodyGrad.addColorStop(0.5, darken(theme.surface, 0.15));
  bodyGrad.addColorStop(0.92, darken(theme.plate, 0.25));
  bodyGrad.addColorStop(1, mix(theme.edge, theme.plate, 0.4));
  ctx.fillStyle = bodyGrad;
  roundRect(ctx, -34, -12, 576 + 68, 720 + 22, 16);
  ctx.fill();
  // The lit side rails of the cabinet: the table's own colour, glowing.
  for (const x of [-18, 562]) {
    const rail = ctx.createLinearGradient(x, 0, x + 16, 0);
    rail.addColorStop(0, withAlpha(theme.accentDeep, 0.9));
    rail.addColorStop(0.5, withAlpha(theme.accent, 0.55));
    rail.addColorStop(1, withAlpha(theme.accentDeep, 0.9));
    ctx.fillStyle = rail;
    roundRect(ctx, x, 30, 16, 660, 8);
    ctx.fill();
  }
  ctx.restore();

  // The playfield itself, clipped to its own rectangle so nothing spills onto the cabinet.
  ctx.save();
  ctx.translate(pf.x, pf.y);
  ctx.scale(pf.scale, pf.scale);
  ctx.beginPath();
  ctx.rect(0, 0, 576, 720);
  ctx.clip();
  paintPlayfield(ctx, state.table, state.time);
  for (const ball of state.balls) paintBall(ctx, ball, state.table, state.time);
  paintFloatingAwards(ctx, state);
  ctx.restore();

  // The glass' reflection over the playfield: one diagonal sweep, lit from the top left.
  ctx.save();
  ctx.translate(pf.x, pf.y);
  const glass = ctx.createLinearGradient(0, 0, 320, 720);
  glass.addColorStop(0, 'rgba(255,255,255,0.07)');
  glass.addColorStop(0.22, 'rgba(255,255,255,0.02)');
  glass.addColorStop(0.4, 'rgba(255,255,255,0)');
  glass.addColorStop(1, 'rgba(255,255,255,0.03)');
  ctx.fillStyle = glass;
  ctx.fillRect(0, 0, 576, 720);
  ctx.restore();

  // A glow from the cabinet onto the hall floor.
  const spill = ctx.createRadialGradient(pf.x + 288, 400, 200, pf.x + 288, 400, 520);
  spill.addColorStop(0, withAlpha(theme.accentDeep, 0.1));
  spill.addColorStop(1, withAlpha(theme.accentDeep, 0));
  ctx.fillStyle = spill;
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);

  // The panel.
  if (state.screen === 'attract') {
    paintPanelAttract(ctx, VIEW.panel, {
      theme,
      rules: state.rules,
      screen: 'attract',
      best: state.best,
      time: state.time,
    });
  } else {
    paintPanel(ctx, VIEW.panel, {
      theme,
      rules: state.rules,
      screen: state.screen,
      best: state.best,
      time: state.time,
    });
  }
  if (state.screen === 'paused') paintPause(ctx, CANVAS.width, CANVAS.height, theme);
  if (state.screen === 'over') {
    paintGameOver(ctx, CANVAS.width, CANVAS.height, {
      theme,
      score: state.rules.score,
      best: state.best,
      isBest: state.isBest,
      ball: state.rules.ball,
      modes: state.rules.modesDone.length,
      multiballs: state.rules.multiballsStarted,
      time: state.time,
    });
  }
  if (state.screen === 'attract') paintAttractVeil(ctx, state);
}

/**
 * The floating award words that drift off a shot, which is how a hit feels like it landed. They move
 * DOWN and away from the table's centre rather than straight up: every toy's own name sits above it,
 * so a word rising from a bumper printed straight over the next toy's label and the two were unreadable.
 */
function paintFloatingAwards(ctx, state) {
  const theme = state.theme;
  for (const pop of state.pops) {
    const t = 1 - pop.life / pop.max;
    const alpha = Math.max(0, 1 - t * 1.15);
    if (alpha <= 0) continue;
    const drift = pop.x < 288 ? -1 : 1;
    const x = pop.x + drift * t * 34;
    const y = pop.y + t * 26;
    ctx.save();
    ctx.globalAlpha = alpha;
    const size = 15 + (1 - t) * 6;
    const text = pop.label;
    // A dark plate behind the word, so it stays legible over the floor art instead of relying on luck.
    ctx.font = `800 ${size}px ${FONT.display}`;
    const width = ctx.measureText(text).width + 14;
    roundRect(ctx, x - width / 2, y - size * 0.72, width, size * 1.34, 4);
    ctx.fillStyle = withAlpha('#000000', 0.6 * alpha);
    ctx.fill();
    trackedText(ctx, text, x, y, {
      font: `800 ${size}px ${FONT.display}`,
      colour: pop.hot ? lighten(theme.hot, 0.2) : lighten(theme.text, 0.1),
      align: 'center',
      tracking: 1,
    });
    ctx.restore();
  }
}

/** The attract-mode veil: the table is shown lit but idle behind the start prompt. */
function paintAttractVeil(ctx, state) {
  const theme = state.theme;
  ctx.save();
  const grad = ctx.createRadialGradient(CANVAS.width * 0.42, CANVAS.height * 0.5, 120, CANVAS.width * 0.42, CANVAS.height * 0.5, 560);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);

  ctx.restore();
}

/** The mods overlay: the upgrade layer between games. */
function drawMods(ctx, state) {
  paintMods(ctx, CANVAS.width, CANVAS.height, {
    theme: state.theme,
    time: state.time,
    profile: state.profile,
    fitted: state.fitted,
    hovered: state.hoveredMod,
  });
}
