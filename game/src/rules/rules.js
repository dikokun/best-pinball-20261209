// The rules of one machine: its modes, multiballs, wizard, skill shot and score. Pure state and
// arithmetic: it never reads a clock or touches the canvas, and the world's events drive it.

import {
  SCORE,
  TIMING,
  EXTRA_BALL_AT,
  BONUS_BASE,
  BALLS_PER_GAME,
  MULTIBALL_BALLS,
  BALL_SAVE_SECONDS,
} from '../config.js';
import { modesFor, wizardFor } from './modes.js';
import { createGimmick, resetGimmick, stepGimmick, fireGimmick } from './gimmicks.js';
import { formatScore } from '../util/math.js';

/** How many letters spell the table's word. */
export const WORD_LENGTH = 4;

/** The mods a player can fit between games. `cost` is in credits. */
export const MODS = [
  { id: 'multiplier', name: 'Playfield Multiplier', blurb: 'Every shot pays double, all game.', cost: 2, short: '2x score' },
  { id: 'balls', name: 'Spare Ball', blurb: 'One more ball in the rack.', cost: 3, short: '+1 ball' },
  { id: 'save', name: 'Long Ball Save', blurb: 'Ball save lasts the whole of every ball.', cost: 2, short: 'full save' },
  { id: 'bumpers', name: 'Hot Bumpers', blurb: 'The bumpers pay triple and build faster.', cost: 2, short: '3x bumpers' },
  { id: 'modes', name: 'Mission Briefing', blurb: 'Every mode starts one shot closer.', cost: 3, short: 'mode help' },
  { id: 'ramp', name: 'Ramp Magnet', blurb: 'Ramps and orbits pay 50% more.', cost: 2, short: '+50% ramp' },
];

/** Credits a run of `score` is worth, and the credits a machine's best score stands for. */
export function creditsFor(score) {
  return Math.floor(score / 40000);
}
export const creditForScore = creditsFor;

/** A fresh game on `table`, with `mods` fitted (a Set of mod ids). */
export function createRules(table, { mods = [], balls = BALLS_PER_GAME } = {}) {
  const fitted = new Set(mods);
  const rules = {
    table,
    modeList: modesFor(table.theme.id),
    wizard: wizardFor(table.theme.id),
    phase: 'attract',
    score: 0,
    ball: 0,
    ballsLeft: fitted.has('balls') ? balls + 1 : balls,
    playfieldMultiplier: fitted.has('multiplier') ? 2 : 1,
    mods: fitted,
    gimmick: createGimmick(table.theme.id),
    letters: new Array(WORD_LENGTH).fill(false),
    /** The mode running now, or null. */
    mode: null,
    /** Which of the four modes is offered next, and how many are done. */
    nextMode: 0,
    modesDone: [],
    /** The wizard mode, when it is open and running. */
    wizardLit: false,
    wizardRunning: false,
    /** The jackpot: what it is worth, whether the shot is lit, and whether the super is on. */
    jackpotValue: fitted.has('jackpot') ? SCORE.jackpot * 3 : SCORE.jackpot,
    jackpotLit: false,
    superLit: false,
    /** The two multiballs. */
    multiball: false,
    multiballLive: 0,
    multiballsStarted: 0,
    wordMultiballLit: false,
    superMultiballLit: false,
    /** Ball save, in seconds left. */
    ballSaveTimer: 0,
    /** The bumper build-up. */
    bumperValue: SCORE.bumper,
    bumperHits: 0,
    /** A rolling combo of ramp and orbit shots. */
    combo: 0,
    comboTimer: 0,
    /** The last award and the shot that made it, for the pop-up. */
    lastAward: 0,
    lastShot: '',
    /** Points banked toward the end-of-ball bonus. */
    bonusBanked: 0,
    extraBallsGiven: 0,
    /** The skill shot: lit on the plunge at the start of every ball, and its window. */
    skillLit: true,
    skillWindow: 0,
    skillMade: 0,
    /** The message line and its timer. */
    message: '',
    messageTimer: 0,
    awards: [],
    ballTally: [],
    justEnded: false,
    justDrained: false,
    get credits() {
      return creditsFor(this.score);
    },
  };
  return rules;
}

