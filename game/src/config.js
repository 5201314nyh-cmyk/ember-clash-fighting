// Ember Clash — every tuning number, colour and fighter definition in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 612, left: 70, right: 1210 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Frames are the fight's own clock: one frame is one STEP. */
export const ROUND_TIME_SECONDS = 60;
export const ROUNDS_TO_WIN = 2;
export const MAX_ROUNDS = 3;

export const FIGHTER = {
  width: 64,
  height: 148,
  walkSpeed: 330,
  jumpSpeed: 880,
  gravity: 2600,
  maxHp: 100,
  maxMeter: 100,
  /** Pixels the two fighters keep between their centres at closest approach. */
  bodyGap: 58,
};

/**
 * One move's frame data. startup: frames before the hit lands; active: frames the
 * hitbox is live; recovery: frames after it before the fighter can act again.
 * range is measured from the attacker's front edge; knock is the shove in px/s.
 */
export const MOVES = {
  jab: { startup: 5, active: 3, recovery: 9, range: 82, damage: 6, hitstun: 13, blockstun: 8, knock: 140, meter: 9, chip: 1 },
  heavy: { startup: 13, active: 4, recovery: 17, range: 108, damage: 13, hitstun: 20, blockstun: 12, knock: 320, meter: 14, chip: 2 },
  special: { startup: 11, active: 2, recovery: 20, range: 0, damage: 10, hitstun: 16, blockstun: 10, knock: 260, meter: 0, chip: 2, cost: 50 },
};

export const PROJECTILE = { speed: 580, radius: 16, life: 1.6 };

/** Two original fighters, drawn from canvas shapes — no borrowed characters. */
export const FIGHTERS = [
  {
    id: 'kiko',
    name: 'KIKO',
    title: 'the Ember Fox',
    body: '#e86a2c',
    belly: '#ffd9a8',
    dark: '#8a3413',
    accent: '#ffcf3f',
    specialName: 'Foxfire Bolt',
    specialColor: '#ff9a2e',
    blurb: 'A rooftop messenger who fights with festival fire.',
  },
  {
    id: 'sora',
    name: 'SORA',
    title: 'the Frost Heron',
    body: '#7fb7d9',
    belly: '#eaf6ff',
    dark: '#2e5d7d',
    accent: '#bfe9ff',
    specialName: 'Frost Shard',
    specialColor: '#7fd4ff',
    blurb: 'A river warden who answers every spark with ice.',
  },
];

export const PALETTE = {
  skyTop: '#2b1d4e',
  skyMid: '#7a2f5e',
  skyLow: '#e8703f',
  moon: '#ffe9b8',
  roofFar: '#3a2350',
  roofNear: '#241733',
  floor: '#4a2c1e',
  floorEdge: '#6b4226',
  floorLine: '#3a2115',
  lantern: '#ff5a3c',
  lanternGlow: '#ffb03a',
  torch: '#ff8c2e',
  panel: 'rgba(16, 10, 28, 0.72)',
  panelEdge: '#ffcf3f',
  text: '#fff6e6',
  muted: '#cbb8d8',
  hpBack: '#2a1420',
  hpP1: '#ffb03a',
  hpP2: '#5ec8f2',
  hpLow: '#ff3b30',
  meter: '#ffcf3f',
  meterP2: '#7fd4ff',
  ko: '#ff3b30',
  shadow: 'rgba(0, 0, 0, 0.45)',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'ember-clash.best';
