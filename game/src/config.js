// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 664 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Survive this far (metres) and the turkey escapes Thanksgiving. */
export const WIN_DISTANCE = 1500;

/** One metre of run is this many scrolled pixels. */
export const METRES_PER_PIXEL = 1 / 20;

export const PLAYER = {
  x: 320,
  width: 64,
  height: 66,
  duckHeight: 34,
  jumpVelocity: 1080,
  doubleJumpVelocity: 900,
  gravity: 2100,
  airDuckFall: 1400,
  invulnerable: 1.5,
};

export const LIVES = 3;

/** The farmer gap: 1 is far behind, 0 is caught. A hit costs a chunk, corn buys a little back. */
export const FARMER = {
  startGap: 1,
  hitLoss: 0.34,
  cornGain: 0.05,
  driftPerSecond: 0.004,
  warnBelow: 0.35,
};

export const RUN = {
  startSpeed: 280,
  maxSpeed: 460,
  dustEvery: 0.14,
};

export const CORN = {
  size: 26,
  points: 25,
  interval: 1.6,
  intervalJitter: 0.9,
  arcSize: 4,
};

/** Seconds of play per difficulty step, and the last step: speeds and spawn rates stop growing there. */
export const LEVEL = { seconds: 12, max: 12 };

/**
 * Hazards. `duck` means the danger hangs at head height: slide under it (a jump runs into it).
 * Anything else sits on the ground: jump it. Widths and heights are the collision boxes.
 */
export const HAZARDS = {
  oven: { width: 80, height: 120, duck: false, weight: 2 },
  knife: { width: 34, height: 0, duck: true, weight: 3 },
  fence: { width: 72, height: 64, duck: false, weight: 3 },
  hay: { width: 92, height: 56, duck: false, weight: 3 },
  puddle: { width: 150, height: 65, duck: true, weight: 2 },
  pin: { width: 66, height: 26, duck: true, weight: 2 },
  pan: { width: 58, height: 0, duck: true, weight: 2 },
};

/** Spawn interval in seconds, tightened as the run goes on; a jitter keeps the pattern uneven. */
export const SPAWN = { first: 1.15, base: 1.5, fastest: 0.85, jitter: 0.55 };

/** How many hazards, particles and floating texts can exist at once; the pools are allocated once, at boot. */
export const POOL_SIZE = 64;
export const PARTICLE_POOL = 48;
export const FLOATER_POOL = 12;

/** One stage per stretch of the escape, each with its own sky, ground and props. */
export const STAGES = [
  {
    name: 'FARMYARD',
    from: 0,
    skyTop: '#ffd98a',
    skyBottom: '#f7a85c',
    sun: '#fff3c4',
    hillFar: '#c98f4e',
    hillNear: '#8a9a5b',
    ground: '#b07a3e',
    groundDark: '#96682f',
    accent: '#a33b2e',
    banner: '#7a2d1e',
  },
  {
    name: 'BARNYARD',
    from: 500,
    skyTop: '#f2a35e',
    skyBottom: '#7d5a8a',
    sun: '#ffe9b0',
    hillFar: '#8a5a4a',
    hillNear: '#5d6b3f',
    ground: '#7a5230',
    groundDark: '#654325',
    accent: '#c96a2e',
    banner: '#4a2d4d',
  },
  {
    name: 'KITCHEN',
    from: 1000,
    skyTop: '#e8b06a',
    skyBottom: '#b45a2e',
    sun: '#ffdf9e',
    hillFar: '#8a4a2a',
    hillNear: '#6e3a22',
    ground: '#a8653a',
    groundDark: '#8a4f2c',
    accent: '#e8a33c',
    banner: '#5e2a12',
  },
];

export const PALETTE = {
  backdrop: '#2a1a10',
  player: '#8a5230',
  playerDark: '#6e3f22',
  tail: ['#a0522d', '#d2691e', '#e8a33c'],
  head: '#e8dcc8',
  beak: '#e8862e',
  wattle: '#e5534b',
  knife: '#d7dce4',
  knifeEdge: '#f4f6f9',
  handle: '#7a4a26',
  corn: '#f2c94c',
  cornHusk: '#7ba23f',
  oven: '#3d3a38',
  ovenGlow: '#ff7a2e',
  hay: '#d9a441',
  fence: '#8a5a2e',
  puddle: '#5a8fc9',
  pin: '#c9a06a',
  pan: '#b87333',
  farmerHat: '#e8c96a',
  farmerShirt: '#c94f3d',
  farmerOveralls: '#3d6a9a',
  farmerSkin: '#e8b98a',
  panel: 'rgba(43, 24, 12, 0.92)',
  panelEdge: '#e8a33c',
  text: '#fff6e6',
  muted: '#e8c9a0',
  heart: '#e5534b',
  heartEmpty: '#5a3a28',
  barBack: '#3a2418',
  barGood: '#7ba23f',
  barWarn: '#e8a33c',
  barBad: '#e5534b',
  dust: '#e8d0a8',
  floater: '#ffe066',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'turkey-run.best';
