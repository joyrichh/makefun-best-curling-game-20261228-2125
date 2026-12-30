// Rendering: the night sheet from above — aurora ice, house rings, granite
// stones, sweepers with their frost trail, and the scoreboard HUD.
import {
  VIEW, ICE, HOUSE, HACK_X, HOG_X, BACK_X, CENTER_Y, STONE_R, TEAMS,
  WEIGHT_ZONES, MIN_WEIGHT, MAX_WEIGHT, weightZoneName,
} from "./rink-config.js";
import { distToButton } from "./house-scoring-hammer-rules.js";

// Seeded pebble so the ice texture is identical every frame.
function mulberry(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pebbles = [];
{
  const rng = mulberry(20261229);
  for (let i = 0; i < 900; i++) {
    pebbles.push({ x: ICE.x + rng() * ICE.w, y: ICE.y + rng() * ICE.h, r: 0.8 + rng() * 1.9, a: 0.05 + rng() * 0.13 });
  }
}

export function drawScene(ctx, state, timeMs) {
  drawBoards(ctx);
  drawIce(ctx, timeMs);
  drawLinesAndHouse(ctx);
  drawBrushTrail(ctx, state.sweep);
  if (state.phase === "aim" && state.previewPath) drawAimPreview(ctx, state);
  for (const s of state.stones) if (!s.out) drawStone(ctx, s, state);
  if (state.movingStone && state.sweep.active) drawSweepers(ctx, state.movingStone, timeMs);
  drawSpray(ctx, state.sweep);
  drawHud(ctx, state);
  drawBottomBar(ctx, state);
}

function drawBoards(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, "#071826");
  grad.addColorStop(0.55, "#0a2436");
  grad.addColorStop(1, "#05121e");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Aurora ribbons over the boards.
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = 0; x <= VIEW.width; x += 32) {
      const y = 30 + band * 16 + Math.sin(x / 210 + band * 1.7) * 13;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = ["rgba(64,255,190,0.20)", "rgba(84,190,255,0.16)", "rgba(190,120,255,0.12)"][band];
    ctx.lineWidth = 9 - band * 2;
    ctx.stroke();
  }
}

function drawIce(ctx, timeMs) {
  const grad = ctx.createLinearGradient(ICE.x, ICE.y, ICE.x + ICE.w, ICE.y + ICE.h);
  grad.addColorStop(0, "#cfe9f2");
  grad.addColorStop(0.45, "#e8f6fb");
  grad.addColorStop(1, "#b9dcea");
  ctx.fillStyle = grad;
  roundRect(ctx, ICE.x, ICE.y, ICE.w, ICE.h, 18);
  ctx.fill();
  // Aurora reflection sheen drifting on the ice.
  ctx.save();
  roundRect(ctx, ICE.x, ICE.y, ICE.w, ICE.h, 18);
  ctx.clip();
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = ICE.x; x <= ICE.x + ICE.w; x += 40) {
      const y = ICE.y + 90 + band * 150 + Math.sin(x / 260 + band * 2.1 + timeMs / 5200) * 34;
      if (x === ICE.x) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = ["rgba(46,230,180,0.13)", "rgba(80,180,255,0.11)", "rgba(180,110,255,0.08)"][band];
    ctx.lineWidth = 46;
    ctx.stroke();
  }
  ctx.fillStyle = "#ffffff";
  for (const p of pebbles) {
    ctx.globalAlpha = p.a;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  ctx.strokeStyle = "#12394f";
  ctx.lineWidth = 5;
  roundRect(ctx, ICE.x, ICE.y, ICE.w, ICE.h, 18);
  ctx.stroke();
}

