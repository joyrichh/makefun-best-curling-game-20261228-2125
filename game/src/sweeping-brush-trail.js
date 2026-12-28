// Sweeping: two sweepers work the ice ahead of the stone. Scrubbing the
// mouse (or mashing the arrow keys) builds sweep heat; heat polishes the
// path, cutting friction and holding the line — and leaves the frost
// brush trail and ice spray you see behind the stone.
export class Sweeping {
  constructor() {
    this.heat = 0;          // 0..1 current sweeping strength
    this.trail = [];        // frost streak points {x, y, life, width}
    this.spray = [];        // ice particles {x, y, vx, vy, life}
    this.lastMouseX = null;
    this.phase = 0;         // broom stroke animation phase
  }
  reset() { this.heat = 0; this.trail = []; this.spray = []; this.lastMouseX = null; }

  /** Feed mouse movement while a stone slides: fast side-to-side scrubbing
   *  is what heats the ice. */
  scrub(mouseX) {
    if (this.lastMouseX !== null) {
      const speed = Math.abs(mouseX - this.lastMouseX);
      this.heat = Math.min(1, this.heat + speed / 900);
    }
    this.lastMouseX = mouseX;
  }
  keyMash() { this.heat = Math.min(1, this.heat + 0.16); }

  /** Advance one frame; stone is the sliding stone or null. */
  update(dt, stone) {
    this.phase += dt * (4 + this.heat * 14);
    this.heat = Math.max(0, this.heat - dt * 0.55);
    if (stone && stone.moving && this.heat > 0.08) {
      const back = 0.34;
      const speed = Math.hypot(stone.vx, stone.vy) || 1;
      const bx = stone.x - (stone.vx / speed) * back;
      const by = stone.y - (stone.vy / speed) * back;
      this.trail.push({ x: bx, y: by, life: 1, width: 0.16 + this.heat * 0.3 });
      if (this.trail.length > 260) this.trail.shift();
      for (let i = 0; i < 3; i++) {
        this.spray.push({
          x: bx + (Math.random() - 0.5) * 0.4, y: by + (Math.random() - 0.5) * 0.4,
          vx: -stone.vx * 0.22 + (Math.random() - 0.5) * 0.8,
          vy: (Math.random() - 0.5) * 1.6, life: 0.5 + Math.random() * 0.4,
        });
      }
    }
    for (const t of this.trail) t.life -= dt * 0.16;
    this.trail = this.trail.filter((t) => t.life > 0);
    for (const p of this.spray) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
    this.spray = this.spray.filter((p) => p.life > 0);
  }

  /** Seed a ready-made brush trail for screenshot states. */
  seedTrail(points) {
    this.trail = points.map((p, i) => ({
      x: p.x, y: p.y, life: 0.45 + 0.55 * (i / Math.max(1, points.length - 1)), width: 0.34,
    }));
    this.heat = 0.92;
  }
}
