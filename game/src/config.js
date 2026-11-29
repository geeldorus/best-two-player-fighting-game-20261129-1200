// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 624, minX: 64, maxX: 1216 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds on the round clock; first to this many round wins takes the match. */
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;

/** How long a landed hit freezes both fighters, in seconds (hit-stop). */
export const HIT_STOP_LIGHT = 0.05;
export const HIT_STOP_HEAVY = 0.09;
export const HIT_STOP_KO = 0.45;

/** Frames are counted in steps; a move's timing is startup / active / recovery. */
export const MOVES = {
  punch: {
    damage: 4, chip: 0, startup: 4, active: 3, recovery: 9,
    range: 66, height: 34, hitstun: 0.18, blockstun: 0.12,
    knockback: 110, pushback: 26, meter: 7, shake: 2, stop: HIT_STOP_LIGHT,
  },
  kick: {
    damage: 8, chip: 1, startup: 9, active: 4, recovery: 15,
    range: 108, height: 30, hitstun: 0.28, blockstun: 0.18,
    knockback: 230, pushback: 60, meter: 9, shake: 4, stop: HIT_STOP_HEAVY,
  },
  special: {
    damage: 10, chip: 2, startup: 12, active: 2, recovery: 20,
    range: 60, height: 40, hitstun: 0.32, blockstun: 0.2,
    knockback: 260, pushback: 70, meter: 0, shake: 5, stop: HIT_STOP_HEAVY,
    meterCost: 50,
  },
};

/** Per-fighter overrides on the shared move table: reach, speed and feel. */
export const FIGHTERS = {
  ember: {
    id: 'ember',
    name: 'Ember',
    title: 'the Ember Fox',
    height: 148,
    width: 62,
    walkSpeed: 310,
    jumpSpeed: 980,
    gravity: 2600,
    punchRange: 66,
    kickRange: 104,
    body: '#e8642a',
    belly: '#ffe3c2',
    dark: '#a83c14',
    accent: '#ffc93c',
    specialColor: '#ff7a1a',
    specialName: 'Ember Burst',
    specialKind: 'fireball',
  },
  gale: {
    id: 'gale',
    name: 'Gale',
    title: 'the Tide Heron',
    height: 172,
    width: 56,
    walkSpeed: 275,
    jumpSpeed: 920,
    gravity: 2600,
    punchRange: 60,
    kickRange: 126,
    body: '#2a9d8f',
    belly: '#c8f0e8',
    dark: '#166257',
    accent: '#ffd166',
    specialColor: '#4cc9f0',
    specialName: 'Gale Rush',
    specialKind: 'cyclone',
  },
};

export const PALETTE = {
  backdrop: '#14101f',
  skyTop: '#1b1440',
  skyMid: '#4a2560',
  skyLow: '#c65a3a',
  moon: '#ffe9b8',
  roofFar: '#2a1e3f',
  roofNear: '#1d1428',
  platform: '#6b4a2f',
  platformTop: '#8a6238',
  plank: '#5a3d24',
  lantern: '#ff5a4e',
  lanternGlow: '#ffb347',
  text: '#fff6e8',
  muted: '#c9b8d8',
  p1: '#ff8c42',
  p2: '#4cc9f0',
  health: '#7ee787',
  healthLow: '#ff5a4e',
  healthGhost: '#f8fafc',
  meter: '#ffd166',
  meterEmpty: '#3a2f4d',
  timer: '#fff6e8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
