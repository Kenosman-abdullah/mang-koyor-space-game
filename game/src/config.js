// Stellar Drift: The Koyor Belt — every tuning number, colour and place in one file.
// The playfield is a fixed 1280x720 logical canvas; the world it shows is 4800x3200.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 4800, height: 3200 };
export const STEP = 1 / 60;

export const SHIP = {
  radius: 14,
  turnSpeed: 3.4, // radians per second
  thrust: 300, // px per second squared
  maxSpeed: 330,
  brake: 2.4,
  fuelDrain: 2.0, // per second of thrust
  fuelMax: 100,
  hullMax: 100,
};

export const SUN = { x: 2400, y: 1600, radius: 150, heatRadius: 230, heatDps: 8 };

// Planets worth reaching. Each holds one resource; surveying it (slow, close, 2 s)
// fills the cargo hold, pays credits and writes the log. Names, colours and yields
// are the game's own.
export const PLANETS = [
  { id: 'vela', name: 'Vela Prime', kind: 'Homeworld', x: 1350, y: 1500, radius: 54, colour: '#3fae8c', dark: '#1d5c48', resource: 'Survey Data', unit: 'data', yield: 8, credit: 16, blurb: 'Lush homeworld. The Gate station orbits here.' },
  { id: 'thalos', name: 'Thalos', kind: 'Ice world', x: 900, y: 700, radius: 42, colour: '#a8d8f0', dark: '#5b8fb0', resource: 'Cryo Ice', unit: 'ice', yield: 12, credit: 24, blurb: 'Frozen oceans hide cryo ice under the crust.' },
  { id: 'kess', name: 'Kess', kind: 'Desert world', x: 3900, y: 800, radius: 48, colour: '#e08a4c', dark: '#8a4a22', resource: 'Ferric Ore', unit: 'ore', yield: 14, credit: 28, blurb: 'Rust-red dunes, rich in ferric ore.' },
  { id: 'mire', name: 'Mire', kind: 'Jungle world', x: 800, y: 2400, radius: 44, colour: '#7bc25a', dark: '#3d6b2a', resource: 'Bio Spores', unit: 'spores', yield: 10, credit: 30, blurb: 'Spore clouds drift over the jungle canopy.' },
  { id: 'orun', name: 'Orun', kind: 'Gas giant', x: 4000, y: 2500, radius: 78, colour: '#c9a86a', dark: '#7a5c2e', resource: 'Xenon Gas', unit: 'gas', yield: 12, credit: 26, blurb: 'Banded giant. Scoop xenon from the upper clouds.' },
  { id: 'nadir', name: 'Nadir', kind: 'Dark rock', x: 2400, y: 2900, radius: 38, colour: '#9a8fc0', dark: '#4a4272', resource: 'Void Crystal', unit: 'crystal', yield: 6, credit: 48, blurb: 'A cold rock humming with void crystal.' },
];

export const STATION = { name: 'Koyor Gate', x: 1560, y: 1500, radius: 26, dockRadius: 120 };

// Derelict beacons: drift close for 1 s to scan them for bonus credits and a log line.
export const BEACONS = [
  { id: 'b1', name: 'Derelict Probe K-7', x: 3200, y: 1200 },
  { id: 'b2', name: 'Derelict Probe K-12', x: 1100, y: 2050 },
  { id: 'b3', name: 'Derelict Probe K-21', x: 3300, y: 2700 },
];

export const BELT = { cx: SUN.x, cy: SUN.y, inner: 780, outer: 1080, count: 46 };
export const ASTEROID = { minRadius: 10, maxRadius: 26, hitDamage: 8, drift: 14 };
export const SURVEY_SECONDS = 2.0;
export const BEACON_SECONDS = 1.0;
export const SURVEY_RANGE = 46; // extra px beyond a planet's radius
export const BEACON_RANGE = 70;
export const WIN_TIME_BONUS = 600;

export const PALETTE = {
  space0: '#05070f',
  space1: '#0b1026',
  nebula1: '#2a1a4a',
  nebula2: '#0f3a4a',
  nebula3: '#4a1a2a',
  sun: '#ffd166',
  sunCore: '#fff3c4',
  panel: 'rgba(10, 16, 32, 0.82)',
  panelEdge: '#2e4a6b',
  text: '#eef4ff',
  muted: '#93a5c4',
  gold: '#f2c94c',
  green: '#5ee6a8',
  red: '#ff6b6b',
  cyan: '#4fc3f7',
  ship: '#e8f2ff',
  shipAccent: '#ff9f43',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'stellar-drift-koyor.best';
