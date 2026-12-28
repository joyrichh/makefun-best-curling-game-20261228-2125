// The laws of the sheet: house scoring, hammer passing, hog-line and
// free-guard-zone enforcement, and the position value the AI skip reads.
import { BACK_LINE_X, HOG_LINE_X, HOUSE, SHEET, STONE_RADIUS, TEE_LINE_X, distToButton } from './rink-config.js';

export const inHouse = (s) => !s.out && distToButton(s) <= HOUSE.radius + STONE_RADIUS;
export const inFreeGuardZone = (s) =>
  !s.out && !inHouse(s) && s.x > HOG_LINE_X && s.x < TEE_LINE_X && Math.abs(s.y) <= SHEET.halfWidth;

/** Score an end: only the team with the closest stone counts, one point
 *  per stone nearer the button than the opponent's best. */
export function scoreEnd(stones) {
  const counting = stones.filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b));
  if (!counting.length) return { team: -1, points: 0, countingIds: [] };
  const winner = counting[0].team;
  const bestOther = counting.find((s) => s.team !== winner);
  const limit = bestOther ? distToButton(bestOther) : Infinity;
  const mine = counting.filter((s) => s.team === winner && distToButton(s) < limit);
  return { team: winner, points: mine.length, countingIds: mine.map((s) => s.id) };
}

/** Hammer (last stone) passes to the team that did not score; a blank
 *  end keeps the hammer where it was — the strategic heart of curling. */
export function nextHammer(currentHammer, endResult) {
  if (endResult.team === -1) return currentHammer;
  return 1 - endResult.team;
}

/** Stones that leave the sheet, cross the back line, or stop short of the
 *  hog line without touching another stone are removed from play. */
export function applySheetBoundaries(stones, delivered) {
  const removed = [];
  for (const s of stones) {
    if (s.out || s.moving) continue;
    const offSheet = Math.abs(s.y) > SHEET.halfWidth + STONE_RADIUS * 0.4;
    const throughHouse = s.x - STONE_RADIUS > BACK_LINE_X;
    const hogged = delivered && s.id === delivered.id && !s.touched && s.x + STONE_RADIUS < HOG_LINE_X;
    if (offSheet || throughHouse || hogged) { s.out = true; removed.push(s); }
  }
  return removed;
}

/**
 * Free guard zone: during the first five deliveries of an end, an opponent
 * stone resting in the zone may not be removed by a take-out. If it is,
 * it is restored and the delivered stone is removed instead.
 */
export function enforceFreeGuardZone(before, stones, delivered, deliveryNumber) {
  if (deliveryNumber > 5 || !delivered) return null;
  for (const prior of before) {
    if (prior.team === delivered.team || !inFreeGuardZone(prior)) continue;
    const now = stones.find((s) => s.id === prior.id);
    const gone = !now || now.out || Math.abs(now.y) > SHEET.halfWidth || now.x > BACK_LINE_X;
    if (gone && now) {
      now.x = prior.x; now.y = prior.y; now.vx = 0; now.vy = 0;
      now.moving = false; now.out = false;
      delivered.out = true; delivered.moving = false;
      return { restored: now, removed: delivered };
    }
  }
  return null;
}

/**
 * How good a resting position is for `team`, in rough expected points.
 * Counting stones dominate; guards in front of counting stones and stones
 * buried behind cover are worth a fraction; opponent counters subtract.
 */
export function positionValue(stones, team) {
  const live = stones.filter((s) => !s.out);
  const result = scoreEnd(live);
  let value = 0;
  if (result.team === team) value += result.points;
  else if (result.team !== -1) value -= result.points;
  for (const s of live) {
    const mine = s.team === team ? 1 : -1;
    if (inHouse(s)) value += mine * Math.max(0, 0.35 - distToButton(s) * 0.16);
    if (inFreeGuardZone(s)) {
      // A guard is worth most when it covers a friendly counting stone.
      const covers = live.some((o) => o.team === s.team && inHouse(o) && Math.abs(o.y - s.y) < 0.55);
      value += mine * (covers ? 0.42 : 0.16);
    }
  }
  return value;
}
