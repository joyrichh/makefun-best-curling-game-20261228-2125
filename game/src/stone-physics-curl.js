// Stone motion: ice friction, spin curl that grows as the stone slows,
// and elastic stone-on-stone collisions (take-outs, raises, doubles).
import {
  ICE, STONE_R, ICE_FRICTION, CURL_STRENGTH, RESTITUTION, STOP_SPEED,
  SWEEP_FRICTION_FACTOR, SWEEP_CURL_FACTOR, BACK_X,
} from "./rink-config.js";

let nextStoneId = 1;
export function makeStone(team, x, y) {
  return {
    id: nextStoneId++, team, x, y, vx: 0, vy: 0, spin: 0, angle: 0,
    moving: false, delivered: false, out: false, touched: false,
  };
}
export function cloneStone(s) { return { ...s }; }
export function stoneSpeed(s) { return Math.hypot(s.vx, s.vy); }

// Advance every stone one fixed step. `sweeping` applies to the delivered
// stone only (the one the brushes are in front of).
export function stepStones(stones, dt, deliveredId = -1, sweeping = false, events = null) {
  for (const s of stones) {
    if (s.out || !s.moving) continue;
    const speed = stoneSpeed(s);
    if (speed <= STOP_SPEED) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
    const swept = sweeping && s.id === deliveredId;
    const friction = ICE_FRICTION * (swept ? SWEEP_FRICTION_FACTOR : 1);
    // Curl: lateral acceleration perpendicular to travel, stronger late.
    const curlScale = Math.min(2.3, Math.max(0.45, 190 / (speed + 55)));
    const curl = s.spin * CURL_STRENGTH * curlScale * (swept ? SWEEP_CURL_FACTOR : 1);
    const ux = s.vx / speed, uy = s.vy / speed;
    s.vx += (-uy * curl - ux * friction) * dt;
    s.vy += (ux * curl - uy * friction) * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * 1.6;
    if (stoneSpeed(s) <= STOP_SPEED) { s.vx = 0; s.vy = 0; s.moving = false; }
  }
  resolveCollisions(stones, events);
  for (const s of stones) {
    if (s.out) continue;
    // Out of play: past the back line or off the side of the sheet.
    if (s.x - STONE_R > BACK_X || s.y < ICE.y - 6 || s.y > ICE.y + ICE.h + 6 || s.x < ICE.x - 30) {
      if (s.moving || s.delivered) { s.out = true; s.moving = false; s.vx = 0; s.vy = 0; }
    }
  }
}

export function resolveCollisions(stones, events = null) {
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (a.out) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (b.out) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = STONE_R * 2;
      if (dist === 0 || dist >= minDist) continue;
      const nx = dx / dist, ny = dy / dist;
      // Separate overlapping stones.
      const push = (minDist - dist) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      // Equal-mass elastic exchange along the line of centres.
      const vaN = a.vx * nx + a.vy * ny;
      const vbN = b.vx * nx + b.vy * ny;
      const rel = vaN - vbN;
      if (rel <= 0) continue;
      const impulse = ((1 + RESTITUTION) / 2) * rel;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.moving = stoneSpeed(a) > STOP_SPEED;
      b.moving = stoneSpeed(b) > STOP_SPEED;
      a.touched = true; b.touched = true;
      if (events) events.push({ type: "clack", x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, strength: rel });
    }
  }
}

export function anyMoving(stones) {
  return stones.some((s) => !s.out && s.moving);
}

// Run a whole shot on clones; used by the aim preview and the AI skip so
// both judge a shot with exactly the physics the real delivery will use.
export function simulateShot(existing, team, startX, startY, angle, speed, spin, sweep = false) {
  const stones = existing.filter((s) => !s.out).map(cloneStone);
  const shot = makeStone(team, startX, startY);
  shot.vx = Math.cos(angle) * speed;
  shot.vy = Math.sin(angle) * speed;
  shot.spin = spin;
  shot.moving = true;
  shot.delivered = true;
  stones.push(shot);
  const path = [{ x: shot.x, y: shot.y }];
  const dt = 1 / 120;
  for (let step = 0; step < 120 * 16 && anyMoving(stones); step++) {
    stepStones(stones, dt, shot.id, sweep);
    if (step % 6 === 0) path.push({ x: shot.x, y: shot.y });
  }
  path.push({ x: shot.x, y: shot.y });
  return { stones, shot, path };
}
