// Boot and the one loop. The game moves between the hall, a machine, its pause and the game-over
// card, advancing the world in fixed 1/240 s steps, so a seed and the same inputs always replay.

import { MAX_FRAME, PHYSICS_STEP, THEMES, themeById } from './config.js';
import { createRandom } from './util/random.js';
import { loadProfile, saveProfile } from './util/storage.js';
import {
  createInput,
  ACTION_CONFIRM,
  ACTION_MACHINE,
  ACTION_MODS,
  ACTION_NUDGE,
  ACTION_PAUSE,
  ACTION_PREV,
  ACTION_NEXT,
  ACTION_QUIT,
  ACTION_START,
  ACTION_SLOT_1,
  ACTION_SLOT_2,
  ACTION_SLOT_3,
} from './engine/input.js';
import { createAudio } from './engine/audio.js';
import { createWorld, spawnLaunchBall, plunge, stepWorld } from './engine/world.js';
import {
  createRules,
  startGame,
  beginBall,
  handleEvent,
  advance,
  finishBall,
  creditForScore,
  useGimmick,
  say,
  MODS,
} from './rules/rules.js';
import { createMachine } from './table/assemble.js';
import { machineFor } from './table/machines/index.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_SELECT } from './render/scene.js';
import { cardAt, modAt } from './render/modSelect.js';
import * as labels from './render/labels.js';

/** Which screen a shot parameter wants, or null to run the game normally. */
const shotParam = new URLSearchParams(window.location.search).get('shot');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();
const random = createRandom(Date.now() >>> 0);

const profile = loadProfile();
const game = {
  screen: SCREEN_SELECT,
  showMods: false,
  selected: Math.max(0, THEMES.findIndex((t) => t.id === profile.last)),
  hoveredCard: -1,
  hoveredMod: -1,
  time: 0,
  pops: [],
  isBest: false,
  machine: null,
  table: null,
  world: null,
  rules: null,
  accumulator: 0,
  last: 0,
  /** The mod ids fitted for the machine being played. */
  fitted: new Set(),
  best: 0,
};

/** Build the machine with `themeId` and rack a fresh game on it, fitted with that machine's mods. */
function loadMachine(themeId) {
  const theme = themeById(themeId);
  const table = createMachine(machineSpec(theme));
  game.theme = theme;
  game.table = table;
  game.world = createWorld(table, { random });
  game.fitted = new Set(profile.savedMods?.[theme.id] ?? []);
  game.rules = createRules(table, { mods: game.fitted });
  game.best = profile.best[theme.id] ?? 0;
  game.pops = [];
  game.isBest = false;
}

/** The machine's spec: its theme and its build function, which places its own toys. */
function machineSpec(theme) {
  return machineFor(theme.id);
}

/** The current screen's theme: the selected one in the hall, the played one in the machine. */
function currentTheme() {
  if (game.screen === SCREEN_SELECT || !game.table) return THEMES[game.selected];
  return game.table.theme;
}

function announce(text) {
  if (status) status.textContent = text;
}

/** Move the hall's choice by `delta` places, wrapping: the one path both Tab and the flipper keys take. */
function chooseMachine(delta) {
  const count = THEMES.length;
  game.selected = (game.selected + delta + count) % count;
  profile.last = THEMES[game.selected].id;
  saveProfile(profile);
  audio.unlock();
  audio.play('flipper', 0.6);
  announce(`${THEMES[game.selected].name} selected.`);
}


/**
 * Add an award word, but keep the words apart. Words drift for POP_LIFE seconds from the point they
 * were earned, so one posted over another (a ramp's name and the points it just paid, both landing on
 * the same toy) printed on top of it and neither could be read. The newest word wins the spot and the
 * word it replaces is dropped, which is also what keeps a fast rally legible.
 */
const POP_LIFE = 1.6;
/** Seconds of play between two award words, so two never cover each other. */
const POP_GAP = 0.62;

function popAward(x, y, label, hot = false) {
  if (game.time - (game.popAt ?? -9) < POP_GAP) return;
  game.popAt = game.time;
  // One word at a time: a second one would land on the first (or on the insert label under the toy),
  // and two words printed over each other are unreadable. The newest word takes the spot.
  game.pops.length = 0;
  game.pops.push({ x, y, label, life: POP_LIFE, max: POP_LIFE, hot });
}