function drawLinesAndHouse(ctx) {
  // House rings: 12-foot, 8-foot, 4-foot, button.
  const rings = [
    [HOUSE.r, "#2b6cb0"], [HOUSE.r * 0.66, "#f4fbff"],
    [HOUSE.r * 0.34, "#d6455a"], [16, "#f4fbff"],
  ];
  for (const [r, color] of rings) {
    ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, r, 0, Math.PI * 2);
    ctx.fillStyle = color; ctx.fill();
    ctx.strokeStyle = "rgba(10,40,60,0.35)"; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, 5, 0, Math.PI * 2);
  ctx.fillStyle = "#12394f"; ctx.fill();
  // Centre line, tee line, hog line, back line.
  ctx.strokeStyle = "rgba(18,57,79,0.4)"; ctx.lineWidth = 2;
  line(ctx, ICE.x + 8, CENTER_Y, ICE.x + ICE.w - 8, CENTER_Y);
  line(ctx, HOUSE.x, ICE.y + 8, HOUSE.x, ICE.y + ICE.h - 8);
  ctx.strokeStyle = "#d6455a"; ctx.lineWidth = 6;
  line(ctx, HOG_X, ICE.y + 6, HOG_X, ICE.y + ICE.h - 6);
  ctx.strokeStyle = "rgba(18,57,79,0.75)"; ctx.lineWidth = 4;
  line(ctx, BACK_X, ICE.y + 6, BACK_X, ICE.y + ICE.h - 6);
  // Hack.
  ctx.fillStyle = "#12394f";
  roundRect(ctx, HACK_X - 26, CENTER_Y - 30, 14, 60, 5); ctx.fill();
  roundRect(ctx, HACK_X - 8, CENTER_Y - 30, 10, 60, 5); ctx.fill();
  ctx.fillStyle = "rgba(18,57,79,0.85)";
  ctx.font = "bold 15px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("HOG LINE", HOG_X, ICE.y + 26);
  ctx.fillText("HOUSE", HOUSE.x, ICE.y + 26);
  ctx.fillText("HACK", HACK_X - 4, CENTER_Y + 56);
}