/** Start a new game: rack the balls and reset everything the mods do not set. */
export function startGame(rules) {
  rules.phase = 'ready';
  rules.score = 0;
  rules.ball = 1;
  rules.ballsLeft = rules.mods.has('balls') ? BALLS_PER_GAME + 1 : BALLS_PER_GAME;
  rules.letters.fill(false);
  rules.mode = null;
  rules.nextMode = 0;
  rules.modesDone = [];
  rules.wizardLit = false;
  rules.wizardRunning = false;
  rules.jackpotLit = false;
  rules.superLit = false;
  rules.multiball = false;
  rules.multiballLive = 0;
  rules.multiballsStarted = 0;
  rules.wordMultiballLit = false;
  rules.superMultiballLit = false;
  rules.bumperValue = SCORE.bumper;
  rules.bumperHits = 0;
  rules.combo = 0;
  rules.comboTimer = 0;
  rules.bonusBanked = 0;
  rules.extraBallsGiven = 0;
  rules.skillLit = true;
  rules.skillWindow = 0;
  rules.skillMade = 0;
  rules.ballTally.length = 0;
  rules.justEnded = false;
  rules.justDrained = false;
  resetGimmick(rules.gimmick, rules.table);
  for (const target of rules.table.targets) target.down = 0;
  say(rules, 'Ball 1. Skill shot is lit: pull the plunger to the amber mark.', 3.4);
}

/** Say something on the panel's message line. */
export function say(rules, text, seconds = 2.8) {
  rules.message = text;
  rules.messageTimer = seconds;
}


/** Pay `points` through the multiplier and remember it. */
function award(rules, points, label) {
  const paid = Math.round(points * rules.playfieldMultiplier);
  rules.score += paid;
  rules.bonusBanked += Math.round(paid * 0.1);
  rules.lastAward = paid;
  rules.lastShot = label;
  rules.awards.push({ points: paid, label });
  return paid;
}

/** Light one letter of the table's word; returns true when the word is now complete. */
function lightLetter(rules, index) {
  if (index < 0 || index >= WORD_LENGTH || rules.letters[index]) return false;
  rules.letters[index] = true;
  const standup = rules.table.bank[index];
  if (standup) standup.lit = true;
  return rules.letters.every(Boolean);
}

/** Clear the word bank for the next run at it. */
function clearWord(rules) {
  rules.letters.fill(false);
  for (const standup of rules.table.bank) standup.lit = false;
}

/** Offer the next mode; if all four are done, open the wizard instead. */
function offerMode(rules) {
  const next = rules.modeList[rules.nextMode];
  if (!next) {
    rules.wizardLit = true;
    say(rules, `${rules.wizard.name} is open. Shoot the ${scoopName(rules)}.`, 3.6);
    return false;
  }
  rules.mode = { ...next, progress: rules.mods.has('modes') ? 1 : 0 };
  rules.nextMode += 1;
  if (rules.mode.progress >= rules.mode.goal) return finishMode(rules);
  say(rules, `${rules.mode.name}: ${rules.mode.hint} ${rules.mode.goal} times.`, 3.4);
  return true;
}

/** Start the wizard mode: the finale, with the jackpot and super jackpot on it. */
function startWizard(rules) {
  rules.wizardRunning = true;
  rules.wizardLit = false;
  rules.mode = null;
  rules.superLit = true;
  rules.jackpotLit = true;
  say(rules, `${rules.wizard.name}: ${rules.wizard.hint}`, 4.2);
  award(rules, SCORE.missionComplete * 2, rules.wizard.name);
}

/** Finish the running mode and pay it out. */
function finishMode(rules) {
  const mode = rules.mode;
  if (!mode) return false;
  rules.mode = null;
  rules.modesDone.push(mode.id);
  rules.ballTally.push('mode');
  award(rules, SCORE.missionComplete, `${mode.name} done`);
  rules.jackpotLit = true;
  const next = rules.modeList[rules.nextMode];
  if (!next) {
    rules.wizardLit = true;
    say(rules, `All modes done. ${rules.wizard.name} is open: shoot the ${scoopName(rules)}.`, 4.4);
  } else {
    say(rules, `${mode.name} done! Jackpot lit. Scoop for ${next.name}.`, 3.6);
  }
  return true;
}

/** Advance the running mode if this shot is its kind. */
function advanceMode(rules, shot, amount = 1) {
  if (!rules.mode || rules.mode.shot !== shot) return;
  rules.mode.progress = Math.min(rules.mode.goal, rules.mode.progress + amount);
  award(rules, rules.mode.step, rules.mode.name);
  if (rules.mode.progress >= rules.mode.goal) finishMode(rules);
}

