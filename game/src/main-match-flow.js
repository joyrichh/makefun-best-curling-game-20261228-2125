// Match flow: ends, alternating deliveries, hammer, the AI skip's turns,
// shot-lab practice setups, and the seeded screenshot states the dossier
// photographs. One fixed-timestep loop drives physics and rendering.
import { HOUSE, STONES_PER_END, TEAMS, WEIGHT_MAX, WEIGHT_MIN, distToButton, weightZoneName } from './rink-config.js';
import { createStone, deliverStone, simulateShot, stepStones, stoneSpeed } from './stone-physics-curl.js';
import {
  applySheetBoundaries, enforceFreeGuardZone, inHouse, nextHammer, scoreEnd,
} from './house-scoring-hammer-rules.js';
import { AI_LEVELS, chooseAiShot } from './ai-skip-shot-simulation.js';
import { Sweeping } from './sweeping-brush-trail.js';
import { IceAudio } from './audio-ice-rumble.js';
import { renderFrame } from './render-aurora-sheet.js';
import { attachInput } from './input-aim-weight-spin.js';

const LAB_SETUPS = [
  {
    name: 'Shot Lab 1 · Draw to the button',
    stones: [[1, 10.4, 0.1], [1, 12.9, -0.8], [0, 11.7, 1.15]],
    grade: (s) => distToButton(s) < 0.35 ? 'Button! Tournament draw.' : distToButton(s) < 0.9 ? 'Counting, nicely drawn.' : 'Missed the house — mind the curl.',
  },
  {
    name: 'Shot Lab 2 · Peel the centre guard',
    stones: [[1, 10.45, 0], [1, 12.45, 0.25], [0, 12.0, -1.0]],
    grade: (s, stones) => stones.some((o) => o.team === 1 && !o.out && o.x > 10 && o.x < 11 && Math.abs(o.y) < 0.4)
      ? 'Guard still standing — peel weight, straight at it.' : 'Guard peeled. The house is open.',
  },
  {
    name: 'Shot Lab 3 · Hit and roll behind cover',
    stones: [[1, 12.3, -0.2], [0, 11.2, 0.95], [1, 13.2, 0.9]],
    grade: (s) => inHouse(s) ? 'Rolled in and counting. Skip would nod.' : 'Take-out made, roll missed the house.',
  },
];

