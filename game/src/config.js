// Ember Clash — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 612 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds on the round clock, and how many rounds win the match. */
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;

export const PHYSICS = {
  gravity: 2100,
  jumpVelocity: -820,
  walkSpeed: 300,
  pushApart: 64,
  stageLeft: 56,
  stageRight: 1224,
};

export const HEALTH = { max: 100 };
export const METER = { max: 100, onHitDealt: 9, onHitTaken: 6, onBlock: 3, fireballCost: 50, superCost: 100 };

export const HITSTOP = { light: 3, medium: 5, heavy: 8, ko: 14 };
export const SHAKE = { light: 2, medium: 4, heavy: 8 };

/** Fighter definitions: two original characters, distinct in silhouette, colour and feel. */
export const FIGHTERS = {
  kira: {
    id: 'kira',
    name: 'KIRA',
    title: 'the Ember Fox',
    width: 68,
    height: 146,
    walkSpeed: 340,
    damageScale: 0.9,
    colors: { body: '#e8641e', dark: '#a83c0c', light: '#ffb347', belly: '#ffe0b3', accent: '#ff7a2f' },
    blurb: 'Fast paws, quick jabs. Her fireball, Ember Toss, keeps Bram honest at range.',
  },
  bram: {
    id: 'bram',
    name: 'BRAM',
    title: 'the Stone Badger',
    width: 92,
    height: 156,
    walkSpeed: 260,
    damageScale: 1.15,
    colors: { body: '#4a6fa5', dark: '#2c4266', light: '#8fb4e3', belly: '#d7e3f4', accent: '#c8d6e8' },
    blurb: 'Slow feet, heavy paws. One clean uppercut ends arguments.',
  },
};

export const PALETTE = {
  backdrop: '#14101d',
  skyTop: '#2b1a4e',
  skyMid: '#7a2d5e',
  skyLow: '#e8641e',
  moon: '#ffe9b0',
  skylineFar: '#241735',
  skylineNear: '#1a1028',
  roof: '#3a2430',
  roofEdge: '#5a3444',
  lanternGlow: '#ffb347',
  lanternRed: '#d9382b',
  lanternGold: '#f2c94c',
  panel: 'rgba(16, 10, 26, 0.88)',
  panelEdge: '#ffb347',
  text: '#fff3e0',
  muted: '#c9b8a8',
  healthFull: '#7ee081',
  healthMid: '#f2c94c',
  healthLow: '#e5534b',
  meter: '#4fc3f7',
  meterFull: '#ffe066',
  timer: '#fff3e0',
  spark: '#ffe066',
  sparkHot: '#ff7a2f',
  dust: '#c9b8a8',
  shadow: 'rgba(0, 0, 0, 0.35)',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the match record is kept between visits (this browser only). */
export const RECORD_KEY = 'ember-clash.record';
