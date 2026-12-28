// Rendering: a night sheet under aurora light, seen from directly above.
// Pebbled ice with reflected ribbons, painted house, granite stones with
// coloured handles, two sweepers working the brush trail, and a scoreboard
// HUD that always shows the end, the hammer and the score.
import {
  BACK_LINE_X, HACK, HOG_LINE_X, HOUSE, SHEET, STONE_RADIUS, TEAMS,
  VIEW, WEIGHT_MAX, WEIGHT_MIN, WEIGHT_ZONES, distToButton, worldToPx,
} from './rink-config.js';

const sheetPx = () => {
  const tl = worldToPx(-0.55, -SHEET.halfWidth - 0.42);
  const br = worldToPx(15.35, SHEET.halfWidth + 0.42);
  return { x: tl.px, y: tl.py, w: br.px - tl.px, h: br.py - tl.py };
};

let iceLayer = null;
function buildIceLayer() {
  iceLayer = document.createElement('canvas');
  iceLayer.width = VIEW.width; iceLayer.height = VIEW.height;
  const c = iceLayer.getContext('2d');
  const s = sheetPx();
  // Night hall around the sheet.
  const hall = c.createLinearGradient(0, 0, 0, VIEW.height);
  hall.addColorStop(0, '#0a1622'); hall.addColorStop(0.5, '#0e2233'); hall.addColorStop(1, '#081220');
  c.fillStyle = hall; c.fillRect(0, 0, VIEW.width, VIEW.height);
  // Wooden boards with the club name painted along them.
  c.fillStyle = '#5a3d22';
  roundRect(c, s.x - 16, s.y - 16, s.w + 32, s.h + 32, 18); c.fill();
  c.fillStyle = '#6f4c2a';
  roundRect(c, s.x - 10, s.y - 10, s.w + 20, s.h + 20, 14); c.fill();
  // Ice.
  const ice = c.createLinearGradient(s.x, s.y, s.x + s.w, s.y + s.h);
  ice.addColorStop(0, '#dceef5'); ice.addColorStop(0.45, '#cfe6ef');
  ice.addColorStop(0.75, '#e6f2f6'); ice.addColorStop(1, '#d3e7f0');
  c.fillStyle = ice;
  roundRect(c, s.x, s.y, s.w, s.h, 10); c.fill();
  c.save();
  roundRect(c, s.x, s.y, s.w, s.h, 10); c.clip();
  // Aurora ribbons reflected in the ice.
  const ribbons = [
    ['rgba(46,204,160,0.30)', 0.16, 90], ['rgba(52,152,255,0.24)', 0.34, 130],
    ['rgba(150,90,255,0.20)', 0.55, 80], ['rgba(64,224,170,0.12)', 0.78, 110],
  ];
  for (const [colour, at, thick] of ribbons) {
    c.fillStyle = colour;
    c.beginPath();
    const baseY = s.y + s.h * at;
    c.moveTo(s.x, baseY);
    for (let x = 0; x <= s.w; x += 40) {
      c.lineTo(s.x + x, baseY + Math.sin(x / 210 + at * 9) * 34);
    }
    for (let x = s.w; x >= 0; x -= 40) {
      c.lineTo(s.x + x, baseY + thick + Math.sin(x / 210 + at * 9 + 0.7) * 34);
    }
    c.closePath(); c.fill();
  }
  // Pebble: thousands of tiny frozen droplets catching the light.
  let seed = 1234567;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let i = 0; i < 5200; i++) {
    const x = s.x + rand() * s.w, y = s.y + rand() * s.h;
    c.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(140,180,205,0.35)';
    c.beginPath(); c.arc(x, y, 0.9 + rand() * 1.3, 0, Math.PI * 2); c.fill();
  }
  // Skate and broom scratches along the playing line.
  c.strokeStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 46; i++) {
    const y = SHEET.centreY + (rand() - 0.5) * 300;
    const x = s.x + rand() * s.w * 0.8;
    c.lineWidth = 1;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + 60 + rand() * 180, y + (rand() - 0.5) * 14); c.stroke();
  }
  c.restore();

  const line = (wx, colour, width, dash = []) => {
    const { px } = worldToPx(wx, 0);
    c.strokeStyle = colour; c.lineWidth = width; c.setLineDash(dash);
    c.beginPath(); c.moveTo(px, s.y + 6); c.lineTo(px, s.y + s.h - 6); c.stroke();
    c.setLineDash([]);
  };
  // Centre line and the lines that govern play.
  c.strokeStyle = 'rgba(38,84,124,0.4)'; c.lineWidth = 2; c.setLineDash([10, 8]);
  c.beginPath(); c.moveTo(s.x + 8, SHEET.centreY); c.lineTo(s.x + s.w - 8, SHEET.centreY); c.stroke();
  c.setLineDash([]);
  line(HOG_LINE_X, 'rgba(215,38,61,0.85)', 7);
  line(BACK_LINE_X, 'rgba(38,84,124,0.75)', 4);
  line(HOUSE.x, 'rgba(38,84,124,0.55)', 3);
  // Free guard zone tint between hog line and tee.
  const fgzA = worldToPx(HOG_LINE_X, 0).px, fgzB = worldToPx(HOUSE.x, 0).px;
  c.fillStyle = 'rgba(87,199,163,0.10)';
  c.fillRect(fgzA, s.y + 6, fgzB - fgzA, s.h - 12);
  c.fillStyle = 'rgba(20,90,70,0.65)';
  c.font = '700 12px system-ui, sans-serif'; c.textAlign = 'center';
  c.fillText('FREE GUARD ZONE', (fgzA + fgzB) / 2, s.y + 24);
  c.fillStyle = 'rgba(160,20,40,0.8)';
  c.fillText('HOG LINE', worldToPx(HOG_LINE_X, 0).px, s.y + s.h - 12);

  // The house: 12-foot blue, 8-foot white, 4-foot red, button.
  const hp = worldToPx(HOUSE.x, HOUSE.y);
  const ring = (r, colour) => {
    c.fillStyle = colour;
    c.beginPath(); c.arc(hp.px, hp.py, r * SHEET.scale, 0, Math.PI * 2); c.fill();
  };
  ring(HOUSE.radius, '#1d6fb8');
  ring(1.22, '#f4f8fa');
  ring(0.61, '#d7263d');
  ring(0.152, '#f4f8fa');
  c.strokeStyle = 'rgba(10,40,70,0.35)'; c.lineWidth = 2;
  for (const r of [HOUSE.radius, 1.22, 0.61]) {
    c.beginPath(); c.arc(hp.px, hp.py, r * SHEET.scale, 0, Math.PI * 2); c.stroke();
  }
  // Hack footholds at the delivery end.
  const hack = worldToPx(HACK.x, 0);
  c.fillStyle = '#33566e';
  for (const dy of [-26, 26]) {
    roundRect(c, hack.px - 34, hack.py + dy - 7, 44, 14, 6); c.fill();
  }
  c.fillStyle = 'rgba(38,84,124,0.7)';
  c.font = '700 12px system-ui, sans-serif';
  c.fillText('HACK', hack.px - 12, hack.py - 44);
  c.fillStyle = 'rgba(29,111,184,0.34)';
  c.font = '800 26px Georgia, serif';
  c.fillText('AURORA GRANITE', worldToPx(3.1, 0).px, SHEET.centreY - 118);
  c.font = '700 14px Georgia, serif';
  c.fillText('C U R L I N G   C L U B   ·   S H E E T   3', worldToPx(3.1, 0).px, SHEET.centreY - 94);
  // Lamp glows in the hall corners.
  for (const [x, y] of [[90, 70], [1190, 70], [90, 650], [1190, 650]]) {
    const glow = c.createRadialGradient(x, y, 4, x, y, 130);
    glow.addColorStop(0, 'rgba(255,214,140,0.28)');
    glow.addColorStop(1, 'rgba(255,214,140,0)');
    c.fillStyle = glow;
    c.beginPath(); c.arc(x, y, 130, 0, Math.PI * 2); c.fill();
  }
}