/** Put multiball balls on the table. `balls` is 2 or 3. */
function startMultiball(rules, world, balls, label, points) {
  const live = world.balls.filter((b) => b.state === 'live' || b.state === 'ramp').length;
  const wanted = Math.max(0, Math.min(balls, 4 - live));
  for (let i = 0; i < wanted; i += 1) {
    const angle = -Math.PI / 2 + (i - (wanted - 1) / 2) * 0.6;
    world.spawn(288 + Math.cos(angle) * 160, 300 + i * 28, Math.cos(angle) * 300, Math.sin(angle) * 300);
  }
  rules.multiball = true;
  rules.multiballLive = live + wanted;
  rules.multiballsStarted += 1;
  rules.ballSaveTimer = Math.max(rules.ballSaveTimer, BALL_SAVE_SECONDS);
  award(rules, points, label);
  say(rules, `${label.toUpperCase()}! Every shot is lit.`, 3.8);
}

/**
 * Read one world event. `world` is the simulation, used to add or remove balls. The rules state is
 * the output. Called from the game loop for each event of the step.
 */
export function handleEvent(rules, event, world) {
  if (rules.phase !== 'play') return;
  const table = rules.table;
  switch (event.type) {
    case 'bumper': {
      rules.bumperHits += 1;
      const cap = rules.mods.has('bumpers') ? SCORE.bumperMax * 3 : SCORE.bumperMax;
      const per = rules.mods.has('bumpers') ? 3 : 1;
      award(rules, Math.min(cap, rules.bumperValue) * per, 'Bumper');
      rules.bumperValue = Math.min(cap, rules.bumperValue + SCORE.bumper * 0.6);
      advanceMode(rules, 'bumper');
      if (rules.multiball) rules.jackpotValue += 5000;
      break;
    }
    case 'sling':
      award(rules, SCORE.sling, 'Sling');
      break;
    case 'standup': {
      const index = table.bank.indexOf(event.at);
      if (index >= 0) {
        award(rules, SCORE.letter, `${event.at.label} lit`);
        const complete = lightLetter(rules, index);
        advanceMode(rules, 'letters');
        if (complete) {
          award(rules, SCORE.letterBank, 'Word complete');
          rules.ballTally.push('word');
          clearWord(rules);
          if (!rules.multiball) {
            rules.wordMultiballLit = false;
            startMultiball(rules, world, 2, 'Word multiball', SCORE.multiballStart);
          } else {
            award(rules, SCORE.multiballStart, 'Word bonus');
          }
        }
      } else {
        award(rules, SCORE.standup, 'Target');
      }
      break;
    }
    case 'target': {
      if (event.at.down > 0.4) break;
      award(rules, SCORE.drop, 'Drop target');
      event.at.down = 1;
      event.at.rising = 1.8;
      // Every plate is one of progress, whether or not it is the last of its bank. Crediting the
      // whole bank's worth on the final plate let a three-plate mode finish on the first one.
      advanceMode(rules, 'drops');
      if (table.targets.every((t) => t.down > 0.5)) {
        award(rules, SCORE.dropBank, 'Bank complete');
        rules.ballTally.push('drops');
        for (const t of table.targets) {
          t.down = 0;
          t.rising = 0;
        }
      }
      break;
    }
    case 'rampFinish': {
      const ramp = event.ramp;
      if (ramp.inLane) {
        // The orbit pays a combo and counts as a shot for the modes that want one.
        rules.combo = rules.comboTimer > 0 ? Math.min(5, rules.combo + 1) : 1;
        rules.comboTimer = TIMING.combo;
        const bonus = rules.mods.has('ramp') ? 1.5 : 1;
        award(rules, SCORE.orbit * rules.combo * bonus, rules.combo > 1 ? `Orbit x${rules.combo}` : 'Orbit');
        advanceMode(rules, 'orbit');
        break;
      }
      const bonus = rules.mods.has('ramp') ? 1.5 : 1;
      if (rules.jackpotLit) {
        const value = rules.superLit ? SCORE.superJackpot + rules.jackpotValue : rules.jackpotValue;
        award(rules, value * bonus, rules.superLit ? 'SUPER JACKPOT' : 'JACKPOT');
        rules.ballTally.push('jackpot');
        const wasSuper = rules.superLit;
        rules.jackpotLit = false;
        rules.superLit = false;
        rules.jackpotValue = SCORE.jackpot;
        if (rules.wizardRunning) {
          rules.wizard.progress = Math.min(rules.wizard.goal, (rules.wizard.progress ?? 0) + 1);
          if (rules.wizard.progress >= rules.wizard.goal) {
            award(rules, SCORE.wizard, rules.wizard.name);
            rules.wizardRunning = false;
            rules.wizard.progress = 0;
            say(rules, `${rules.wizard.name} complete. That is the whole machine.`, 4.4);
          } else {
            say(rules, `${rules.wizard.name}: ${rules.wizard.progress} of ${rules.wizard.goal}.`, 2.6);
          }
        } else {
          say(rules, wasSuper ? 'SUPER JACKPOT' : 'JACKPOT', 3);
          if (!wasSuper) {
            rules.superMultiballLit = true;
            startMultiball(rules, world, 3, 'Super jackpot multiball', SCORE.multiballStart * 2);
          }
        }
      } else {
        rules.combo = rules.comboTimer > 0 ? Math.min(5, rules.combo + 1) : 1;
        rules.comboTimer = TIMING.combo;
        award(rules, ramp.baseScore * rules.combo * bonus, ramp.label);
        advanceMode(rules, 'ramp');
      }
      break;
    }
    case 'saucer': {
      // The scoop: start the next mode, the wizard, or pay a bonus if one is already running.
      if (rules.wizardLit) startWizard(rules);
      else if (rules.mode) {
        advanceMode(rules, 'saucer');
        if (rules.mode) say(rules, `${rules.mode.name}: ${rules.mode.progress} of ${rules.mode.goal}.`, 2.4);
      } else {
        award(rules, SCORE.jackpot * 0.2, 'Scoop');
        offerMode(rules);
      }
      event.sensor.hold = 0.75;
      break;
    }
    case 'saucerEject':
      break;
    case 'drain': {
      const left = world.balls.filter((b) => b.state !== 'dead').length;
      if (left > 0) {
        // A multiball ball is gone, but the ball is not over: keep the mode and the save running.
        rules.multiballLive = left;
        if (left === 1) {
          rules.multiball = false;
          say(rules, 'One ball left.', 2);
        }
        break;
      }
      if (rules.ballSaveTimer > 0) {
        rules.ballSaveTimer = 0;
        world.spawn(288, 320, 0, -140);
        say(rules, 'Ball saved.', 2.2);
        break;
      }
      rules.multiball = false;
      rules.justDrained = true;
      break;
    }
    default:
      break;
  }
}

