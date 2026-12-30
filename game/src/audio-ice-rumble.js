// Procedural WebAudio: granite rumble, collision clack, brush swish, chime.
// No audio assets; everything is synthesized after the first user gesture.
export class IceAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.rumbleGain = null;
    this.swishGain = null;
  }

  ensureStarted() {
    if (this.ctx || typeof window === "undefined") return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const noise = this.noiseBuffer();
    const rumble = this.ctx.createBufferSource();
    rumble.buffer = noise; rumble.loop = true;
    const low = this.ctx.createBiquadFilter();
    low.type = "lowpass"; low.frequency.value = 240;
    this.rumbleGain = this.ctx.createGain(); this.rumbleGain.gain.value = 0;
    rumble.connect(low).connect(this.rumbleGain).connect(this.ctx.destination);
    rumble.start();
    const swish = this.ctx.createBufferSource();
    swish.buffer = noise; swish.loop = true; swish.playbackRate.value = 1.7;
    const band = this.ctx.createBiquadFilter();
    band.type = "bandpass"; band.frequency.value = 2600; band.Q.value = 0.7;
    this.swishGain = this.ctx.createGain(); this.swishGain.gain.value = 0;
    swish.connect(band).connect(this.swishGain).connect(this.ctx.destination);
    swish.start();
  }

  noiseBuffer() {
    const len = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.72 + white * 0.28; // brownish rumble
      data[i] = last * 2.4;
    }
    return buffer;
  }

  setMotion(stoneSpeed, sweeping) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rumble = this.muted ? 0 : Math.min(0.22, stoneSpeed / 2400);
    const swish = this.muted || !sweeping ? 0 : 0.05;
    this.rumbleGain.gain.setTargetAtTime(rumble, t, 0.08);
    this.swishGain.gain.setTargetAtTime(swish, t, 0.05);
  }

  clack(strength) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(1900 + Math.min(900, strength * 2), t);
    osc.frequency.exponentialRampToValueAtTime(620, t + 0.07);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(Math.min(0.3, 0.06 + strength / 900), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t); osc.stop(t + 0.12);
  }

  chime(points) {
    if (!this.ctx || this.muted) return;
    const base = [523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < Math.min(4, 1 + points); i++) {
      const t = this.ctx.currentTime + i * 0.13;
      const osc = this.ctx.createOscillator();
      osc.type = "sine"; osc.frequency.value = base[i];
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t); osc.stop(t + 0.6);
    }
  }

  toggleMute() { this.muted = !this.muted; return this.muted; }
}