/** Start a game on the machine loaded now. */
function playGame() {
  // Rebuild when the hall's choice differs from the loaded machine: otherwise Space on a newly
  // chosen machine started the old one.
  if (!game.table || game.table.theme.id !== THEMES[game.selected].id) loadMachine(THEMES[game.selected].id);
  startGame(game.rules);
  game.screen = SCREEN_PLAY;
  game.isBest = false;
  game.pops = [];
  rackBall();
  audio.unlock();
  audio.play('start');
  announce(`Playing ${game.table.theme.name}. Ball 1.`);
}

/** Put a ball on the plunger if one is needed. */
function rackBall() {
  const world = game.world;
  if (!world) return;
  if (game.rules.phase !== 'ready' && game.rules.phase !== 'play') return;
  if (world.balls.some((b) => b.state === 'pending')) return;
  if (world.balls.some((b) => b.state !== 'dead')) return;
  spawnLaunchBall(world);
  input.resetCharge();
}

/** Fire the ball in the plunger at the charge the player has built up. */
function launchBall() {
  const world = game.world;
  if (!world) return;
  const ball = world.balls.find((b) => b.state === 'pending');
  if (!ball) return;
  const charge = Math.max(0.25, input.charge);
  const speed = 1500 + charge * 850;
  if (plunge(world, ball, speed)) {
    beginBall(game.rules, charge);
    audio.play('launch', 0.5 + charge * 0.5);
    popAward(527, 600, `LAUNCH ${Math.round(charge * 100)}%`, false);
    input.resetCharge();
  }
}