function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function drawStone(c, stone, highlight) {
  const { px, py } = worldToPx(stone.x, stone.y);
  const r = STONE_RADIUS * SHEET.scale;
  const team = TEAMS[stone.team];
  c.fillStyle = 'rgba(20,50,80,0.30)';
  c.beginPath(); c.ellipse(px + 3, py + 5, r, r * 0.92, 0, 0, Math.PI * 2); c.fill();
  const granite = c.createRadialGradient(px - r * 0.35, py - r * 0.4, r * 0.2, px, py, r);
  granite.addColorStop(0, '#aeb9c2'); granite.addColorStop(0.7, '#7d8b96'); granite.addColorStop(1, '#55636e');
  c.fillStyle = granite;
  c.beginPath(); c.arc(px, py, r, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(30,45,60,0.55)'; c.lineWidth = 1.6; c.stroke();
  // Coloured handle band and gooseneck handle, rotating with the stone.
  c.strokeStyle = team.colour; c.lineWidth = r * 0.30;
  c.beginPath(); c.arc(px, py, r * 0.63, 0, Math.PI * 2); c.stroke();
  c.strokeStyle = 'rgba(240,246,250,0.75)'; c.lineWidth = 1.4;
  c.beginPath(); c.arc(px, py, r * 0.46, 0, Math.PI * 2); c.stroke();
  c.save();
  c.translate(px, py); c.rotate(stone.angle);
  c.strokeStyle = team.dark; c.lineWidth = 5; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-r * 0.42, 0); c.quadraticCurveTo(0, -r * 0.5, r * 0.42, 0); c.stroke();
  c.strokeStyle = team.handle; c.lineWidth = 3.4;
  c.beginPath(); c.moveTo(-r * 0.42, 0); c.quadraticCurveTo(0, -r * 0.5, r * 0.42, 0); c.stroke();
  c.restore();
  if (highlight) {
    c.strokeStyle = 'rgba(255,215,64,0.95)'; c.lineWidth = 3;
    c.setLineDash([6, 5]);
    c.beginPath(); c.arc(px, py, r + 6, 0, Math.PI * 2); c.stroke();
    c.setLineDash([]);
  }
}

