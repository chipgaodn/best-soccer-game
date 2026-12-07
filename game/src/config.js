// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
// The pitch sits inside a night street court: stands top and bottom, floodlights, rain.
export const FIELD = { width: 1280, height: 720 };

/** The pitch rectangle, inside the stands. Goals sit on its left and right edges. */
export const PITCH = { x: 90, y: 110, width: 1100, height: 500 };

/** Goal mouth height, centred on the pitch's middle line. */
export const GOAL = { depth: 26, mouth: 150 };

export const STEP = 1 / 60;

/** A full match lasts 3 minutes of play. */
export const MATCH_SECONDS = 180;

/** Players per side, goalkeeper included. */
export const TEAM_SIZE = 5;

export const PLAYER = {
  radius: 13,
  walkSpeed: 205,
  sprintSpeed: 305,
  accel: 1500,
  /** Stamina: 1 is fresh. Sprinting drains it; walking or standing refills it. */
  staminaDrain: 0.34,
  staminaRegen: 0.16,
  /** Below this stamina a player jogs at barely half pace. */
  tiredAt: 0.25,
  kickCooldown: 0.35,
  tackleCooldown: 0.9,
  tackleRange: 30,
};

export const BALL = {
  radius: 8,
  friction: 0.62,
  dribbleSpeed: 265,
  passSpeed: 560,
  shootSpeed: 660,
  /** How fast a rising shot falls back to the turf. */
  gravity: 1500,
  maxHeight: 90,
};

export const AI = {
  /** How often the AI re-picks what to do, in seconds. */
  thinkEvery: 0.25,
  shootRange: 240,
  pressRange: 240,
};

export const PALETTE = {
  backdrop: '#0a0e1a',
  sky: '#0d1226',
  stand: '#141a30',
  standRoof: '#1c2440',
  pitch: '#1e7a3c',
  pitchDark: '#1a6c35',
  pitchLine: '#e8f2e4',
  puddle: '#7fb3d5',
  floodlight: '#fff3c4',
  home: '#ffb020',
  homeDark: '#c47f00',
  away: '#19c2c2',
  awayDark: '#0d7a7a',
  ball: '#f5f2e8',
  ballShade: '#20242e',
  text: '#f2f4f8',
  muted: '#9aa3b8',
  panel: '#10182e',
  panelEdge: '#2c3a5e',
  rain: '#9fc4e8',
  goalPost: '#f5f2e8',
  net: '#c8d4e0',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result (biggest winning margin) is kept between visits. */
export const BEST_KEY = 'puddle-derby.best-margin';