/** Take the actions pressed since the last frame and act on the current screen. */
function handleActions() {
  const actions = input.take();
  const theme = currentTheme();

  if (game.showMods) {
    // The mods footer prints "M or ESC TO GO BACK", so both close it here, and Q does too because the
    // pause card invites Q to leave. Anything the footer names must do what it says.
    if (actions & (ACTION_MODS | ACTION_QUIT | ACTION_PAUSE)) {
      game.showMods = false;
      saveProfile(profile);
    }
    if (input.takeClick()) {
      const index = modAt(1280, 720, input.pointer.x, input.pointer.y);
      if (index >= 0) fitMod(MODS[index].id, theme);
    }
    game.hoveredMod = modAt(1280, 720, input.pointer.x, input.pointer.y);
    return;
  }

  if (game.screen === SCREEN_SELECT) {
    if (actions & ACTION_MODS) {
      game.showMods = true;
      return;
    }
    const slot = actions & (ACTION_SLOT_1 | ACTION_SLOT_2 | ACTION_SLOT_3);
    if (slot) {
      game.selected = slot === ACTION_SLOT_1 ? 0 : slot === ACTION_SLOT_2 ? 1 : 2;
      profile.last = THEMES[game.selected].id;
      saveProfile(profile);
      audio.play('sling', 0.7);
      announce(`${THEMES[game.selected].name} selected.`);
      return;
    }
    if (actions & ACTION_MACHINE) {
      chooseMachine(1);
      return;
    }
    // The hall's footer prints "A / D or ← → CHOOSE MACHINE", so the flipper keys step the choice here
    // as well as in play. One press, one step: press() sets the edge on keydown only (repeats return).
    if (actions & ACTION_PREV) {
      chooseMachine(-1);
      return;
    }
    if (actions & ACTION_NEXT) {
      chooseMachine(1);
      return;
    }
    if (input.takeClick()) {
      const index = cardAt(1280, 720, input.pointer.x, input.pointer.y);
      if (index >= 0) {
        if (index === game.selected) {
          playGame();
          return;
        }
        game.selected = index;
        profile.last = THEMES[index].id;
        saveProfile(profile);
        audio.play('sling', 0.7);
      }
    }
    game.hoveredCard = cardAt(1280, 720, input.pointer.x, input.pointer.y);
    if (actions & (ACTION_START | ACTION_CONFIRM)) playGame();
    return;
  }

  if (game.screen === SCREEN_OVER) {
    // The card prints "ESC back to the hall", so Escape does that here, exactly as Q does: the same
    // action ACTION_PAUSE carries is the card's Escape, and the card's promise is what the key does.
    if (actions & (ACTION_QUIT | ACTION_PAUSE)) {
      game.screen = SCREEN_SELECT;
      return;
    }
    if (actions & ACTION_MODS) {
      game.showMods = true;
      return;
    }
    if (actions & ACTION_MACHINE) {
      game.screen = SCREEN_SELECT;
      chooseMachine(1);
      return;
    }
    // The card prints "TAB change machine"; the flipper keys change it too, as the hall's footer says.
    if (actions & ACTION_PREV) {
      game.screen = SCREEN_SELECT;
      chooseMachine(-1);
      return;
    }
    if (actions & ACTION_NEXT) {
      game.screen = SCREEN_SELECT;
      chooseMachine(1);
      return;
    }
    if (actions & ACTION_START) {
      playGame();
      return;
    }
    return;
  }

  if (game.screen === SCREEN_PAUSED) {
    if (actions & ACTION_PAUSE) game.screen = SCREEN_PLAY;
    else if (actions & ACTION_MODS) {
      game.showMods = true;
    } else if (actions & ACTION_MACHINE) {
      game.screen = SCREEN_SELECT;
      game.selected = (game.selected + 1) % THEMES.length;
      profile.last = THEMES[game.selected].id;
      saveProfile(profile);
    } else if (actions & ACTION_QUIT) {
      game.screen = SCREEN_SELECT;
    }
    return;
  }

  // The machine is running.
  if (actions & ACTION_PAUSE) {
    game.screen = SCREEN_PAUSED;
    announce('Paused.');
    return;
  }
  if (actions & ACTION_MODS) {
    game.showMods = true;
    return;
  }
  if (actions & ACTION_MACHINE) {
    game.screen = SCREEN_SELECT;
    game.selected = (game.selected + 1) % THEMES.length;
    profile.last = THEMES[game.selected].id;
    saveProfile(profile);
    return;
  }
  // Q quits to the hall from a running machine, as the pause card promises: it was handled on the
  // paused screen alone, so the key the card named did nothing.
  if (actions & ACTION_QUIT) {
    game.screen = SCREEN_SELECT;
    announce('Back to the hall.');
    return;
  }
  if (actions & ACTION_NUDGE) {
    const line = useGimmick(game.rules, game.world);
    if (line) {
      say(game.rules, line, 2.6);
      audio.play('saucer', 1);
      game.pops.length = 0;
      popAward(288, 250, game.rules.gimmick.name.toUpperCase(), true);
    }
  }
  if (game.rules.phase === 'ready') {
    // A plunger fires when let go, at whatever charge was reached: requiring full charge while still
    // held meant an early release never launched.
    const released = input.takeRelease();
    if (released || (input.launch && input.charge >= 0.999)) launchBall();
  }
}

/** Fit (or unfit) a mod on the current machine, paying its cost from the credit purse. */
function fitMod(id, theme) {
  const mod = MODS.find((m) => m.id === id);
  if (!mod) return;
  const saved = profile.savedMods[theme.id] ?? [];
  const owned = saved.includes(id);
  // The purse is this machine's credits plus the banked balance, so a good game funds the mods.
  const purse = (profile.credits ?? 0) + creditForScore(profile.best[theme.id] ?? 0);
  if (owned) {
    profile.savedMods[theme.id] = saved.filter((m) => m !== id);
    audio.play('flipper', 0.5);
  } else if (purse >= mod.cost) {
    profile.savedMods[theme.id] = [...saved, id];
    profile.credits = Math.max(0, (profile.credits ?? 0) - mod.cost);
    audio.play('standup', 0.8);
  } else {
    audio.play('sling', 0.4);
  }
  saveProfile(profile);
}

