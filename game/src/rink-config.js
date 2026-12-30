// Aurora Granite — rink geometry and tuning constants, shared by physics, AI and rendering.
export const VIEW = { width: 1280, height: 720 };
export const ICE = { x: 52, y: 86, w: 1176, h: 540 };
export const CENTER_Y = ICE.y + ICE.h / 2; // 356
export const HACK_X = 158;
export const HOUSE = { x: 1006, y: CENTER_Y, r: 152 };
export const HOG_X = 452;
export const BACK_X = 1192;
export const TEE_X = HOUSE.x;
export const STONE_R = 17;
export const STONES_PER_TEAM = 8;
export const TOTAL_ENDS = 4;

// Friction deceleration in px/s^2. Draw weight from the hack to the button
// (about 850 px) needs v = sqrt(2 * a * d) ~= 310 px/s at this friction.
export const ICE_FRICTION = 57;
// Lateral curl acceleration at full spin, scaled up as the stone slows.
export const CURL_STRENGTH = 7.5;
export const RESTITUTION = 0.93;
export const STOP_SPEED = 4;

// Sweeping warms the ice: less friction (stone runs farther) and less curl
// (the line straightens) while the brushes are working.
export const SWEEP_FRICTION_FACTOR = 0.85;
export const SWEEP_CURL_FACTOR = 0.4;

export const TEAMS = [
  { id: 0, name: "CRIMSON", short: "CRI", color: "#e63950", dark: "#8f1d30", light: "#ffb3c0" },
  { id: 1, name: "AMBER", short: "AMB", color: "#f5a623", dark: "#9a6206", light: "#ffe1a8" },
];

export const WEIGHT_ZONES = [
  { name: "GUARD", min: 205, max: 268, color: "#57c7ff" },
  { name: "DRAW", min: 268, max: 348, color: "#5ee08a" },
  { name: "HIT", min: 348, max: 478, color: "#ffd166" },
  { name: "PEEL", min: 478, max: 600, color: "#ff7b72" },
];
export const MIN_WEIGHT = 190;
export const MAX_WEIGHT = 600;

export function weightZoneName(speed) {
  for (const zone of WEIGHT_ZONES) if (speed >= zone.min && speed < zone.max) return zone.name;
  return speed < MIN_WEIGHT + 15 ? "GUARD" : "PEEL";
}

// Speed that stops a stone after travelling `distance` px on unswept ice.
export function speedForDistance(distance) {
  return Math.sqrt(2 * ICE_FRICTION * Math.max(0, distance));
}
