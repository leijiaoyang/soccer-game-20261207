// Every tuning number and colour in one place. The pitch is a fixed 1280x720
// logical area; the renderer scales it to the window, so no rule below
// depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The pitch rectangle, inside the stands. Goals sit on its left/right edges. */
export const PITCH = { x: 96, y: 96, w: 1088, h: 528 };
export const GOAL = { mouth: 150, depth: 30, post: 5 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A full match lasts this many real seconds; the clock shows 1 minute per second. */
export const MATCH_SECONDS = 90;

export const PLAYER = {
  radius: 13,
  walkSpeed: 235,
  sprintSpeed: 330,
  accel: 1900,
  staminaMax: 100,
  sprintDrain: 26,
  staminaRegen: 13,
  lowStaminaSpeed: 0.72,
};

export const BALL = {
  radius: 8,
  friction: 0.55, // per second, exponential damping
  stopSpeed: 6,
  dribbleSpeed: 150, // below this the ball sticks to a dribbling player
  shootPower: 780,
  passPower: 430,
  maxSpeed: 900,
};

export const AI = {
  chaseRadius: 420, // an outfield player presses the ball inside this range
  shootRange: 300, // AI shoots inside this distance to goal
  shootChance: 0.55, // per second while in range and roughly on target
  passPressure: 150, // pass when an opponent gets this close
  passChance: 0.8, // per second while pressured
  gkRange: 60, // goalkeeper leaves the line inside this ball distance
  reaction: 0.35, // seconds before the AI reacts to a loose ball
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Riverside Rovers',
    short: 'ROV',
    shirt: '#d92626',
    shorts: '#ffffff',
    socks: '#d92626',
    trim: '#ffffff',
    attacksRight: true,
  },
  away: {
    key: 'away',
    name: 'Harbor City',
    short: 'HAR',
    shirt: '#2050c8',
    shorts: '#ffffff',
    socks: '#2050c8',
    trim: '#ffffff',
    attacksRight: false,
  },
};

/** 5-a-side formation spots, as fractions of the pitch (x: 0 defends own goal). */
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5 },
  { role: 'DF', x: 0.22, y: 0.28 },
  { role: 'DF', x: 0.22, y: 0.72 },
  { role: 'MF', x: 0.45, y: 0.5 },
  { role: 'FW', x: 0.66, y: 0.5 },
];

export const PALETTE = {
  backdrop: '#0d1f14',
  stand: '#12291b',
  standLine: '#1d3a28',
  crowdA: '#e8d27a',
  crowdB: '#7ab8e8',
  crowdC: '#e88a7a',
  crowdD: '#9fe08a',
  grassA: '#2f9e4f',
  grassB: '#2a8f47',
  line: 'rgba(255,255,255,0.92)',
  goalNet: 'rgba(255,255,255,0.85)',
  goalPost: '#ffffff',
  ball: '#ffffff',
  ballPatch: '#1a1a1a',
  shadow: 'rgba(0,0,0,0.28)',
  panel: 'rgba(10,18,12,0.88)',
  text: '#f4f6f2',
  muted: '#b9c4b4',
  accent: '#ffd94d',
  banner: 'rgba(8,14,10,0.82)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'riverside-cup.best';