function drawSweepers(c, stone, phase, heat) {
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const ux = stone.vx / speed, uy = stone.vy / speed;
  for (const side of [-1, 1]) {
    const sx = stone.x + ux * 0.55 - uy * side * 0.52;
    const sy = stone.y + uy * 0.55 + ux * side * 0.52;
    const p = worldToPx(sx, sy);
    const brushAngle = Math.atan2(uy, ux) + side * (0.5 + Math.sin(phase + side) * (0.25 + heat * 0.4));
    const bx = p.px + Math.cos(brushAngle) * 34, by = p.py + Math.sin(brushAngle) * 34;
    // Broom shaft and brush head working the ice ahead of the stone.
    c.strokeStyle = '#7a4a21'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(p.px, p.py); c.lineTo(bx, by); c.stroke();
    c.strokeStyle = '#e8c15a'; c.lineWidth = 9;
    c.beginPath();
    c.moveTo(bx - Math.sin(brushAngle) * 13, by + Math.cos(brushAngle) * 13);
    c.lineTo(bx + Math.sin(brushAngle) * 13, by - Math.cos(brushAngle) * 13);
    c.stroke();
    // Sweeper from above: team jacket, head, cap.
    const team = TEAMS[stone.team];
    c.fillStyle = 'rgba(20,50,80,0.3)';
    c.beginPath(); c.ellipse(p.px + 3, p.py + 5, 22, 18, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = team.colour;
    c.beginPath(); c.ellipse(p.px, p.py, 22, 17, brushAngle, 0, Math.PI * 2); c.fill();
    c.strokeStyle = team.dark; c.lineWidth = 6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(p.px, p.py); c.lineTo(p.px + (bx - p.px) * 0.55, p.py + (by - p.py) * 0.55); c.stroke();
    c.fillStyle = '#f2c49b';
    c.beginPath(); c.arc(p.px, p.py, 9.5, 0, Math.PI * 2); c.fill();
    c.fillStyle = team.dark;
    c.beginPath(); c.arc(p.px, p.py, 9.5, brushAngle - 1.2, brushAngle + 1.2); c.fill();
  }
}

function drawHammerIcon(c, x, y, colour) {
  c.save(); c.translate(x, y); c.rotate(-0.6);
  c.fillStyle = colour;
  c.fillRect(-3, -2, 6, 20);            // handle
  c.fillRect(-13, -13, 26, 12);         // head
  c.restore();
}

function drawHud(c, state) {
  // Top scoreboard bar.
  c.fillStyle = 'rgba(7,20,32,0.92)';
  c.fillRect(0, 0, VIEW.width, 62);
  c.fillStyle = '#ffd166';
  c.font = '800 21px Georgia, serif'; c.textAlign = 'left';
  c.fillText('AURORA GRANITE', 22, 28);
  c.fillStyle = 'rgba(220,238,248,0.75)';
  c.font = '600 12px system-ui, sans-serif';
  c.fillText(state.modeLabel, 22, 48);
  c.textAlign = 'center';
  c.fillStyle = '#eaf6fb';
  c.font = '800 24px system-ui, sans-serif';
  c.fillText(`END ${state.end} / ${state.totalEnds}`, 430, 40);
  for (const team of TEAMS) {
    const cx = team.id === 0 ? 640 : 920;
    c.fillStyle = team.colour;
    roundRect(c, cx - 118, 9, 236, 44, 10); c.fill();
    c.fillStyle = '#ffffff';
    c.font = '800 21px system-ui, sans-serif';
    c.fillText(`${team.name}  ${state.score[team.id]}`, cx, 38);
    if (state.hammerTeam === team.id) {
      drawHammerIcon(c, cx + 88, 26, '#ffffff');
      c.font = '700 10px system-ui, sans-serif';
      c.fillText('HAMMER', cx + 88, 50);
    }
    // Stones still to throw this end, as pips.
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i < state.stonesLeft[team.id] ? '#ffffff' : 'rgba(255,255,255,0.25)';
      c.beginPath();
      c.arc(cx - 102 + i * 16, 58, 5.2, 0, Math.PI * 2);
      c.fill();
    }
  }
  c.fillStyle = 'rgba(220,238,248,0.85)';
  c.font = '700 14px system-ui, sans-serif'; c.textAlign = 'right';
  c.fillText(state.turnLabel, 1258, 27);
  c.font = '600 12px system-ui, sans-serif';
  c.fillStyle = 'rgba(220,238,248,0.6)';
  c.fillText(state.shotCall, 1258, 47);
}