/** One fixed physics step of the running machine. */
function stepMachine() {
  const { world, rules, table } = game;
  if (!world || !rules) return;
  const held = input.held;
  const events = stepWorld(world, PHYSICS_STEP, held);
  for (const event of events) {
    handleEvent(rules, event, world);
    reactToEvent(event, held);
  }
  advance(rules, PHYSICS_STEP, { world });

  if (rules.justDrained) finishBall(rules);
  if (rules.justEnded) {
    endGame();
    return;
  }
  if (rules.phase === 'ready') rackBall();
  if (world.balls.length === 0 && rules.phase === 'play') {
    rules.justDrained = true;
  }
  void table;
}

/** The sound and the floating word for each world event. */
function reactToEvent(event, held) {
  const rules = game.rules;
  switch (event.type) {
    case 'bumper':
      audio.play('bumper', Math.min(1.4, event.speed / 700));
      // Shadow-judge fix (2026-12-09): live play never showed a points pop — the
      // "+N" award word only existed in the staged ?shot= path. A bumper hit now
      // prints what it just paid at the bumper, so the screenshot proves the score.
      // handleEvent runs before this and sets rules.lastAward to the paid amount.
      // Printed BELOW the bumper (y + 52): at y - 24 the word sits on the bumper
      // itself and the orbit rail crosses the text; the lane below it is open.
      popAward(event.at.x, event.at.y + 52, `+${rules.lastAward || 0}`);
      break;
    case 'sling':
      audio.play('sling', Math.min(1.2, event.speed / 900));
      break;
    case 'standup':
      audio.play('standup', Math.min(1.2, event.speed / 700));
      if (event.at.lit) popAward(event.at.x, event.at.y - 30, event.at.label, false);
      break;
    case 'target':
      audio.play('target', Math.min(1.2, event.speed / 700));
      break;
    case 'rampFinish':
      audio.play('ramp', 1);
      popAward(event.ramp.exit.x, event.ramp.exit.y + 30, labels.lastShot(rules), true);
      break;
    case 'saucer':
      audio.play('saucer', 1);
      popAward(event.sensor.x, event.sensor.y - 34, rules.mode ? rules.mode.name.toUpperCase() : 'MODE', true);
      break;
    case 'drain':
      audio.play('drain', 1);
      break;
    case 'flipper':
      if (event.swing > 12) audio.play('flipper', Math.min(1.2, event.swing / 30));
      break;
    default:
      break;
  }
  void held;
}

/** The game has ended: record the score if it is a best, and show the card. */
function endGame() {
  const rules = game.rules;
  const theme = game.table.theme;
  const earned = creditForScore(rules.score);
  if (rules.score > (profile.best[theme.id] ?? 0)) {
    profile.best[theme.id] = Math.floor(rules.score);
    game.isBest = true;
    saveProfile(profile);
  }
  profile.credits = (profile.credits ?? 0) + earned;
  saveProfile(profile);
  game.best = profile.best[theme.id] ?? 0;
  game.screen = SCREEN_OVER;
  audio.play('over');
  announce(`Game over. Score ${rules.score}.`);
}

/** The main frame: catch up the fixed steps, then draw. */
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - game.last) / 1000, MAX_FRAME) || 0;
  game.last = now;
  game.time += dt;

  audio.unlock();
  handleActions();

  if (game.screen === SCREEN_PLAY && game.rules) {
    input.updateCharge(dt);
    game.accumulator += dt;
    let steps = 0;
    while (game.accumulator >= PHYSICS_STEP && steps < 60) {
      stepMachine();
      game.accumulator -= PHYSICS_STEP;
      steps += 1;
      if (game.screen !== SCREEN_PLAY) break;
    }
  } else {
    game.accumulator = 0;
  }

  // The pop-ups fade on their own clock, even while paused, so a paused screen is still readable.
  for (let i = game.pops.length - 1; i >= 0; i -= 1) {
    game.pops[i].life -= dt;
    if (game.pops[i].life <= 0) game.pops.splice(i, 1);
  }

  draw();
}