function drawBrushTrail(ctx, sweep) {
  for (const mark of sweep.trail) {
    ctx.save();
    ctx.translate(mark.x, mark.y);
    ctx.rotate(mark.angle);
    ctx.globalAlpha = 0.34 * mark.life;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, mark.width / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.5 * mark.life;
    ctx.strokeStyle = "#dff4ff";
    ctx.lineWidth = 2;
    for (const off of [-mark.width / 3, 0, mark.width / 3]) {
      ctx.beginPath(); ctx.moveTo(-18, off); ctx.lineTo(18, off); ctx.stroke();
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawAimPreview(ctx, state) {
  const path = state.previewPath;
  ctx.save();
  ctx.strokeStyle = "rgba(10,60,90,0.75)";
  ctx.lineWidth = 3;
  ctx.setLineDash([2, 11]);
  ctx.lineCap = "round";
  ctx.beginPath();
  path.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();
  ctx.setLineDash([]);
  const end = path[path.length - 1];
  ctx.beginPath(); ctx.arc(end.x, end.y, STONE_R, 0, Math.PI * 2);
  ctx.strokeStyle = TEAMS[state.currentTeam].color;
  ctx.lineWidth = 3; ctx.stroke();
  ctx.restore();
}

export function drawStone(ctx, s, state) {
  const team = TEAMS[s.team];
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.beginPath(); ctx.ellipse(3, 5, STONE_R, STONE_R * 0.92, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(8,35,52,0.35)"; ctx.fill();
  const body = ctx.createRadialGradient(-6, -7, 3, 0, 0, STONE_R + 2);
  body.addColorStop(0, "#f2f5f7");
  body.addColorStop(0.55, "#aebbc2");
  body.addColorStop(1, "#5d6d75");
  ctx.beginPath(); ctx.arc(0, 0, STONE_R, 0, Math.PI * 2);
  ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = "#33434c"; ctx.lineWidth = 2; ctx.stroke();
  // Granite speckle.
  ctx.fillStyle = "rgba(40,55,65,0.5)";
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4 + s.id;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * STONE_R * 0.62, Math.sin(a) * STONE_R * 0.62, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Team ring and rotating handle show the turn.
  ctx.beginPath(); ctx.arc(0, 0, STONE_R * 0.68, 0, Math.PI * 2);
  ctx.fillStyle = team.color; ctx.fill();
  ctx.strokeStyle = team.dark; ctx.lineWidth = 2; ctx.stroke();
  ctx.rotate(s.angle);
  ctx.fillStyle = team.dark;
  roundRect(ctx, -11, -3.5, 22, 7, 3.5); ctx.fill();
  ctx.fillStyle = team.light;
  ctx.beginPath(); ctx.arc(8, 0, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (state && state.countingIds && state.countingIds.includes(s.id)) {
    ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R + 6, 0, Math.PI * 2);
    ctx.strokeStyle = "#ffe45e"; ctx.lineWidth = 3; ctx.stroke();
  }
  if (state && state.movingStone && state.movingStone.id === s.id) {
    ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R + 9, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 2.5; ctx.stroke();
  }
}

function drawSweepers(ctx, stone, timeMs) {
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const ux = stone.vx / speed, uy = stone.vy / speed;
  const wiggle = Math.sin(timeMs / 46) * 9;
  for (const side of [-1, 1]) {
    const bx = stone.x + ux * 46 - uy * side * 30;
    const by = stone.y + uy * 46 + ux * side * 30;
    // Brush head scrubbing across the ice in front of the stone.
    const hx = stone.x + ux * 34 - uy * (side * 12 + wiggle);
    const hy = stone.y + uy * 34 + ux * (side * 12 + wiggle);
    ctx.strokeStyle = "#7a4a21"; ctx.lineWidth = 4; ctx.lineCap = "round";
    line(ctx, bx, by, hx, hy);
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(Math.atan2(uy, ux));
    ctx.fillStyle = TEAMS[stone.team].color;
    roundRect(ctx, -5, -17, 10, 34, 4); ctx.fill();
    ctx.restore();
    // Sweeper body from above.
    ctx.beginPath(); ctx.arc(bx, by, 15, 0, Math.PI * 2);
    ctx.fillStyle = TEAMS[stone.team].dark; ctx.fill();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.beginPath(); ctx.arc(bx, by, 8, 0, Math.PI * 2);
    ctx.fillStyle = "#f2c9a0"; ctx.fill();
    ctx.beginPath(); ctx.arc(bx - ux * 3, by - uy * 3, 8.5, Math.PI * 0.9, Math.PI * 2.05);
    ctx.fillStyle = TEAMS[stone.team].color; ctx.fill();
  }
}

function drawSpray(ctx, sweep) {
  ctx.fillStyle = "#ffffff";
  for (const p of sweep.spray) {
    ctx.globalAlpha = Math.min(0.9, p.life);
    ctx.beginPath(); ctx.arc(p.x, p.y, 2.1, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, state) {
  ctx.fillStyle = "rgba(4,22,34,0.92)";
  roundRect(ctx, 40, 10, 1200, 62, 14); ctx.fill();
  ctx.strokeStyle = "rgba(120,220,255,0.35)"; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = "left";
  ctx.fillStyle = "#bfeaff";
  ctx.font = "900 25px system-ui, sans-serif";
  ctx.fillText("AURORA GRANITE", 62, 39);
  ctx.font = "600 14px system-ui, sans-serif";
  ctx.fillStyle = "#8fc6dd";
  ctx.fillText("night sheet curling", 63, 60);
  // End, hammer, score — always on screen.
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 29px system-ui, sans-serif";
  ctx.fillText(`END ${state.end}/${state.totalEnds}`, 392, 44);
  ctx.font = "700 13px system-ui, sans-serif";
  ctx.fillStyle = "#ffe45e";
  ctx.fillText(state.phase === "match-over" ? "FINAL" : `stone ${Math.min(16, state.delivery)}/16`, 392, 64);
  drawTeamScore(ctx, state, 0, 648);
  drawTeamScore(ctx, state, 1, 972);
}

function drawTeamScore(ctx, state, teamId, cx) {
  const team = TEAMS[teamId];
  const hasHammer = state.hammerTeam === teamId;
  const throwing = state.currentTeam === teamId && state.phase !== "match-over";
  ctx.save();
  if (throwing) {
    ctx.fillStyle = "rgba(255,255,255,0.10)";
    roundRect(ctx, cx - 128, 16, 256, 50, 12); ctx.fill();
  }
  ctx.beginPath(); ctx.arc(cx - 96, 41, 15, 0, Math.PI * 2);
  ctx.fillStyle = team.color; ctx.fill();
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 24px system-ui, sans-serif";
  ctx.fillText(`${team.name}  ${state.scores[teamId]}`, cx - 72, 50);
  if (hasHammer) {
    ctx.font = "900 16px system-ui, sans-serif";
    ctx.fillStyle = "#ffe45e";
    ctx.fillText("🔨 HAMMER", cx + 80, 50);
  }
  // Stones remaining pips.
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.arc(cx - 68 + i * 17, 63, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = i < state.stonesLeft[teamId] ? team.color : "rgba(255,255,255,0.16)";
    ctx.fill();
  }
  ctx.restore();
}

function drawBottomBar(ctx, state) {
  ctx.fillStyle = "rgba(4,22,34,0.92)";
  roundRect(ctx, 40, 640, 1200, 68, 14); ctx.fill();
  ctx.strokeStyle = "rgba(120,220,255,0.35)"; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 19px system-ui, sans-serif";
  const call = state.shotCall || "";
  ctx.fillText(call, 62, 670);
  ctx.font = "600 14px system-ui, sans-serif";
  ctx.fillStyle = "#8fc6dd";
  let hintLine = state.message ? `${state.message} · ${state.hint || ""}` : (state.hint || "");
  while (hintLine.length > 4 && ctx.measureText(hintLine).width > 612) hintLine = hintLine.slice(0, -2);
  ctx.fillText(hintLine, 62, 694);
  // Weight meter with named zones.
  const mx = 700, mw = 430, my = 656;
  for (const zone of WEIGHT_ZONES) {
    const x0 = mx + ((zone.min - MIN_WEIGHT) / (MAX_WEIGHT - MIN_WEIGHT)) * mw;
    const x1 = mx + ((zone.max - MIN_WEIGHT) / (MAX_WEIGHT - MIN_WEIGHT)) * mw;
    ctx.fillStyle = zone.color;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(x0, my, x1 - x0 - 2, 17);
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#06222f";
    ctx.font = "900 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(zone.name, (x0 + x1) / 2, my + 13);
  }
  const wx = mx + ((state.weight - MIN_WEIGHT) / (MAX_WEIGHT - MIN_WEIGHT)) * mw;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(wx, my - 7); ctx.lineTo(wx - 8, my - 18); ctx.lineTo(wx + 8, my - 18);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(wx - 2, my - 4, 4, 25);
  ctx.textAlign = "right";
  ctx.font = "800 16px system-ui, sans-serif";
  ctx.fillStyle = "#ffffff";
  const turn = state.spin > 0 ? "IN-TURN ↷" : "OUT-TURN ↶";
  ctx.fillText(`${weightZoneName(state.weight)} ${Math.round(state.weight)} · ${turn}`, mx + mw, my + 42);
  // Sweep stamina / heat.
  ctx.textAlign = "left";
  ctx.font = "700 13px system-ui, sans-serif";
  ctx.fillStyle = "#8fc6dd";
  ctx.fillText(state.sweep.active ? "SWEEPING!" : "SWEEP", mx, my + 42);
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.fillRect(mx + 92, my + 32, 110, 9);
  ctx.fillStyle = state.sweep.active ? "#5ee08a" : "#57c7ff";
  ctx.fillRect(mx + 92, my + 32, 110 * state.sweep.stamina, 9);
  if (state.phase === "match-over") {
    ctx.textAlign = "center";
    ctx.font = "900 30px system-ui, sans-serif";
    ctx.fillStyle = "#ffe45e";
    ctx.fillText(state.message, 640, 676);
  }
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
export { distToButton };
