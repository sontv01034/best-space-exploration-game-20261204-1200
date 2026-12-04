// Starward Survey — tuning, world layout and the planet catalogue.
// Every number the game balances on lives here, so the rest of the code
// reads like the fiction: thrust, fuel, hull, scans, credits, the goal.

export const WORLD = {
  width: 4200,
  height: 3000,
  starX: 2100,
  starY: 1500,
  starRadius: 92,
  // Getting closer than this to Aurelia cooks the hull.
  starHazardRadius: 240,
};

export const SHIP = {
  accel: 260,
  maxSpeed: 330,
  drag: 0.32,
  turnRate: 4.4,
  radius: 14,
  // Fuel burns only while the main engine is lit.
  fuelDrainPerSecond: 2.4,
  fuelMax: 100,
  hullMax: 100,
  // A scan only answers inside this range of a body.
  scanRange: 170,
  scanSeconds: 2.5,
  dockRange: 130,
};

export const ECONOMY = {
  startCredits: 30,
  // One sample sells for this many credits at Beacon Station.
  samplePrice: 5,
  // Refuelling buys 10 fuel for this many credits.
  refuelCost: 2,
  refuelAmount: 10,
};

export const GOAL_SAMPLES = 40;

// The eight charted worlds of the Aurelia system. Orbit radii and angles
// are jittered by the seeded generator, so every seed keeps the same
// fiction with a slightly different map.
export const PLANET_DEFS = [
  { name: 'Thale',   type: 'ocean',   orbit: 340,  radius: 34, samples: 5, blurb: 'a blue marble ocean world, clouds in long white braids' },
  { name: 'Mire',    type: 'swamp',   orbit: 470,  radius: 30, samples: 4, blurb: 'a green swamp world, river deltas glowing with algae' },
  { name: 'Kavo',    type: 'desert',  orbit: 610,  radius: 38, samples: 4, blurb: 'a rust desert world, dune seas and a single blue crater lake' },
  { name: 'Ilyssa',  type: 'ice',     orbit: 760,  radius: 30, samples: 5, blurb: 'an ice world, pressure ridges shining like broken glass' },
  { name: 'Rook',    type: 'rock',    orbit: 920,  radius: 26, samples: 4, blurb: 'a cratered rock world, old impact rings overlapping' },
  { name: 'Sable',   type: 'gas',     orbit: 1120, radius: 62, samples: 6, blurb: 'a banded gas giant, storms the size of moons' },
  { name: 'Ondine',  type: 'ocean',   orbit: 1330, radius: 30, samples: 5, blurb: 'a deep ocean world, no land at all, only weather' },
  { name: 'Pyre',    type: 'lava',    orbit: 1520, radius: 28, samples: 7, blurb: 'a lava world, rivers of light under a black sky' },
];

export const ANOMALY_DEFS = [
  { name: 'Signal K-7',  blurb: 'a repeating signal from a dead relay, still answering' },
  { name: 'The Choir',   blurb: 'three asteroids singing in radio, in perfect thirds' },
  { name: 'Old Beacon',  blurb: 'a pre-collapse survey buoy, its log intact' },
];

// What a planet type looks like: sky colour, land colour, accent.
export const PLANET_LOOK = {
  ocean:  { sea: '#1d6fb8', land: '#3f9e5f', accent: '#bfe8ff', band: null },
  swamp:  { sea: '#2e6b34', land: '#7fae4e', accent: '#d7f0a0', band: null },
  desert: { sea: '#b3562a', land: '#d99a55', accent: '#ffe0b0', band: null },
  ice:    { sea: '#cfe8f5', land: '#8fc3dd', accent: '#ffffff', band: null },
  rock:   { sea: '#8a7f74', land: '#5d554d', accent: '#e8ddcf', band: null },
  gas:    { sea: '#c98f4e', land: '#8f5f7a', accent: '#f2d8a0', band: '#e8c98a' },
  lava:   { sea: '#2a1210', land: '#7a1e12', accent: '#ffb13d', band: null },
};

// Collision and hazard costs.
export const HAZARD = {
  asteroidHit: 9,
  starTouchPerSecond: 14,
  // Brief grace after a hit so one rock cannot eat the whole hull.
  invulnerableSeconds: 1.2,
};

export const ASTEROID_BELTS = [
  { orbit: 690, count: 46, spread: 70 },
  { orbit: 1230, count: 54, spread: 90 },
];