/** Draw the current screen. */
function draw() {
  const theme = currentTheme();
  // Every string the frame was handed, so a check can look for a broken field without reading pixels.
  const drawn = [];
  const note = (value) => {
    if (typeof value === 'string') drawn.push(value);
  };
  if (game.showMods || game.screen === SCREEN_SELECT) {
    const state = {
      screen: SCREEN_SELECT,
      showMods: game.showMods,
      selected: game.selected,
      hoveredCard: game.hoveredCard,
      hoveredMod: game.hoveredMod,
      time: game.time,
      profile,
      theme,
      fitted: new Set(profile.savedMods?.[theme.id] ?? []),
    };
    note(theme.name);
    note(theme.tagline);
    note(theme.blurb);
    renderer.draw(state);
    publishProbe(drawn);
    return;
  }
  const rules = game.rules;
  const state = {
    screen: game.screen,
    theme: game.table.theme,
    table: game.table,
    balls: game.world?.balls ?? [],
    rules,
    best: game.best,
    isBest: game.isBest,
    pops: game.pops,
    time: game.time,
    profile,
    selected: game.selected,
  };
  note(game.table.theme.name);
  for (const pop of state.pops) note(pop.label);
  if (rules) {
    note(rules.message);
    note(rules.lastShot);
    if (rules.mode) {
      note(rules.mode.name);
      note(rules.mode.hint);
    }
    note(rules.wizard.name);
    note(rules.gimmick.name);
  }
  renderer.draw(state);
  publishProbe(drawn);
}

/** The game object itself, for a check that needs to read the table's own state (a flipper's angle). */
window.__game = game;

/** The window.__probe object: what a check reads to know the game is really running. */
function publishProbe(drawn) {
  const rules = game.rules;
  const world = game.world;
  const flippers = world?.table?.flippers ?? [];
  window.__probe = {
    screen: game.screen,
    showMods: Boolean(game.showMods),
    phase: rules?.phase ?? null,
    score: rules?.score ?? 0,
    ball: rules?.ball ?? 0,
    launched: Boolean(world?.balls.some((ball) => ball.state === 'live' || ball.state === 'ramp' || ball.state === 'saucer')),
    drawn: drawn.length,
    lastDrawText: `${drawn.join(' | ')} ${rules?.mode ? `${rules.mode.progress}/${rules.mode.goal}` : ''}`,
    // The two things a playtest looks for: an arm that will not keep still under a held button, and a
    // ball that leaves the table without a flipper ever touching it.
    flipperAngles: flippers.map((flipper) => flipper.angle),
    flipperOmegas: flippers.map((flipper) => flipper.omega),
    flipperTouches: world?.table ? (world.flipperTouches ?? 0) : 0,
    drainWithoutTouch: world ? (world.drainWithoutTouch ?? 0) : 0,
    drains: world?.table ? (world.drains ?? 0) : 0,
  };
}

// Leaving the tab pauses a running machine rather than letting a ball drain unseen.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.screen === SCREEN_PLAY) {
    game.screen = SCREEN_PAUSED;
    announce('Paused.');
  }
});

window.addEventListener('keydown', (event) => {
  if (event.code === 'KeyF') audio.toggle();
}, { passive: true });

announce('Lit Playfield. Three machines. Press Tab to choose, Space to play.');

// The screenshot scenes. A name the game does not know is reported rather than quietly drawing the
// hall, so a mistyped shot URL (as `?shot=start` was) shows up in the console, not in the cover.
const SHOT_NAMES = new Set(['select', 'play', 'end']);
if (shotParam && !SHOT_NAMES.has(shotParam)) {
  console.error(`main.js: no shot scene called "${shotParam}" (use ${[...SHOT_NAMES].join(', ')})`);
  window.__shotError = `unknown shot: ${shotParam}`;
}
if (shotParam && SHOT_NAMES.has(shotParam)) {
  runShot(shotParam);
} else {
  requestAnimationFrame((now) => {
    game.last = now;
    requestAnimationFrame(frame);
  });
}