class CurlingGame {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.audio = new IceAudio();
    this.state = {
      stones: [], score: [0, 0], end: 1, totalEnds: 4, hammerTeam: 0,
      turnTeam: 1, stonesLeft: [8, 8], phase: 'aim', aim: 0, weight: 4.28,
      spin: 1, previewPath: null, delivered: null, sweeping: new Sweeping(),
      sweepHeat: 0, banner: null, countingIds: [], shotCall: '', turnLabel: '',
      modeLabel: '', helpText: '', buttons: [], aiLevel: 1, twoPlayer: false,
      labIndex: -1, deliveryNumber: 0, beforeShot: [], aiTimer: 0, endScores: [],
    };
    this.buildButtons();
    attachInput(canvas, this);
    const shot = new URLSearchParams(location.search).get('shot');
    if (shot) this.screenshotState(shot);
    else this.newMatch();
    this.lastTime = performance.now();
    requestAnimationFrame((t) => this.frame(t));
  }

  buildButtons() {
    const s = this.state;
    const defs = [
      ['NEW MATCH', () => this.newMatch()],
      ['ENDS 4', () => { s.totalEnds = s.totalEnds === 4 ? 8 : s.totalEnds === 8 ? 2 : 4; this.newMatch(); }],
      ['AI PROVINCIAL', () => { s.aiLevel = (s.aiLevel + 1) % 3; this.buildButtons(); }],
      ['2P HOTSEAT', () => { s.twoPlayer = !s.twoPlayer; this.buildButtons(); this.updateLabels(); }],
      ['SHOT LAB', () => this.startLab((s.labIndex + 1) % LAB_SETUPS.length)],
      ['SOUND ON', () => this.toggleSound()],
    ];
    s.buttons = defs.map(([label, action], i) => ({
      label: i === 1 ? `ENDS ${s.totalEnds}` : i === 2 ? `AI ${AI_LEVELS[s.aiLevel].name}` : i === 5 ? `SOUND ${this.audio.muted ? 'OFF' : 'ON'}` : label,
      action, x: 1012 + (i % 3) * 84, y: 658 + Math.floor(i / 3) * 30, w: 80, h: 25,
      active: (i === 3 && s.twoPlayer) || (i === 4 && s.labIndex >= 0),
    }));
  }
  clickButton(p) {
    if (this.state.phase === 'sliding') return false;
    const b = this.state.buttons.find((btn) => p.x >= btn.x && p.x <= btn.x + btn.w && p.y >= btn.y && p.y <= btn.y + btn.h);
    if (b) { b.action(); return true; }
    return false;
  }
  onMouseMove() {}
  toggleSound() { this.audio.toggleMute(); this.buildButtons(); }
  isHumanTurn() {
    return this.state.labIndex >= 0 || this.state.twoPlayer || this.state.turnTeam === 0;
  }

  newMatch() {
    const s = this.state;
    s.score = [0, 0]; s.end = 1; s.hammerTeam = 0; s.labIndex = -1; s.endScores = [];
    this.buildButtons();
    this.startEnd();
  }
  startEnd() {
    const s = this.state;
    s.stones = [];
    s.stonesLeft = [STONES_PER_END, STONES_PER_END];
    s.turnTeam = 1 - s.hammerTeam; // hammer throws last
    s.deliveryNumber = 0;
    s.banner = { title: `END ${s.end}`, sub: `${TEAMS[s.hammerTeam].name} has the hammer — last stone` };
    this.beginTurn();
  }
  startLab(index) {
    const s = this.state;
    s.labIndex = index;
    const setup = LAB_SETUPS[index];
    s.stones = setup.stones.map(([team, x, y]) => createStone(team, x, y));
    s.stonesLeft = [1, 0];
    s.turnTeam = 0; s.hammerTeam = 0; s.end = 1; s.totalEnds = 4;
    s.banner = { title: setup.name, sub: 'One stone. Make it count — SHOT LAB again for the next setup' };
    this.buildButtons();
    this.beginTurn();
  }
  beginTurn() {
    const s = this.state;
    s.phase = 'aim';
    s.delivered = null;
    s.sweeping.reset();
    s.aim = 0; s.weight = 4.28; s.spin = 1;
    const result = scoreEnd(s.stones);
    s.countingIds = result.countingIds;
    this.updateLabels();
    this.refreshPreview();
    if (!this.isHumanTurn()) s.aiTimer = 1.1;
  }
  updateLabels() {
    const s = this.state;
    s.modeLabel = s.labIndex >= 0 ? 'SHOT LAB · practice setups'
      : s.twoPlayer ? '2P HOTSEAT · same sheet, bragging rights'
      : `YOU vs AI SKIP · ${AI_LEVELS[s.aiLevel].name}`;
    const who = s.labIndex >= 0 ? 'YOUR SHOT'
      : this.isHumanTurn() ? `${TEAMS[s.turnTeam].name} TO THROW`
      : 'AI SKIP IS READING THE HOUSE…';
    s.turnLabel = who;
    if (s.phase === 'aim' && this.isHumanTurn()) {
      s.shotCall = `Skip calls: ${weightZoneName(s.weight).toLowerCase()} weight`;
    }
    s.helpText = s.phase === 'sliding'
      ? 'Sweep to extend & straighten'
      : 'Mouse aim · wheel weight\nQ/E curl · Space deliver';
  }
  adjustWeight(delta) {
    const s = this.state;
    s.weight = Math.max(WEIGHT_MIN, Math.min(WEIGHT_MAX, s.weight + delta));
    this.updateLabels();
    this.refreshPreview();
  }
  refreshPreview() {
    const s = this.state;
    if (s.phase !== 'aim') return;
    s.previewPath = simulateShot(s.stones, s.turnTeam, s.aim, s.weight, s.spin, true).path;
  }
  deliver(aiShot = null) {
    const s = this.state;
    if (s.phase !== 'aim') return;
    this.audio.ensure();
    s.beforeShot = s.stones.map((o) => ({ ...o }));
    const shot = aiShot ?? { aim: s.aim, weight: s.weight, spin: s.spin, call: `${weightZoneName(s.weight)} weight` };
    const stone = deliverStone(s.turnTeam, shot.aim, shot.weight, shot.spin);
    s.stones.push(stone);
    s.delivered = stone;
    s.stonesLeft[s.turnTeam]--;
    s.deliveryNumber++;
    s.phase = 'sliding';
    s.banner = null;
    s.shotCall = `${TEAMS[s.turnTeam].name}: ${shot.call}`;
    s.sweeping.reset();
    this.updateLabels();
  }
  finishShot() {
    const s = this.state;
    const fgz = enforceFreeGuardZone(s.beforeShot, s.stones, s.delivered, s.deliveryNumber);
    applySheetBoundaries(s.stones, s.delivered);
    s.sweeping.heat = 0;
    this.audio.setRumble(0, false);
    const result = scoreEnd(s.stones);
    s.countingIds = result.countingIds;
    if (s.delivered && inHouse(s.delivered) && result.countingIds.includes(s.delivered.id)) this.audio.chime();
    if (s.labIndex >= 0) {
      const setup = LAB_SETUPS[s.labIndex];
      s.banner = { title: setup.grade(s.delivered, s.stones), sub: 'SHOT LAB button for the next setup · NEW MATCH to play' };
      s.phase = 'endScore';
      this.updateLabels();
      return;
    }
    if (fgz) {
      s.banner = { title: 'FREE GUARD ZONE', sub: 'Guard restored — delivered stone removed' };
    }
    if (s.stonesLeft[0] + s.stonesLeft[1] === 0) {
      const endResult = scoreEnd(s.stones);
      s.endScores.push(endResult);
      if (endResult.team !== -1) s.score[endResult.team] += endResult.points;
      const hammerBefore = s.hammerTeam;
      s.hammerTeam = nextHammer(s.hammerTeam, endResult);
      s.phase = 'endScore';
      s.banner = endResult.team === -1
        ? { title: `END ${s.end} BLANKED`, sub: `${TEAMS[hammerBefore].name} keeps the hammer · click for next end` }
        : { title: `${TEAMS[endResult.team].name} SCORES ${endResult.points}`, sub: `Hammer passes to ${TEAMS[s.hammerTeam].name} · click for next end` };
      this.updateLabels();
      return;
    }
    s.turnTeam = 1 - s.turnTeam;
    this.beginTurn();
    if (fgz) s.banner = { title: 'FREE GUARD ZONE', sub: 'Guard restored — delivered stone removed' };
  }
  advance() {
    const s = this.state;
    if (s.labIndex >= 0) { this.startLab(s.labIndex); return; }
    if (s.phase === 'matchOver') { this.newMatch(); return; }
    if (s.end >= s.totalEnds && s.score[0] !== s.score[1]) {
      s.phase = 'matchOver';
      const winner = s.score[0] > s.score[1] ? 0 : 1;
      s.banner = {
        title: `${TEAMS[winner].name} WINS ${s.score[winner]}–${s.score[1 - winner]}`,
        sub: `Ends: ${s.endScores.map((e) => e.team === -1 ? 'blank' : `${TEAMS[e.team].short} ${e.points}`).join(' · ')} — click for a rematch`,
      };
      this.updateLabels();
      return;
    }
    s.end++;
    if (s.end > s.totalEnds) s.banner = null; // extra end, hammer already set
    this.startEnd();
  }

  frame(now) {
    const s = this.state;
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    if (s.phase === 'aim' && !this.isHumanTurn() && !s.frozen) {
      s.aiTimer -= dt;
      if (s.aiTimer <= 0) {
        const shot = chooseAiShot(s.stones, s.turnTeam, s.stonesLeft[s.turnTeam], s.hammerTeam, s.aiLevel);
        s.shotCall = `AI skip calls: ${shot.call}`;
        this.deliver(shot);
      }
    }
    if (s.phase === 'sliding' && !s.frozen) {
      const steps = 3;
      for (let i = 0; i < steps; i++) {
        const events = stepStones(s.stones, dt / steps, s.sweeping.heat, s.delivered?.id ?? -1);
        for (const e of events) this.audio.clack(e.impact);
      }
      s.sweeping.update(dt, s.delivered);
      s.sweepHeat = s.sweeping.heat;
      const fastest = Math.max(0, ...s.stones.filter((o) => !o.out).map(stoneSpeed));
      this.audio.setRumble(fastest, s.sweeping.heat > 0.25);
      if (!s.stones.some((o) => !o.out && o.moving)) this.finishShot();
    } else {
      s.sweeping.update(dt, null);
      s.sweepHeat = s.sweeping.heat;
    }
    renderFrame(this.ctx, s);
    const status = document.getElementById('status');
    if (status) status.textContent = `${s.turnLabel}. Score Crimson ${s.score[0]}, Amber ${s.score[1]}, end ${s.end}.`;
    requestAnimationFrame((t) => this.frame(t));
  }

  /** Deterministic mid-game states for the dossier screenshots — real
   *  renders of this same code, frozen at the moment that shows the game. */
  screenshotState(name) {
    const s = this.state;
    s.frozen = true;
    const place = (team, x, y, angle = 0.6) => {
      const stone = createStone(team, x, y);
      stone.angle = angle;
      s.stones.push(stone);
      return stone;
    };
    if (name === 'cover' || name === 'sweep') {
      s.end = 3; s.score = [4, 3]; s.hammerTeam = 0; s.turnTeam = 0;
      s.stonesLeft = [2, 3];
      place(1, 10.42, 0.08);            // amber centre guard
      place(0, 11.15, -1.02);           // crimson corner guard
      place(1, 12.18, 0.42);            // amber counting
      place(0, 12.72, -0.34);           // crimson shot stone
      place(0, 13.25, 0.62);
      place(1, 13.05, -0.95);
      place(0, 11.95, 1.28);
      place(1, 12.05, -1.45);
      place(1, 13.55, 0.05);
      place(0, 11.55, 0.55);
      const moving = place(0, name === 'cover' ? 8.7 : 7.4, name === 'cover' ? -0.55 : 0.5, 1.2);
      moving.vx = 3.1; moving.vy = name === 'cover' ? 0.34 : -0.2; moving.moving = true; moving.spin = 1;
      s.delivered = moving;
      s.phase = 'sliding';
      const trail = [];
      for (let i = 0; i <= 26; i++) {
        const t = i / 26;
        trail.push({
          x: 4.6 + (moving.x - 4.6) * t,
          y: (name === 'cover' ? -1.15 : 1.05) + (moving.y - (name === 'cover' ? -1.15 : 1.05)) * t + Math.sin(t * 5) * 0.08,
        });
      }
      s.sweeping.seedTrail(trail);
      s.sweepHeat = 0.92;
      s.shotCall = 'CRIMSON: Hit and roll — sweepers on it!';
      s.banner = null;
    } else if (name === 'aim') {
      s.end = 2; s.score = [2, 2]; s.hammerTeam = 1; s.turnTeam = 0;
      s.stonesLeft = [5, 5];
      place(1, 10.45, -0.15);
      place(0, 11.3, 1.0);
      place(1, 12.35, 0.3);
      place(0, 12.95, -0.55);
      place(1, 13.3, 0.75);
      s.phase = 'aim';
      s.aim = 0.055; s.weight = 4.42; s.spin = -1;
      s.shotCall = 'Skip calls: draw around the guard';
      this.refreshPreview();
    } else { // score: end complete, counting stones ringed
      s.end = 4; s.score = [5, 4]; s.hammerTeam = 1; s.turnTeam = 1;
      s.stonesLeft = [0, 0];
      const spots = [
        [0, 12.48, 0.18], [0, 12.85, -0.42], [1, 12.15, 0.85], [0, 13.2, 0.55],
        [1, 13.45, -0.3], [0, 11.75, -0.95], [1, 11.55, 1.25], [1, 10.5, 0.1],
        [0, 11.1, -1.35], [1, 13.7, 0.95], [0, 14.0, -0.85], [1, 12.6, 1.5],
        [0, 10.85, 0.75], [1, 11.9, -1.6], [0, 13.05, 1.15], [1, 14.15, 0.25],
      ];
      for (const [team, x, y] of spots) place(team, x, y, x);
      s.phase = 'endScore';
      s.banner = { title: 'CRIMSON SCORES 2', sub: 'Hammer passes to AMBER · click for next end' };
      s.shotCall = 'End 4 complete';
    }
    const result = scoreEnd(s.stones);
    s.countingIds = result.countingIds;
    this.updateLabels();
    if (name === 'cover' || name === 'sweep') {
      s.turnLabel = 'CRIMSON STONE SLIDING';
      s.shotCall = 'CRIMSON: Hit and roll — sweepers on it!';
    }
    if (name === 'aim') s.shotCall = 'Skip calls: draw around the guard';
    if (name === 'score') { s.turnLabel = 'END COMPLETE'; s.shotCall = 'Counting stones ringed in gold'; }
    renderFrame(this.ctx, s);
  }
}

const canvas = document.getElementById('game');
function fitCanvas() {
  canvas.width = 1280;
  canvas.height = 720;
}
fitCanvas();
window.addEventListener('resize', fitCanvas);
new CurlingGame(canvas);
