// Procedural ice audio with WebAudio — no sound files, no network.
// Stone rumble follows sliding speed, granite clacks on collision,
// brush swishes while sweeping, and a soft chime when a stone stops
// counting in the house.
export class IceAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.rumbleGain = null;
  }
  ensure() {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    try {
      this.ctx = new AudioContext();
      const len = this.ctx.sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) { // brown-ish noise for granite on pebble
        const white = Math.random() * 2 - 1;
        last = (last + 0.03 * white) / 1.03;
        data[i] = last * 3.2;
      }
      this.noiseBuffer = buffer;
      const src = this.ctx.createBufferSource();
      src.buffer = buffer; src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = 420;
      this.rumbleGain = this.ctx.createGain();
      this.rumbleGain.gain.value = 0;
      src.connect(filter).connect(this.rumbleGain).connect(this.ctx.destination);
      src.start();
    } catch { this.ctx = null; }
  }
  setRumble(speed, sweeping) {
    if (!this.ctx || !this.rumbleGain) return;
    const target = this.muted ? 0 : Math.min(0.16, speed * 0.028) + (sweeping ? 0.03 : 0);
    this.rumbleGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
  }
  clack(impact) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1900 + Math.random() * 500, t);
    osc.frequency.exponentialRampToValueAtTime(700, t + 0.07);
    gain.gain.setValueAtTime(Math.min(0.5, 0.12 + impact * 0.14), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t); osc.stop(t + 0.13);
  }
  chime() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    for (const [freq, delay] of [[880, 0], [1318, 0.09]]) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine'; osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t + delay);
      gain.gain.exponentialRampToValueAtTime(0.12, t + delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.5);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t + delay); osc.stop(t + delay + 0.55);
    }
  }
  toggleMute() { this.muted = !this.muted; if (this.muted) this.setRumble(0, false); return this.muted; }
}
