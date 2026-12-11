// Every tuning number and every palette, in one place.

/** The table's own coordinate space. */
export const TABLE = {
  width: 576,
  height: 720,
  /** Below this line the ball has left the table: the drain. */
  drainY: 716,
  /** Where a new ball rests in the launch lane, waiting for the plunger. */
  launchX: 531,
  launchY: 682,
};

/** The one canvas the whole game is drawn on, at its logical size (16:9). */
export const CANVAS = { width: 1280, height: 720 };

/** Where the playfield rectangle sits on the canvas, and the speaker panel beside it. */
export const VIEW = {
  playfield: { x: 120, y: 0, scale: 1 },
  panel: { x: 730, y: 14, width: 536, height: 692 },
};

/** Physics: 240 fixed steps a second, whatever the display's rate is. */
export const PHYSICS_HZ = 240;
export const PHYSICS_STEP = 1 / PHYSICS_HZ;
/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
export const MAX_FRAME = 0.2;
/** Downward acceleration, table units a second squared: a drop across the table takes ~0.9 s. */
export const GRAVITY = 1520;
/** Balls in a game: three, or four once the extra-ball mod is fitted. */
export const BALLS_PER_GAME = 3;
/** Balls a multiball adds at once. */
export const MULTIBALL_BALLS = 2;
/** Seconds of ball save at the start of a ball, and at the start of a multiball. */
export const BALL_SAVE_SECONDS = 9;

/** The rule timers, in seconds. */
export const TIMING = {
  mission: 40,
  hurryUp: 14,
  combo: 5,
  jackpotWindow: 20,
  skillShot: 3.2,
  plungerCharge: 1.1,
  screenFade: 0.32,
  ballIntro: 1.1,
};

/** What each shot is worth before multipliers. */
export const SCORE = {
  bumper: 7000,
  bumperMax: 84000,
  letter: 30000,
  letterBank: 300000,
  drop: 50000,
  dropBank: 400000,
  sling: 3000,
  ramp: 160000,
  orbit: 120000,
  standup: 18000,
  skillShot: 600000,
  jackpot: 1500000,
  superJackpot: 4000000,
  missionStep: 100000,
  missionComplete: 1000000,
  multiballStart: 700000,
  wizard: 7000000,
  bonusPer: 18000,
};

/** Points at which an extra ball is awarded, once each. */
export const EXTRA_BALL_AT = [3500000, 12000000];
/** The end-of-ball bonus: a base, plus this much for each thing lit or completed. */
export const BONUS_BASE = 160000;

/**
 * The three machines. `art` names the painter motif the playfield is drawn from; `word` is the
 * four letters its standup bank spells; every table plays the same toys with its own numbers.
 */
export const THEMES = [
  {
    id: 'foundry',
    name: 'Molten Foundry',
    tagline: 'Pour the metal. Break the mould.',
    place: 'Number Four Casting Hall',
    blurb: 'Pour the furnace, strike the anvil and crack the mould before the pour sets.',
    word: 'FIRE',
    wordLamp: 'FURNACE AT FULL POUR',
    art: 'foundry',
    missionNames: ['Pour the Ladle', 'Strike the Anvil', 'Crack the Mould'],
    missionGoals: ['Hit the bumpers 9 times', 'Shoot the ladle ramp 3 times', 'Drop all 3 mould plates'],
    bg: '#3a1a0c',
    deep: '#572a12',
    surface: '#7a3d1c',
    plate: '#9c5527',
    edge: '#0b0503',
    metal: '#96745f',
    metalLight: '#f0d8c6',
    accent: '#ff7a29',
    accentDeep: '#a8330a',
    hot: '#ffd166',
    cool: '#6fdcf0',
    text: '#fff6ee',
    dim: '#c8a897',
    lampOff: '#4d2c21',
    lampOn: '#ffae4d',
    shadow: 'rgba(0,0,0,0.55)',
  },
  {
    id: 'tidewater',
    name: 'Tidewater Reef',
    tagline: 'Dive the wreck. Ring the bell.',
    place: 'The Bell Buoy wreck, forty fathoms down',
    blurb: 'Chart the trench, ring the sunken bell and raise the pearl before the tide turns.',
    word: 'TIDE',
    wordLamp: 'THE BELL IS RINGING',
    art: 'reef',
    missionNames: ['Chart the Trench', 'Ring the Bell', 'Raise the Pearl'],
    missionGoals: ['Hit the bumpers 9 times', 'Shoot the trench ramp 3 times', 'Drop all 3 hatch plates'],
    bg: '#07303c',
    deep: '#0d4a5c',
    surface: '#146b7d',
    plate: '#1d8a9c',
    edge: '#02161b',
    metal: '#58909a',
    metalLight: '#d4f5f1',
    accent: '#3ce0c2',
    accentDeep: '#0d6b68',
    hot: '#ffe7a3',
    cool: '#8fc4ff',
    text: '#eefcff',
    dim: '#a2c9cc',
    lampOff: '#123239',
    lampOn: '#5ef0cf',
    shadow: 'rgba(0,0,0,0.5)',
  },
  {
    id: 'orbital',
    name: 'Orbital Nine',
    tagline: 'Keep the station spinning.',
    place: 'Ring Station, low orbit',
    blurb: 'Dock the freighters, align the ring and fire the jump drive before the hull gives.',
    word: 'STAR',
    wordLamp: 'JUMP DRIVE ARMED',
    art: 'orbital',
    missionNames: ['Dock the Freighter', 'Align the Ring', 'Fire the Drive'],
    missionGoals: ['Hit the bumpers 9 times', 'Shoot the docking ramp 3 times', 'Drop all 3 clamp plates'],
    bg: '#161640',
    deep: '#23236b',
    surface: '#34348c',
    plate: '#4747b8',
    edge: '#04040e',
    metal: '#6f74a0',
    metalLight: '#e6e9ff',
    accent: '#ff5fa2',
    accentDeep: '#7d1749',
    hot: '#ffe066',
    cool: '#63a8ff',
    text: '#f4f5ff',
    dim: '#a9acd2',
    lampOff: '#262657',
    lampOn: '#ff7bb4',
    shadow: 'rgba(0,0,0,0.55)',
  },
];

/** The theme with this id, or the first machine. */
export function themeById(id) {
  return THEMES.find((theme) => theme.id === id) ?? THEMES[0];
}

/** Font stacks: one display face, one body face, one for the numbers on the backglass. */
export const FONT = {
  display: '"Liberation Sans", "Arial Narrow", "Helvetica Neue", Arial, sans-serif',
  body: '"Liberation Sans", "Helvetica Neue", Arial, sans-serif',
  mono: '"Liberation Mono", "DejaVu Sans Mono", "Courier New", monospace',
};

/** Where the per-table best scores and the last machine played are kept (this browser only). */
export const STORE_KEY = 'lit-playfield.v2';