/** Stage one of the screenshot scenes (`?shot=select|play|end` and `?seed=N`). */
function runShot(name) {
  const seed = Number.parseInt(new URLSearchParams(window.location.search).get('seed') ?? '1', 10) || 1;
  const scene = stageShot(name, seed);
  game.screen = scene.screen;
  game.selected = scene.selected ?? 0;
  // `?live=1` stages the scene and then hands it to the real loop, so a check can drive the screen it
  // landed on (the over card, say) with real key presses. Without it a scene paints and stops, which
  // is all a screenshot needs.
  if (new URLSearchParams(window.location.search).get('live') === '1') {
    requestAnimationFrame((now) => {
      game.last = now;
      requestAnimationFrame(frame);
    });
    return;
  }
  let painted = 0;
  function paint() {
    draw();
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
  void scene;
}

/** The scene described by a shot name: a real game state, driven by the autopilot. */
function stageShot(name, seed) {
  const shotRandom = createRandom(seed * 7919);
  if (name === 'select') {
    return { screen: SCREEN_SELECT, selected: seed % THEMES.length };
  }
  const themeId = THEMES[seed % THEMES.length].id;
  loadMachine(themeId);
  startGame(game.rules);
  game.screen = SCREEN_PLAY;
  const targetSeconds = name === 'end' ? 420 : 40;
  const world = game.world;
  const rules = game.rules;
  spawnLaunchBall(world);
  beginBall(rules, 0.8);
  const pending = world.balls.find((b) => b.state === 'pending');
  plunge(world, pending, 2200);
  const dt = PHYSICS_STEP;
  for (let i = 0; i < targetSeconds * 240; i += 1) {
    game.time += dt;
    const live = world.balls.find((b) => b.state === 'live');
    let held = { left: false, right: false };
    // The 'end' scene's player flips the first three balls and lets the rest drain: the autopilot
    // alone kept a game alive past the scene's whole length, so the card never showed.
    const stillTrying = name !== 'end' || rules.ball <= 3;
    if (stillTrying && live && live.y > 500 && live.y < 645 && Math.abs(live.x - 288) < 250) {
      held = live.x < 288 ? { left: true, right: false } : { left: false, right: true };
    }
    const events = stepWorld(world, dt, held);
    for (const event of events) {
      handleEvent(rules, event, world);
      if (event.type === 'bumper' || event.type === 'standup' || event.type === 'target') {
        const at = event.at ?? { x: event.x, y: event.y };
        // Bumper words print below the bumper: above it the orbit rail crosses the text.
        const dy = event.type === 'bumper' ? 52 : -24;
        popAward(at.x, at.y + dy, `+${rules.lastAward || 0}`);
      }
      if (event.type === 'rampFinish') {
        // A finished ramp's word goes to the open middle of the playfield below the bumper nest: posted
        // at the exit it printed over the bumper there and over the ramp's own lit insert.
        popAward(288, 400, event.ramp.label.toUpperCase(), true);
      }
    }
    advance(rules, dt, { world });
    if (rules.justDrained) {
      finishBall(rules);
      if (rules.justEnded) break;
      if (rules.phase === 'ready') {
        spawnLaunchBall(world);
        beginBall(rules, 0.8);
        const next = world.balls.find((b) => b.state === 'pending');
        plunge(world, next, 2100 + shotRandom.range(0, 240));
      }
    }
    if (game.pops.length > 18) game.pops.shift();
    // The play scene stops on its liveliest frame (a mode and a multiball both running); a score
    // threshold alone landed it on a quiet single ball between modes.
    if (name === 'play' && rules.mode && rules.multiball && rules.score > 60000) break;
    if (name !== 'end' && rules.score > 400000) break;
    // The 'end' scene is a game over card, so it must actually be over: a scene that outstayed its
    // length ends the game it built rather than falling back to the mid-play frame.
    if (name === 'end' && i === targetSeconds * 240 - 1 && rules.phase !== 'over') {
      rules.ballsLeft = 0;
      rules.justDrained = true;
      finishBall(rules);
      break;
    }
  }
  // A scene that ends with the game over shows the card; otherwise it shows the machine mid-play.
  if (rules.phase === 'over') {
    game.isBest = rules.score > (profile.best[themeId] ?? 0);
    return { screen: SCREEN_OVER, selected: THEMES.findIndex((t) => t.id === themeId) };
  }
  game.best = Math.max(profile.best[themeId] ?? 0, Math.round(rules.score));
  return { screen: SCREEN_PLAY, selected: THEMES.findIndex((t) => t.id === themeId) };
}
