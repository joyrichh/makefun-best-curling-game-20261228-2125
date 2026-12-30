// Sweeping: brush work in front of a moving stone. It warms the ice so the
// stone runs farther and curls less, and it leaves a frost trail behind.
export class SweepState {
  constructor() {
    this.active = false;
    this.heat = 0; // 0..1 how worked the ice in front of the stone is
    this.stamina = 1;
    this.trail = []; // frost marks {x, y, life, width}
    this.spray = []; // ice crystals kicked up by the brushes
    this.lastScrubX = null;
    this.scrubEnergy = 0;
  }

  reset() {
    this.active = false;
    this.heat = 0;
    this.stamina = Math.min(1, this.stamina + 0.35);
    this.lastScrubX = null;
    this.scrubEnergy = 0;
  }

  // Mouse scrubbing: fast side-to-side movement in front of the stone.
  scrub(mouseX) {
    if (this.lastScrubX !== null) {
      this.scrubEnergy = Math.min(1.4, this.scrubEnergy + Math.abs(mouseX - this.lastScrubX) / 90);
    }
    this.lastScrubX = mouseX;
  }

  // holding: Space / mouse held down, or an AI sweeper at work.
  update(dt, stone, holding, rng = Math.random) {
    this.scrubEnergy = Math.max(0, this.scrubEnergy - dt * 2.6);
    const want = holding || this.scrubEnergy > 0.25;
    this.active = Boolean(want && stone && stone.moving && this.stamina > 0.02);
    if (this.active) {
      this.stamina = Math.max(0, this.stamina - dt * 0.16);
      this.heat = Math.min(1, this.heat + dt * 3.2);
      const ahead = 34;
      const speed = Math.hypot(stone.vx, stone.vy) || 1;
      const ux = stone.vx / speed, uy = stone.vy / speed;
      const bx = stone.x + ux * ahead, by = stone.y + uy * ahead;
      this.trail.push({ x: bx, y: by, life: 1, width: 30 + this.heat * 16, angle: Math.atan2(uy, ux) });
      if (this.trail.length > 340) this.trail.splice(0, this.trail.length - 340);
      for (let i = 0; i < 3; i++) {
        this.spray.push({
          x: bx + (rng() - 0.5) * 34, y: by + (rng() - 0.5) * 34,
          vx: -ux * (30 + rng() * 70) + (rng() - 0.5) * 60,
          vy: -uy * (30 + rng() * 70) + (rng() - 0.5) * 60,
          life: 0.55 + rng() * 0.4,
        });
      }
    } else {
      this.heat = Math.max(0, this.heat - dt * 1.8);
      this.stamina = Math.min(1, this.stamina + dt * 0.05);
    }
    for (const mark of this.trail) mark.life -= dt * 0.16;
    this.trail = this.trail.filter((m) => m.life > 0);
    for (const p of this.spray) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
    this.spray = this.spray.filter((p) => p.life > 0);
    return this.active;
  }

  // Pre-lay a frost trail along a path (screenshot scenes, AI deliveries).
  layTrailAlong(path) {
    for (let i = 0; i < path.length; i++) {
      const p = path[i];
      const q = path[Math.min(path.length - 1, i + 1)];
      this.trail.push({ x: p.x, y: p.y, life: 0.55 + 0.45 * (i / path.length), width: 40, angle: Math.atan2(q.y - p.y, q.x - p.x) });
    }
  }
}
