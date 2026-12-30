// End scoring, hammer passing, hog-line and free-guard-zone rules.
import { HOUSE, HOG_X, STONE_R } from "./rink-config.js";

export function distToButton(s) {
  return Math.hypot(s.x - HOUSE.x, s.y - HOUSE.y);
}
// A stone counts when any part of it touches the house.
export function inHouse(s) {
  return !s.out && distToButton(s) <= HOUSE.r + STONE_R * 0.6;
}
export function inGuardZone(s) {
  return !s.out && s.x > HOG_X && s.x < HOUSE.x - HOUSE.r && !inHouse(s);
}

// Score an end: the team with the closest stone scores one for every stone
// nearer the button than the opponent's best. A blank end scores nobody.
export function scoreEnd(stones) {
  const counting = stones.filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b));
  if (counting.length === 0) return { team: -1, points: 0, countingIds: [] };
  const winner = counting[0].team;
  const oppBest = counting.find((s) => s.team !== winner);
  const limit = oppBest ? distToButton(oppBest) : Infinity;
  const scoring = counting.filter((s) => s.team === winner && distToButton(s) < limit);
  return { team: winner, points: scoring.length, countingIds: scoring.map((s) => s.id) };
}

// Hammer (last stone) passes to the team that did not score; a blank end
// keeps the hammer where it is — the reason teams blank on purpose.
export function hammerAfterEnd(hammerTeam, endResult) {
  if (endResult.team === -1) return hammerTeam;
  return endResult.team === 0 ? 1 : 0;
}

// A delivered stone that stops short of the hog line without touching
// another stone is removed from play.
export function hogViolation(shot) {
  return !shot.out && !shot.touched && shot.x + STONE_R < HOG_X;
}

// Free guard zone: during the first four deliveries of an end, an opponent
// guard in the zone may not be removed from play. Returns the offending
// guard's id from the pre-shot snapshot, or -1 when the shot was legal.
export function freeGuardViolation(before, after, throwingTeam, deliveryNumber) {
  if (deliveryNumber > 4) return -1;
  for (const prev of before) {
    if (prev.team === throwingTeam || prev.out) continue;
    if (!(prev.x > HOG_X && prev.x < HOUSE.x - HOUSE.r)) continue;
    const now = after.find((s) => s.id === prev.id);
    if (!now || now.out) return prev.id;
  }
  return -1;
}

// Who throws delivery number n (1-based) of an end: teams alternate and the
// hammer team throws the last stone.
export function throwerForDelivery(deliveryNumber, hammerTeam, stonesPerTeam) {
  const total = stonesPerTeam * 2;
  const lastThrower = hammerTeam;
  const firstThrower = hammerTeam === 0 ? 1 : 0;
  if (deliveryNumber > total) return -1;
  return deliveryNumber % 2 === 1 ? firstThrower : lastThrower;
}

// Position evaluation for the AI and the shot callout: positive favours team.
export function evaluatePosition(stones, team) {
  const result = scoreEnd(stones);
  let value = 0;
  if (result.team === team) value += 3 + result.points * 2.2;
  else if (result.team !== -1) value -= 3 + result.points * 2.2;
  for (const s of stones) {
    if (s.out) continue;
    const d = distToButton(s);
    const closeness = Math.max(0, 1 - d / (HOUSE.r * 1.9));
    const guardBonus = inGuardZone(s) ? 0.35 : 0;
    const sign = s.team === team ? 1 : -1;
    value += sign * (closeness * closeness * 1.6 + guardBonus);
  }
  return value;
}