/** End the ball that just drained: pay its bonus, then rack the next or end the game. */
export function finishBall(rules) {
  rules.justDrained = false;
  if (rules.phase !== 'play' && rules.phase !== 'ready') return;
  const bonus = BONUS_BASE + rules.bonusBanked + rules.ballTally.length * 30000;
  rules.score += Math.round(bonus);
  rules.lastAward = Math.round(bonus);
  rules.lastShot = 'Bonus';
  rules.awards.push({ points: Math.round(bonus), label: 'Bonus' });
  rules.ballTally.length = 0;
  rules.bonusBanked = 0;
  rules.ballsLeft -= 1;
  rules.multiball = false;
  rules.multiballLive = 0;
  if (rules.ballsLeft <= 0) {
    rules.phase = 'over';
    rules.justEnded = true;
    return;
  }
  rules.ball += 1;
  rules.phase = 'ready';
  rules.combo = 0;
  rules.comboTimer = 0;
  rules.bumperValue = SCORE.bumper;
  // A mode carries its progress to the next ball. Resetting it with the drained ball abandoned every
  // mode one shot short, so no machine's four modes could finish and the wizard could never open.
  rules.nextMode = Math.min(rules.nextMode, rules.modeList.length);
  rules.jackpotLit = false;
  rules.superLit = false;
  rules.wizardRunning = false;
  rules.wizard.progress = 0;
  rules.skillLit = true;
  for (const target of rules.table.targets) {
    target.down = 0;
    target.rising = 0;
  }
  clearWord(rules);
  resetGimmick(rules.gimmick, rules.table);
  say(rules, `Ball ${rules.ball}. Skill shot is lit.`, 2.6);
}

