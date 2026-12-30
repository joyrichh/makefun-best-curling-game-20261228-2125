// The AI skip: builds candidate shots (draw, guard, freeze, take-out, peel),
// plays each one out with the real physics, and calls the best of them.
import { HOUSE, HACK_X, CENTER_Y, speedForDistance, STONE_R } from "./rink-config.js";
import { simulateShot } from "./stone-physics-curl.js";
import { distToButton, inHouse, scoreEnd, evaluatePosition } from "./house-scoring-hammer-rules.js";

// Aim angle from the hack at a target point, allowing for curl drift:
// a spinning stone bends toward its spin side, so aim off by the drift.
function aimAt(tx, ty, spin, speed) {
  const drift = spin * Math.min(46, 9000 / Math.max(180, speed));
  return Math.atan2(ty - drift - CENTER_Y, tx - HACK_X);
}

function candidateShots(stones, team, deliveryNumber) {
  const shots = [];
  const opp = stones.filter((s) => s.team !== team && !s.out);
  const oppInHouse = opp.filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b));
  const myInHouse = stones.filter((s) => s.team === team && inHouse(s));
  const distTo = (x) => x - HACK_X;

  // Draws to the button and to either side of it (both turns).
  for (const [tx, ty, label] of [
    [HOUSE.x, HOUSE.y, "draw to the button"],
    [HOUSE.x - 34, HOUSE.y - 52, "draw top of the house"],
    [HOUSE.x + 26, HOUSE.y + 58, "draw back of the house"],
    [HOUSE.x - 70, HOUSE.y + 20, "draw to the four-foot"],
  ]) {
    for (const spin of [1, -1]) {
      const speed = speedForDistance(distTo(tx) + 6);
      shots.push({ label, angle: aimAt(tx, ty, spin, speed), speed, spin });
    }
  }
  // Centre guard early, corner guard when already counting.
  if (deliveryNumber <= 6 || myInHouse.length > 0) {
    for (const gy of [CENTER_Y, CENTER_Y - 96, CENTER_Y + 96]) {
      const gx = HOUSE.x - HOUSE.r - 96;
      const spin = gy <= CENTER_Y ? 1 : -1;
      const speed = speedForDistance(distTo(gx));
      shots.push({ label: gy === CENTER_Y ? "centre guard" : "corner guard", angle: aimAt(gx, gy, spin, speed), speed, spin });
    }
  }
  // Take-outs on the opponent's best stones, plus a peel on their guard.
  for (const target of oppInHouse.slice(0, 3)) {
    for (const power of [1.28, 1.5]) {
      const speed = speedForDistance(distTo(target.x)) * power;
      shots.push({
        label: power > 1.4 ? "hit and roll" : "take-out",
        angle: aimAt(target.x, target.y, target.y < CENTER_Y ? -1 : 1, speed),
        speed, spin: target.y < CENTER_Y ? -1 : 1,
      });
    }
    // Freeze: draw weight that stops touching their stone.
    const freezeSpeed = speedForDistance(distTo(target.x) - STONE_R * 2 + 4);
    shots.push({
      label: "freeze on their stone",
      angle: aimAt(target.x - STONE_R * 2, target.y, 1, freezeSpeed),
      speed: freezeSpeed, spin: 1,
    });
  }
  const oppGuards = opp.filter((s) => s.x > 452 && s.x < HOUSE.x - HOUSE.r);
  if (oppGuards.length > 0 && deliveryNumber > 4) {
    const g = oppGuards[0];
    const speed = speedForDistance(distTo(g.x)) * 1.55;
    shots.push({ label: "peel the guard", angle: aimAt(g.x, g.y, 1, speed), speed, spin: 1 });
  }
  return shots;
}

// Choose a shot; `error` (px/s and radians sigma) is the difficulty dial.
export function chooseAiShot(stones, team, deliveryNumber, error = 7, rng = Math.random) {
  const before = evaluatePosition(stones, team);
  let best = null;
  for (const cand of candidateShots(stones, team, deliveryNumber)) {
    const sim = simulateShot(stones, team, HACK_X, CENTER_Y, cand.angle, cand.speed, cand.spin);
    let value = evaluatePosition(sim.stones, team);
    // Late in the end, protect a score; early, value building the house.
    const result = scoreEnd(sim.stones);
    if (deliveryNumber >= 13 && result.team === team) value += 1.2;
    if (deliveryNumber <= 4 && cand.label.includes("guard")) value += 0.5;
    // Early stones build the house: guards and draws first, hitting only
    // once the opponent is counting two or the end is getting late.
    const oppCounting = scoreEnd(stones).team !== team && scoreEnd(stones).team !== -1
      ? scoreEnd(stones).points : 0;
    if (deliveryNumber <= 8 && (cand.label.includes("take-out") || cand.label.includes("hit"))) {
      value -= oppCounting >= 2 ? 0.4 : 2.6;
    }
    if (deliveryNumber <= 6 && cand.label.includes("draw")) value += 0.7;
    if (!best || value > best.value) best = { ...cand, value, gain: value - before };
  }
  const gauss = () => (rng() + rng() + rng() - 1.5) / 1.5;
  return {
    label: best.label,
    angle: best.angle + gauss() * error * 0.00045,
    speed: best.speed + gauss() * error,
    spin: best.spin,
    // Sweepers carry a guard the last few feet; a draw is left to its weight
    // so the delivered stone rests where the simulation said it would.
    sweep: best.label.includes("guard") && rng() < 0.8,
  };
}
