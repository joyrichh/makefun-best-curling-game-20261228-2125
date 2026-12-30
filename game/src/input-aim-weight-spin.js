// Player input: mouse aims, wheel / W-S sets weight, Q-E picks the turn,
// Space or click delivers, holding and scrubbing sweeps.
import { HACK_X, CENTER_Y, MIN_WEIGHT, MAX_WEIGHT } from "./rink-config.js";

export class ShotInput {
  constructor(canvas, hooks) {
    this.canvas = canvas;
    this.hooks = hooks; // {onDeliver, onAnyGesture, isAiming, isMoving}
    this.aimAngle = 0;
    this.weight = 312; // draw weight to the button
    this.spin = 1;
    this.mouse = { x: 1006, y: CENTER_Y, down: false };
    this.keys = new Set();
    this.attach();
  }

  toGameCoords(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (this.canvas.width / rect.width),
      y: (event.clientY - rect.top) * (this.canvas.height / rect.height),
    };
  }

  attach() {
    const c = this.canvas;
    c.addEventListener("mousemove", (e) => {
      const p = this.toGameCoords(e);
      this.mouse.x = p.x; this.mouse.y = p.y;
      if (this.hooks.isAiming()) {
        const raw = Math.atan2(p.y - CENTER_Y, Math.max(60, p.x - HACK_X));
        this.aimAngle = Math.max(-0.32, Math.min(0.32, raw));
      }
      if (this.hooks.isMoving()) this.hooks.onScrub(p.x);
    });
    c.addEventListener("mousedown", (e) => {
      this.hooks.onAnyGesture();
      this.mouse.down = true;
      if (this.hooks.isAiming()) this.hooks.onDeliver();
    });
    window.addEventListener("mouseup", () => { this.mouse.down = false; });
    c.addEventListener("wheel", (e) => {
      e.preventDefault();
      if (this.hooks.isAiming()) this.adjustWeight(e.deltaY < 0 ? 7 : -7);
    }, { passive: false });
    window.addEventListener("keydown", (e) => {
      this.hooks.onAnyGesture();
      const key = e.key.toLowerCase();
      if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) e.preventDefault();
      if (e.repeat) { this.keys.add(key); return; }
      this.keys.add(key);
      if (key === "q") this.spin = -1;
      if (key === "e") this.spin = 1;
      if (key === " " && this.hooks.isAiming()) this.hooks.onDeliver();
      this.hooks.onKey(key);
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.key.toLowerCase()));
  }

  adjustWeight(delta) {
    this.weight = Math.max(MIN_WEIGHT, Math.min(MAX_WEIGHT, this.weight + delta));
  }

  // Held keys: arrows/WASD nudge aim and weight; Space sweeps.
  poll(dt) {
    if (!this.hooks.isAiming()) return;
    const aimRate = 0.16 * dt;
    if (this.keys.has("a") || this.keys.has("arrowleft")) this.aimAngle -= aimRate;
    if (this.keys.has("d") || this.keys.has("arrowright")) this.aimAngle += aimRate;
    this.aimAngle = Math.max(-0.32, Math.min(0.32, this.aimAngle));
    if (this.keys.has("w") || this.keys.has("arrowup")) this.adjustWeight(150 * dt);
    if (this.keys.has("s") || this.keys.has("arrowdown")) this.adjustWeight(-150 * dt);
  }

  get sweepingHeld() {
    return this.mouse.down || this.keys.has(" ");
  }
}