/** The ball is in play: called when the plunger fires. `power` is 0..1 of the plunger's travel. */
export function beginBall(rules, power = 0.7) {
  rules.phase = 'play';
  rules.ballSaveTimer = rules.mods.has('save') ? 999 : BALL_SAVE_SECONDS;
  rules.multiballLive = 1;
  // The skill shot: the plunger's lit band, which is the top quarter of its travel.
  if (rules.skillLit && power >= 0.72 && power <= 0.94) {
    rules.skillMade += 1;
    award(rules, SCORE.skillShot, 'SKILL SHOT');
    rules.jackpotLit = true;
    say(rules, 'SKILL SHOT. The jackpot is lit.', 3.2);
  } else if (rules.skillLit) {
    say(rules, `No skill shot. Shoot the ${scoopName(rules)} to start a mode.`, 2.6);
  }
  rules.skillLit = false;
  if (rules.ball === 1 && rules.skillMade === 0) say(rules, `Shoot the ${scoopName(rules)} to start a mode.`, 3);
}

/** Advance the rule timers and the gimmick by `dt` seconds, once a physics step. */
export function advance(rules, dt, ctx) {
  if (rules.messageTimer > 0) {
    rules.messageTimer = Math.max(0, rules.messageTimer - dt);
    if (rules.messageTimer === 0) rules.message = '';
  }
  if (rules.comboTimer > 0) rules.comboTimer = Math.max(0, rules.comboTimer - dt);
  if (rules.ballSaveTimer > 0 && rules.phase === 'play') rules.ballSaveTimer = Math.max(0, rules.ballSaveTimer - dt);
  if (rules.bumperValue > SCORE.bumper) rules.bumperValue = Math.max(SCORE.bumper, rules.bumperValue - SCORE.bumper * 0.2 * dt);
  // The extra balls, once each.
  while (rules.extraBallsGiven < EXTRA_BALL_AT.length && rules.score >= EXTRA_BALL_AT[rules.extraBallsGiven]) {
    rules.extraBallsGiven += 1;
    rules.ballsLeft += 1;
    say(rules, 'EXTRA BALL', 3);
  }
  if (ctx) stepGimmick(rules.gimmick, dt, { world: ctx.world, rules, table: rules.table });
  syncInserts(rules);
}

/** The player pressed the gimmick's button (N). Returns a line, or null. */
export function useGimmick(rules, world) {
  return fireGimmick(rules.gimmick, { world, rules, table: rules.table });
}

/** Set every insert's lit state from the rules, so the table always shows what to hit next. */
function syncInserts(rules) {
  const wanted = new Set();
  if (rules.mode) wanted.add(rules.mode.shot);
  if (rules.jackpotLit) wanted.add('ramp');
  if (rules.wizardLit) wanted.add('saucer');
  if (!rules.mode && !rules.wizardLit) wanted.add('saucer');
  for (const lamp of rules.table.inserts) {
    switch (lamp.id) {
      case 'lamp-ramp':
        lamp.lit = wanted.has('ramp') || rules.jackpotLit;
        lamp.flash = rules.superLit ? 1 : rules.jackpotLit ? 0.5 : 0;
        break;
      case 'lamp-saucer':
        lamp.lit = wanted.has('saucer');
        lamp.flash = rules.wizardLit ? 1 : rules.mode ? 0 : 0.55;
        break;
      case 'lamp-drops':
        lamp.lit = wanted.has('drops');
        lamp.flash = wanted.has('drops') ? 0.4 : 0;
        break;
      case 'lamp-jackpot':
        lamp.lit = rules.jackpotLit || rules.superLit || rules.wizardLit;
        lamp.flash = rules.superLit || rules.wizardLit ? 1 : rules.jackpotLit ? 0.5 : 0;
        break;
      case 'lamp-mode':
        lamp.lit = Boolean(rules.mode) || rules.wizardRunning;
        lamp.flash = rules.mode || rules.wizardRunning ? 0.7 : 0;
        break;
      case 'lamp-multiball':
        lamp.lit = rules.multiball;
        lamp.flash = rules.multiball ? 0.7 : 0;
        break;
      default:
        break;
    }
  }
  // The letter lamps flash while a letters mode is running, so the player knows to shoot them.
  for (const standup of rules.table.bank) {
    if (rules.mode?.shot === 'letters' && !standup.lit) standup.glow = Math.max(standup.glow, 0.3);
  }
  const heat = Math.min(1, (rules.bumperValue - SCORE.bumper) / (SCORE.bumperMax - SCORE.bumper));
  for (const bumper of rules.table.bumpers) bumper.glow = Math.max(bumper.glow, heat * 0.45);
}

/** What this machine calls its scoop (a cup, a bell, an airlock), for the lines that name it. */
export function scoopName(rules) {
  const sensor = rules.table.sensors.find((s) => s.holds);
  return sensor?.label ?? 'scoop';
}