function drawWeightMeter(c, state) {
  const x = 330, y = 676, w = 470, h = 20;
  c.textAlign = 'left';
  c.fillStyle = 'rgba(234,246,251,0.9)';
  c.font = '800 13px system-ui, sans-serif';
  c.fillText('WEIGHT', x - 78, y + 15);
  for (const zone of WEIGHT_ZONES) {
    const zx = x + ((zone.min - WEIGHT_MIN) / (WEIGHT_MAX - WEIGHT_MIN)) * w;
    const zw = ((zone.max - zone.min) / (WEIGHT_MAX - WEIGHT_MIN)) * w;
    c.fillStyle = zone.colour;
    c.fillRect(zx, y, zw - 2, h);
    c.fillStyle = 'rgba(8,25,40,0.9)';
    c.font = '800 11px system-ui, sans-serif'; c.textAlign = 'center';
    c.fillText(zone.name, zx + zw / 2, y + 14);
  }
  const marker = x + ((state.weight - WEIGHT_MIN) / (WEIGHT_MAX - WEIGHT_MIN)) * w;
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.moveTo(marker, y - 8); c.lineTo(marker - 7, y - 18); c.lineTo(marker + 7, y - 18);
  c.closePath(); c.fill();
  c.fillRect(marker - 1.5, y - 4, 3, 7);
  // Spin indicator: which way the stone will curl.
  c.textAlign = 'left';
  c.fillStyle = 'rgba(234,246,251,0.9)';
  c.font = '800 13px system-ui, sans-serif';
  const spinText = state.spin > 0 ? 'CURL  ⟳  in-turn' : state.spin < 0 ? 'CURL  ⟲  out-turn' : 'CURL  straight';
  c.fillText(spinText, x + w + 26, y + 15);
}

