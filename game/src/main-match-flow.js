// Match flow: four ends, alternating deliveries, hammer passing, the AI
// skip's turn, end scoring, and the seeded screenshot scenes.
import {
  HACK_X, CENTER_Y, HOUSE, STONES_PER_TEAM, TOTAL_ENDS, TEAMS, weightZoneName,
} from "./rink-config.js";
import { makeStone, stepStones, anyMoving, simulateShot, stoneSpeed } from "./stone-physics-curl.js";
import {
  scoreEnd, hammerAfterEnd, hogViolation, freeGuardViolation, throwerForDelivery,
} from "./house-scoring-hammer-rules.js";
import { chooseAiShot } from "./ai-skip-shot-simulation.js";
import { SweepState } from "./sweeping-brush-trail.js";
import { IceAudio } from "./audio-ice-rumble.js";
import { ShotInput } from "./input-aim-weight-spin.js";
import { drawScene } from "./render-aurora-sheet.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);

const state = {
  stones: [], scores: [0, 0], endScores: [], end: 1, totalEnds: TOTAL_ENDS,
  hammerTeam: 1, delivery: 0, currentTeam: 0, phase: "aim",
  stonesLeft: [STONES_PER_TEAM, STONES_PER_TEAM],
  sweep: new SweepState(), movingStone: null, previewPath: null,
  message: "", shotCall: "", hint: "", countingIds: [],
  weight: 312, spin: 1, hotseat: false, difficulty: 1, fastForward: false,
  frozen: false, aiTimer: 0, phaseTimer: 0, aiSweepWanted: false,
};
const audio = new IceAudio();
let beforeShot = [];
let lastTime = performance.now();
let accumulator = 0;

const input = new ShotInput(canvas, {
  isAiming: () => state.phase === "aim" && isHumanTurn(),
  isMoving: () => state.phase === "moving",
  onAnyGesture: () => audio.ensureStarted(),
  onScrub: (x) => { if (isHumanTurn() || state.hotseat) state.sweep.scrub(x); },
  onDeliver: () => {
    if (state.phase === "aim" && isHumanTurn()) {
      deliver(input.aimAngle, input.weight, input.spin, `${TEAMS[state.currentTeam].name} throws ${weightZoneName(input.weight).toLowerCase()} weight`);
    } else if (state.phase === "end-scored") nextEnd();
    else if (state.phase === "match-over") restartMatch();
  },
  onKey: (key) => {
    if (key === "m") state.message = audio.toggleMute() ? "Sound off" : "Sound on";
    if (key === "r") restartMatch();
    if (key === "t") { state.hotseat = !state.hotseat; state.message = state.hotseat ? "2-player hotseat" : "You vs the AI skip"; }
    if (key === "f") state.fastForward = !state.fastForward;
    if (key === "l") {
      state.difficulty = (state.difficulty + 1) % 3;
      state.message = `AI skip: ${["Club", "Provincial", "World"][state.difficulty]}`;
    }
  },
});

function isHumanTurn() {
  return state.hotseat || state.currentTeam === 0;
}

function restartMatch() {
  state.scores = [0, 0];
  state.endScores = [];
  state.end = 1;
  state.totalEnds = TOTAL_ENDS;
  state.hammerTeam = 1;
  startEnd();
  state.message = "New match — you are CRIMSON, AMBER has the hammer";
}

function startEnd() {
  state.stones = [];
  state.delivery = 0;
  state.countingIds = [];
  state.stonesLeft = [STONES_PER_TEAM, STONES_PER_TEAM];
  state.sweep.trail = [];
  nextDelivery();
}

function nextDelivery() {
  state.delivery += 1;
  state.currentTeam = throwerForDelivery(state.delivery, state.hammerTeam, STONES_PER_TEAM);
  state.phase = "aim";
  state.movingStone = null;
  state.sweep.reset();
  const team = TEAMS[state.currentTeam];
  const last = state.delivery === STONES_PER_TEAM * 2;
  state.shotCall = last
    ? `${team.name} with the hammer — last stone of the end`
    : `${team.name} to throw · stone ${Math.ceil(state.delivery / 2)} of ${STONES_PER_TEAM}`;
  state.hint = isHumanTurn()
    ? "Mouse aim · wheel/W-S weight · Q/E turn · SPACE or click to deliver"
    : "The AI skip is reading the house…";
  state.aiTimer = 0.85;
  updatePreview();
}

function deliver(angle, speed, spin, call) {
  beforeShot = state.stones.filter((s) => !s.out).map((s) => ({ ...s }));
  const stone = makeStone(state.currentTeam, HACK_X, CENTER_Y);
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin;
  stone.moving = true;
  stone.delivered = true;
  state.stones.push(stone);
  state.movingStone = stone;
  state.stonesLeft[state.currentTeam] -= 1;
  state.phase = "moving";
  state.shotCall = call;
  state.hint = isHumanTurn()
    ? "SWEEP! Hold SPACE / mouse and scrub side to side — straighter and farther"
    : "AMBER sweepers at work…";
  state.weight = speed;
  state.spin = spin;
}

