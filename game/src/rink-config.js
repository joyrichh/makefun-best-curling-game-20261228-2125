// Rink geometry, teams and shot-weight calibration for Aurora Granite.
// World units are metres on a compressed arcade sheet: hack at the left,
// house at the right, seen from directly above. One uniform scale keeps
// the house rings and stones perfectly round on screen.
export const VIEW = { width: 1280, height: 720 };
export const SHEET = {
  length: 15.2,          // metres, hack end to back boards
  halfWidth: 3.25,       // metres from centre line to side boards
  scale: 79,             // pixels per metre
  originX: 46,           // pixel x of world x = 0
  centreY: 362,          // pixel y of the centre line
};
export const HOUSE = { x: 12.55, y: 0, radius: 1.83 }; // the 12-foot ring
export const HACK = { x: 1.05, y: 0 };
export const HOG_LINE_X = 5.1;
export const BACK_LINE_X = 14.55;
export const TEE_LINE_X = HOUSE.x;
export const STONE_RADIUS = 0.215;
export const STONES_PER_END = 8;

export const TEAMS = [
  { id: 0, name: 'CRIMSON', short: 'CRI', colour: '#d7263d', dark: '#8f1224', light: '#ff7a8a', handle: '#f4f1ea' },
  { id: 1, name: 'AMBER', short: 'AMB', colour: '#f2a007', dark: '#9a6200', light: '#ffd166', handle: '#263238' },
];

// Weight is release speed in m/s. The named zones are what the meter shows
// and what the skip calls: a guard stops short of the house, draw weight
// reaches the button, hit weight removes a stone, peel weight clears house.
export const WEIGHT_ZONES = [
  { name: 'GUARD', min: 2.55, max: 3.95, colour: '#57c7a3' },
  { name: 'DRAW', min: 3.95, max: 4.55, colour: '#4db2ff' },
  { name: 'HIT', min: 4.55, max: 5.85, colour: '#ffb703' },
  { name: 'PEEL', min: 5.85, max: 7.1, colour: '#ef476f' },
];
export const WEIGHT_MIN = 2.4;
export const WEIGHT_MAX = 7.1;

export function weightZoneName(speed) {
  for (const z of WEIGHT_ZONES) if (speed >= z.min && speed < z.max) return z.name;
  return speed < WEIGHT_ZONES[0].min ? 'SHORT' : 'PEEL';
}

export const worldToPx = (x, y) => ({
  px: SHEET.originX + x * SHEET.scale,
  py: SHEET.centreY + y * SHEET.scale,
});
export const pxToWorld = (px, py) => ({
  x: (px - SHEET.originX) / SHEET.scale,
  y: (py - SHEET.centreY) / SHEET.scale,
});
export const distToButton = (s) => Math.hypot(s.x - HOUSE.x, s.y - HOUSE.y);