function drawBottomBar(c, state) {
  c.fillStyle = 'rgba(7,20,32,0.92)';
  c.fillRect(0, 652, VIEW.width, 68);
  drawWeightMeter(c, state);
  c.textAlign = 'left';
  c.fillStyle = 'rgba(220,238,248,0.85)';
  c.font = '600 13px system-ui, sans-serif';
  state.helpText.split('\n').forEach((line, i) => c.fillText(line, 22, 682 + i * 17));
  // Sweep heat meter while a stone slides.
  if (state.phase === 'sliding') {
    c.fillStyle = 'rgba(234,246,251,0.9)';
    c.font = '800 13px system-ui, sans-serif';
    c.fillText('SWEEP!', 1020, 682);
    c.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(c, 1096, 668, 150, 16, 8); c.fill();
    c.fillStyle = state.sweepHeat > 0.66 ? '#ef476f' : '#57c7a3';
    roundRect(c, 1096, 668, 150 * Math.min(1, state.sweepHeat), 16, 8); c.fill();
    c.fillStyle = 'rgba(220,238,248,0.75)';
    c.font = '600 12px system-ui, sans-serif';
    c.fillText('scrub mouse / mash ← →', 1020, 704);
  }
  for (const b of state.phase === 'sliding' ? [] : state.buttons) {
    c.fillStyle = b.active ? '#1d6fb8' : 'rgba(255,255,255,0.12)';
    roundRect(c, b.x, b.y, b.w, b.h, 8); c.fill();
    c.fillStyle = '#eaf6fb';
    c.font = '700 11px system-ui, sans-serif'; c.textAlign = 'center';
    c.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 4);
  }
}

/** Draw one full frame from the match state. */
export function renderFrame(c, state) {
  if (!iceLayer) buildIceLayer();
  c.drawImage(iceLayer, 0, 0);
  // Frost brush trail under the stones.
  for (const t of state.sweeping.trail) {
    const p = worldToPx(t.x, t.y);
    c.fillStyle = `rgba(255,255,255,${0.34 * t.life})`;
    c.beginPath();
    c.ellipse(p.px, p.py, t.width * SHEET.scale, t.width * SHEET.scale * 0.55, 0, 0, Math.PI * 2);
    c.fill();
  }
  // Aim preview: the predicted curl path, dotted, ending in a ghost stone.
  if (state.phase === 'aim' && state.previewPath) {
    c.fillStyle = 'rgba(20,80,140,0.75)';
    for (const p of state.previewPath) {
      const q = worldToPx(p.x, p.y);
      c.beginPath(); c.arc(q.px, q.py, 3.4, 0, Math.PI * 2); c.fill();
    }
    const end = state.previewPath[state.previewPath.length - 1];
    if (end) {
      const q = worldToPx(end.x, end.y);
      c.strokeStyle = TEAMS[state.turnTeam].colour; c.lineWidth = 3;
      c.setLineDash([5, 4]);
      c.beginPath(); c.arc(q.px, q.py, STONE_RADIUS * SHEET.scale, 0, Math.PI * 2); c.stroke();
      c.setLineDash([]);
      c.fillStyle = 'rgba(10,40,70,0.85)';
      c.font = '700 12px system-ui, sans-serif'; c.textAlign = 'center';
      const d = distToButton(end);
      c.fillText(d <= HOUSE.radius ? `${d.toFixed(2)} m from button` : 'stops short of house', q.px, q.py - 30);
    }
    // The stone waiting in the hack.
    drawStone(c, { x: HACK.x, y: HACK.y, team: state.turnTeam, angle: state.spin * 0.7 }, false);
  }
  const counting = new Set(state.countingIds ?? []);
  for (const stone of state.stones) {
    if (!stone.out) drawStone(c, stone, counting.has(stone.id));
  }
  // Ice spray over the sheet.
  c.fillStyle = 'rgba(255,255,255,0.85)';
  for (const p of state.sweeping.spray) {
    const q = worldToPx(p.x, p.y);
    c.beginPath(); c.arc(q.px, q.py, 2, 0, Math.PI * 2); c.fill();
  }
  if (state.phase === 'sliding' && state.delivered && !state.delivered.out) {
    drawSweepers(c, state.delivered, state.sweeping.phase, state.sweeping.heat);
  }
  if (state.banner) {
    c.fillStyle = 'rgba(7,20,32,0.88)';
    roundRect(c, 390, 86, 500, 64, 14); c.fill();
    c.strokeStyle = '#ffd166'; c.lineWidth = 2;
    roundRect(c, 390, 86, 500, 64, 14); c.stroke();
    c.fillStyle = '#ffffff'; c.textAlign = 'center';
    c.font = '800 24px system-ui, sans-serif';
    c.fillText(state.banner.title, 640, 116);
    c.font = '600 14px system-ui, sans-serif';
    c.fillStyle = 'rgba(220,238,248,0.85)';
    c.fillText(state.banner.sub, 640, 140);
  }
  drawHud(c, state);
  drawBottomBar(c, state);
}