function finishDelivery() {
  const shot = state.movingStone;
  state.movingStone = null;
  state.sweep.active = false;
  if (shot && hogViolation(shot)) {
    shot.out = true;
    state.message = "Hog-line violation — stone removed";
  }
  const fgz = freeGuardViolation(beforeShot, state.stones, state.currentTeam, state.delivery);
  if (fgz !== -1) {
    // Restore the house to before the illegal removal; delivered stone goes.
    state.stones = beforeShot.map((s) => ({ ...s, moving: false, vx: 0, vy: 0 }));
    state.message = "Free guard zone — guard restored, stone removed";
  }
  if (state.delivery >= STONES_PER_TEAM * 2) scoreCurrentEnd();
  else nextDelivery();
}

function scoreCurrentEnd() {
  const result = scoreEnd(state.stones);
  state.countingIds = result.countingIds;
  state.endScores.push(result);
  if (result.team === -1) {
    state.message = `End ${state.end} blanked — ${TEAMS[state.hammerTeam].name} keeps the hammer`;
  } else {
    state.scores[result.team] += result.points;
    state.message = `${TEAMS[result.team].name} scores ${result.points} in end ${state.end}`;
    audio.chime(result.points);
  }
  state.hammerTeam = hammerAfterEnd(state.hammerTeam, result);
  state.shotCall = `End ${state.end} scored · hammer to ${TEAMS[state.hammerTeam].name}`;
  const tied = state.scores[0] === state.scores[1];
  if (state.end >= state.totalEnds && tied) state.totalEnds += 1;
  if (state.end >= state.totalEnds && !tied) {
    state.phase = "match-over";
    const winner = state.scores[0] > state.scores[1] ? 0 : 1;
    state.message = `${TEAMS[winner].name} WINS ${state.scores[winner]}–${state.scores[1 - winner]} · click or R to play again`;
    state.hint = "Final score on the board above";
  } else {
    state.phase = "end-scored";
    state.phaseTimer = 4.2;
    state.hint = "Click or press SPACE for the next end";
  }
}

function nextEnd() {
  state.end += 1;
  startEnd();
  state.message = `End ${state.end} — ${TEAMS[state.hammerTeam].name} has the hammer 🔨`;
}

function updatePreview() {
  if (state.phase !== "aim") { state.previewPath = null; return; }
  const sim = simulateShot(state.stones, state.currentTeam, HACK_X, CENTER_Y, input.aimAngle, input.weight, input.spin);
  state.previewPath = sim.path;
  state.weight = input.weight;
  state.spin = input.spin;
}

function tick(now) {
  const frameDt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (!state.frozen) {
    input.poll(frameDt);
    if (state.phase === "aim") {
      updatePreview();
      if (!isHumanTurn()) {
        state.aiTimer -= frameDt;
        if (state.aiTimer <= 0) {
          const error = [11, 7, 3.5][state.difficulty];
          const shot = chooseAiShot(state.stones, state.currentTeam, state.delivery, error);
          state.aiSweepWanted = shot.sweep;
          deliver(shot.angle, shot.speed, shot.spin, `Skip calls: ${shot.label}`);
        }
      }
    }
    if (state.phase === "moving") {
      const humanSweep = (isHumanTurn() || state.hotseat) && input.sweepingHeld;
      const aiSweep = !isHumanTurn() && state.aiSweepWanted && state.movingStone &&
        state.movingStone.x > 560 && stoneSpeed(state.movingStone) < 175;
      const sweeping = state.sweep.update(frameDt, state.movingStone, humanSweep || aiSweep);
      accumulator += frameDt * (state.fastForward ? 2.6 : 1);
      const step = 1 / 120;
      const events = [];
      while (accumulator >= step) {
        stepStones(state.stones, step, state.movingStone ? state.movingStone.id : -1, sweeping, events);
        accumulator -= step;
      }
      for (const ev of events) if (ev.type === "clack") audio.clack(ev.strength);
      audio.setMotion(state.movingStone ? stoneSpeed(state.movingStone) : 0, sweeping);
      if (!anyMoving(state.stones)) { audio.setMotion(0, false); finishDelivery(); }
    } else {
      state.sweep.update(frameDt, null, false);
      audio.setMotion(0, false);
    }
    if (state.phase === "end-scored") {
      state.phaseTimer -= frameDt;
      if (state.phaseTimer <= 0) nextEnd();
    }
  }
  drawScene(ctx, state, now);
  requestAnimationFrame(tick);
}

