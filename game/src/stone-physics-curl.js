// Stone motion: ice friction, spin curl that grows as the stone slows,
// and elastic stone-on-stone collisions. The same stepper drives the live
// game, the aim preview and the AI skip's candidate-shot simulation, so a
// shot the preview promises is the shot the ice delivers.
import { HACK, STONE_RADIUS } from './rink-config.js';

export const ICE_FRICTION = 0.82;      // m/s^2 deceleration on unswept ice
export const SWEPT_FRICTION = 0.52;    // sweeping polishes the path ahead
export const CURL_ACCEL = 0.052;       // lateral m/s^2 at full spin, fresh stone
export const RESTITUTION = 0.93;       // granite-on-granite bounce

let nextStoneId = 1;
export function createStone(team, x, y) {
  return {
    id: nextStoneId++, team, x, y, vx: 0, vy: 0,
    spin: 0, angle: Math.random() * Math.PI * 2, moving: false, out: false,
    touched: false, delivered: false,
  };
}
export const cloneStones = (stones) => stones.map((s) => ({ ...s }));
export const stoneSpeed = (s) => Math.hypot(s.vx, s.vy);

/**
 * Advance every moving stone by dt seconds.
 * sweep = 0..1 sweeping strength on the delivered stone: it cuts friction
 * and holds the line straighter, which is how sweeping bends a shot.
 * Returns collision events [{a, b, impact}] for sound and sparks.
 */
export function stepStones(stones, dt, sweep = 0, deliveredId = -1) {
  const events = [];
  for (const s of stones) {
    if (s.out || !s.moving) continue;
    const speed = stoneSpeed(s);
    if (speed < 0.02) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
    const swept = s.id === deliveredId ? sweep : 0;
    const friction = ICE_FRICTION + (SWEPT_FRICTION - ICE_FRICTION) * swept;
    // Curl: lateral acceleration perpendicular to travel, stronger late in
    // the slide when the stone is slow — the classic curling bend.
    const lateFactor = 1 + Math.max(0, 1 - speed / 4.4) * 1.15;
    const curl = s.spin * CURL_ACCEL * lateFactor * (1 - 0.55 * swept);
    const px = -s.vy / speed, py = s.vx / speed; // left-hand perpendicular
    s.vx += px * curl * dt;
    s.vy += py * curl * dt;
    const newSpeed = Math.max(0, stoneSpeed(s) - friction * dt);
    const scale = stoneSpeed(s) > 0 ? newSpeed / stoneSpeed(s) : 0;
    s.vx *= scale; s.vy *= scale;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * 1.6;
    if (newSpeed === 0) s.moving = false;
  }
  // Collisions: equal-mass elastic exchange along the line of centres,
  // with a whisper of tangential drag so hit-and-roll shots behave.
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (a.out || b.out) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy), min = STONE_RADIUS * 2;
      if (d === 0 || d >= min) continue;
      const nx = dx / d, ny = dy / d;
      const overlap = (min - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel >= 0) continue;
      const impulse = -(1 + RESTITUTION) * rel / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      // The struck stone takes a little of the striker's spin.
      const spinSource = stoneSpeed(a) > stoneSpeed(b) ? a : b;
      const spinTarget = spinSource === a ? b : a;
      spinTarget.spin = spinTarget.spin * 0.6 + spinSource.spin * 0.4;
      a.moving = stoneSpeed(a) > 0.02;
      b.moving = stoneSpeed(b) > 0.02;
      a.touched = true; b.touched = true;
      events.push({ a, b, impact: -rel });
    }
  }
  return events;
}

/** Launch a fresh stone from the hack with aim angle, weight and spin. */
export function deliverStone(team, aimAngle, weight, spin) {
  const s = createStone(team, HACK.x, HACK.y);
  s.vx = Math.cos(aimAngle) * weight;
  s.vy = Math.sin(aimAngle) * weight;
  s.spin = spin;
  s.moving = true;
  s.delivered = true;
  return s;
}

/**
 * Simulate a candidate shot to rest on a clone of the house.
 * Used by the aim preview (path points) and the AI skip (final position).
 */
export function simulateShot(stones, team, aimAngle, weight, spin, wantPath = false) {
  const sim = cloneStones(stones).filter((s) => !s.out);
  for (const s of sim) { s.vx = 0; s.vy = 0; s.moving = false; }
  const shot = deliverStone(team, aimAngle, weight, spin);
  shot.id = -999;
  sim.push(shot);
  const path = wantPath ? [{ x: shot.x, y: shot.y }] : null;
  let guard = 0;
  while (sim.some((s) => s.moving) && guard++ < 2400) {
    stepStones(sim, 1 / 120, 0, -999);
    if (wantPath && guard % 14 === 0) path.push({ x: shot.x, y: shot.y });
    if (shot.x > 15.4 || Math.abs(shot.y) > 3.6) break;
  }
  if (wantPath) path.push({ x: shot.x, y: shot.y });
  return { stones: sim, shot, path };
}