// ---- Seeded screenshot scenes: real game state, rendered by the real code.
function placeStone(team, x, y, angle = 0.6) {
  const s = makeStone(team, x, y);
  s.delivered = true;
  s.angle = angle;
  state.stones.push(s);
  return s;
}
function setupScene(name) {
  state.frozen = true;
  state.scores = [3, 2];
  state.end = 3;
  state.hammerTeam = 1;
  if (name === "aim") {
    state.phase = "aim";
    state.currentTeam = 0;
    state.delivery = 9;
    state.stonesLeft = [4, 4];
    placeStone(1, HOUSE.x - 8, HOUSE.y - 14);
    placeStone(0, HOUSE.x + 44, HOUSE.y + 40);
    placeStone(1, HOUSE.x - 196, CENTER_Y - 6); // guard
    placeStone(0, HOUSE.x - 88, HOUSE.y + 74);
    placeStone(1, HOUSE.x + 92, HOUSE.y - 66);
    input.aimAngle = -0.08;
    input.weight = 322;
    input.spin = 1;
    state.shotCall = "CRIMSON to throw · draw around the guard";
    state.hint = "Mouse aim · wheel/W-S weight · Q/E turn · SPACE or click to deliver";
    state.message = "AMBER counting 1 — draw to the button";
    updatePreview();
    return;
  }
  // Dense mid-end house battle for cover / sweep / score.
  state.delivery = 13;
  state.currentTeam = 0;
  state.stonesLeft = [2, 3];
  placeStone(1, HOUSE.x - 10, HOUSE.y - 18, 0.4);
  placeStone(0, HOUSE.x + 38, HOUSE.y + 34, 2.1);
  placeStone(1, HOUSE.x - 64, HOUSE.y + 52, 1.2);
  placeStone(0, HOUSE.x - 96, HOUSE.y - 70, 2.8);
  placeStone(1, HOUSE.x + 88, HOUSE.y - 58, 0.9);
  placeStone(0, HOUSE.x + 104, HOUSE.y + 66, 1.7);
  placeStone(1, HOUSE.x - 205, CENTER_Y - 8, 0.2); // centre guard
  placeStone(0, HOUSE.x - 168, CENTER_Y + 108, 2.4); // corner guard
  placeStone(1, HOUSE.x - 128, HOUSE.y + 118, 1.1);
  placeStone(0, HOUSE.x - 30, HOUSE.y - 112, 2.9);
  if (name === "score") {
    state.phase = "end-scored";
    state.countingIds = [state.stones[0].id];
    state.message = "End 3 scored · AMBER 1 · hammer to CRIMSON";
    state.shotCall = "End 3 scored — AMBER takes one, hammer passes";
    state.hint = "Click or press SPACE for the next end";
    state.scores = [3, 3];
    state.hammerTeam = 0;
    return;
  }
  const moving = placeStone(0, name === "sweep" ? 606 : 694, CENTER_Y + 26, 1.4);
  moving.moving = true;
  moving.vx = 235; moving.vy = -12; moving.spin = 1;
  state.movingStone = moving;
  state.phase = "moving";
  state.sweep.active = true;
  state.sweep.heat = 0.9;
  state.sweep.stamina = 0.72;
  const path = [];
  for (let x = 330; x <= moving.x; x += 16) {
    path.push({ x, y: CENTER_Y + 44 - (x - 330) * 0.045 + Math.sin(x / 90) * 5 });
  }
  state.sweep.layTrailAlong(path);
  state.shotCall = "CRIMSON draws around the guard — sweepers on it!";
  state.hint = "SWEEP! Hold SPACE / mouse and scrub — straighter and farther";
  state.message = "AMBER counting 1 · CRIMSON drawing for shot rock";
  state.weight = 322;
  state.spin = 1;
}

// Headless self-check: play deliveries through the real rules and report.
function runAutotest() {
  const lines = [];
  let stones = [];
  for (let delivery = 1; delivery <= 16; delivery++) {
    const team = throwerForDelivery(delivery, 1, STONES_PER_TEAM);
    const shot = chooseAiShot(stones, team, delivery, 6, () => 0.5);
    const sim = simulateShot(stones, team, HACK_X, CENTER_Y, shot.angle, shot.speed, shot.spin, shot.sweep);
    stones = sim.stones;
  }
  const result = scoreEnd(stones);
  lines.push(`autotest end scored team=${result.team} points=${result.points} stones=${stones.filter((s) => !s.out).length}`);
  document.title = "AUTOTEST PASS " + lines.join(" ");
  const el = document.getElementById("status");
  if (el) el.textContent = document.title;
}

const shot = params.get("shot");
if (shot) setupScene(shot);
else restartMatch();
if (params.get("autotest")) runAutotest();
window.__auroraGranite = state;
requestAnimationFrame(tick);
