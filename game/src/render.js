// Canvas rendering: top-down sheet (hack left, house right), stones, brush trail, HUD, overlays.
import { SHEET, STONE_R, TEAMS, STONES_PER_END, ENDS, CURL, FRICTION } from './config.js';
import { distToButton, scoreEnd } from './physics.js';

export function makeView(w, h) {
  const scale = Math.min(w / 23.5, h / 7.4);
  return { w, h, scale, ox: (w - 21.5 * scale) / 2, oy: h / 2 + 18 };
}
// World (x across sheet, y down the sheet) -> screen.
export function toScreen(v, x, y) {
  return [v.ox + (y + 1.6) * v.scale, v.oy + x * v.scale];
}

export function draw(ctx, v, g) {
  const grad = ctx.createLinearGradient(0, 0, 0, v.h);
  grad.addColorStop(0, '#0b1626'); grad.addColorStop(1, '#12283f');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, v.w, v.h);
  drawSheet(ctx, v);
  drawAim(ctx, v, g);
  for (const s of g.stones) if (!s.removed) drawTrail(ctx, v, s);
  drawBrush(ctx, v, g);
  const counting = new Set(scoreEnd(g.stones).counting);
  for (const s of g.stones) if (!s.removed) drawStone(ctx, v, s, counting.has(s));
  drawHouseInset(ctx, v, g);
  drawHud(ctx, v, g);
  if (g.phase === 'title') drawTitle(ctx, v);
  if (g.phase === 'endScore' || g.phase === 'matchEnd') drawEndCard(ctx, v, g);
}

function drawSheet(ctx, v) {
  const [x0, y0] = toScreen(v, -SHEET.halfWidth, -1.6);
  const [x1, y1] = toScreen(v, SHEET.halfWidth, 20.4);
  ctx.fillStyle = '#dceef7';
  roundRect(ctx, x0, y0, x1 - x0, y1 - y0, 14); ctx.fill();
  // Pebbled ice speckle, deterministic so screenshots are stable.
  ctx.fillStyle = 'rgba(120,170,200,0.18)';
  for (let i = 0; i < 420; i++) {
    const px = x0 + ((i * 2654435761) % 1000) / 1000 * (x1 - x0);
    const py = y0 + ((i * 40503) % 1000) / 1000 * (y1 - y0);
    ctx.fillRect(px, py, 2, 2);
  }
  ctx.strokeStyle = 'rgba(70,110,140,0.55)'; ctx.lineWidth = 2;
  line(ctx, v, 0, -1.6, 0, 20.4);                       // centre line
  line(ctx, v, -SHEET.halfWidth, SHEET.teeY, SHEET.halfWidth, SHEET.teeY); // tee line
  ctx.strokeStyle = '#c33'; ctx.lineWidth = 4;
  line(ctx, v, -SHEET.halfWidth, SHEET.hogY, SHEET.halfWidth, SHEET.hogY); // hog line
  line(ctx, v, -SHEET.halfWidth, SHEET.backY, SHEET.halfWidth, SHEET.backY);
  // The house: blue, white, red rings and the button.
  const ringColors = ['#2f7fe0', '#f4f9fc', '#e33f4e', '#f4f9fc'];
  SHEET.rings.forEach((r, i) => {
    const [cx, cy] = toScreen(v, 0, SHEET.teeY);
    ctx.fillStyle = ringColors[i];
    ctx.beginPath(); ctx.arc(cx, cy, r * v.scale, 0, Math.PI * 2); ctx.fill();
  });
  // Hack.
  const [hx, hy] = toScreen(v, 0, SHEET.hackY);
  ctx.fillStyle = '#33506b'; ctx.fillRect(hx - 4, hy - 16, 8, 32);
  ctx.fillStyle = 'rgba(40,70,95,0.8)';
  ctx.font = `600 ${Math.max(11, v.scale * 0.32)}px system-ui, sans-serif`;
  ctx.fillText('HOG LINE', ...toScreen(v, -SHEET.halfWidth + 0.35, SHEET.hogY + 0.15));
  ctx.fillText('THE HOUSE', ...toScreen(v, -SHEET.halfWidth + 0.35, SHEET.teeY - 2.1));
}

function drawAim(ctx, v, g) {
  if (g.phase !== 'aim' || g.turn !== 0) return;
  const a = g.aim;
  ctx.save();
  ctx.strokeStyle = 'rgba(227,63,78,0.85)'; ctx.lineWidth = 3; ctx.setLineDash([8, 7]);
  ctx.beginPath();
  // Preview the curling path by integrating the same friction/curl model.
  let x = 0, y = 0, vx = Math.sin(a.angle) * a.speed, vy = Math.cos(a.angle) * a.speed;
  let [sx, sy] = toScreen(v, x, y); ctx.moveTo(sx, sy);
  for (let t = 0; t < 400; t++) {
    const sp = Math.hypot(vx, vy); if (sp < 0.05) break;
    const curl = CURL * a.curl * Math.min(1, 1.6 / (sp + 0.4));
    vx += (vy / sp) * curl * 0.05; vy += (-vx / sp) * curl * 0.05;
    const drop = Math.min(sp, FRICTION * 0.05);
    vx -= (vx / sp) * drop; vy -= (vy / sp) * drop;
    x += vx * 0.05; y += vy * 0.05;
    [sx, sy] = toScreen(v, x, y); ctx.lineTo(sx, sy);
  }
  ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = '#e33f4e';
  ctx.beginPath(); ctx.arc(sx, sy, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawTrail(ctx, v, s) {
  if (s.trail.length < 2) return;
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = Math.max(2, STONE_R * v.scale * 0.7);
  ctx.lineCap = 'round'; ctx.beginPath();
  s.trail.forEach((p, i) => {
    const [x, y] = toScreen(v, p.x, p.y);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();
}

// The brush: two brooms sweeping in front of the delivered stone, with ice spray.
function drawBrush(ctx, v, g) {
  if (!g.sweep.active || !g.sweep.stone || g.sweep.stone.removed) return;
  const s = g.sweep.stone;
  const ahead = 0.55, side = Math.sin(g.time * 14) * 0.34;
  const [bx, by] = toScreen(v, s.x + side, s.y + ahead);
  ctx.save();
  ctx.translate(bx, by); ctx.rotate(Math.sin(g.time * 14) * 0.5);
  ctx.fillStyle = '#f2b134';
  roundRect(ctx, -26, -7, 52, 14, 6); ctx.fill();
  ctx.fillStyle = '#8a5a12';
  for (let i = -3; i <= 3; i++) ctx.fillRect(i * 7 - 1, 6, 3, 9);
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 14; i++) {
    const px = bx + ((i * 37 + Math.floor(g.time * 30) * 13) % 60) - 30;
    const py = by + ((i * 23) % 26) - 4;
    ctx.fillRect(px, py, 3, 3);
  }
}

function drawStone(ctx, v, s, counting) {
  const [x, y] = toScreen(v, s.x, s.y);
  const r = Math.max(7, STONE_R * v.scale);
  ctx.fillStyle = 'rgba(30,60,85,0.28)';
  ctx.beginPath(); ctx.ellipse(x + 3, y + 4, r, r * 0.82, 0, 0, Math.PI * 2); ctx.fill();
  const grad = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.15, x, y, r);
  grad.addColorStop(0, '#fdfefe'); grad.addColorStop(0.65, '#b9c9d4'); grad.addColorStop(1, '#7d93a5');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#5d7488'; ctx.lineWidth = 1.5; ctx.stroke();
  // Coloured handle, rotating with the stone's spin.
  ctx.save(); ctx.translate(x, y); ctx.rotate(s.angle);
  ctx.fillStyle = TEAMS[s.team].color;
  roundRect(ctx, -r * 0.72, -r * 0.26, r * 1.44, r * 0.52, r * 0.26); ctx.fill();
  ctx.fillStyle = TEAMS[s.team].dark;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (counting) {
    ctx.strokeStyle = '#f2b134'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, r + 4, 0, Math.PI * 2); ctx.stroke();
  }
}

// Magnified house in the corner so shot-making is readable at a glance.
function drawHouseInset(ctx, v, g) {
  const size = Math.min(210, v.h * 0.34), cx = v.w - size / 2 - 16, cy = size / 2 + 54;
  const zoom = size / (SHEET.houseR * 2.5);
  ctx.fillStyle = 'rgba(8,22,38,0.82)';
  roundRect(ctx, cx - size / 2, cy - size / 2, size, size, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(160,200,230,0.5)'; ctx.stroke();
  const ringColors = ['#2f7fe0', '#f4f9fc', '#e33f4e', '#f4f9fc'];
  SHEET.rings.forEach((r, i) => {
    ctx.fillStyle = ringColors[i];
    ctx.beginPath(); ctx.arc(cx, cy, r * zoom, 0, Math.PI * 2); ctx.fill();
  });
  for (const s of g.stones) {
    if (s.removed || distToButton(s) > SHEET.houseR + 0.6) continue;
    ctx.fillStyle = TEAMS[s.team].color;
    ctx.beginPath();
    ctx.arc(cx + (s.y - SHEET.teeY) * zoom, cy + s.x * zoom, Math.max(5, STONE_R * zoom), 0, Math.PI * 2);
    ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  ctx.fillStyle = '#dbeaf5'; ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('HOUSE CAM', cx, cy - size / 2 + 16); ctx.textAlign = 'left';
}

function drawHud(ctx, v, g) {
  ctx.fillStyle = 'rgba(8,22,38,0.85)'; ctx.fillRect(0, 0, v.w, 46);
  ctx.font = '700 17px system-ui, sans-serif'; ctx.fillStyle = '#fff';
  ctx.fillText('🥌 Button & Broom', 16, 29);
  const hammer = g.hammer === 0 ? 'You' : 'Frostbyte';
  ctx.font = '600 15px system-ui, sans-serif'; ctx.fillStyle = '#cfe4f2';
  ctx.fillText(`End ${Math.min(g.end, ENDS)} of ${ENDS}   ·   Hammer: ${hammer}`, 215, 29);
  ctx.textAlign = 'right';
  ctx.fillStyle = TEAMS[0].color; ctx.fillText(`You ${g.score[0]}`, v.w - 150, 29);
  ctx.fillStyle = TEAMS[1].color; ctx.fillText(`Frostbyte ${g.score[1]}`, v.w - 16, 29);
  ctx.textAlign = 'left';
  // Stones remaining this end, as handle dots.
  for (let team = 0; team < 2; team++) {
    for (let i = 0; i < STONES_PER_END; i++) {
      ctx.fillStyle = i < g.thrown[team] ? 'rgba(255,255,255,0.18)' : TEAMS[team].color;
      ctx.beginPath(); ctx.arc(24 + i * 22, 66 + team * 24, 8, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.fillStyle = '#dbeaf5'; ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText('You', 118, 71); ctx.fillText('Frostbyte', 118, 95);
  // Message bar.
  ctx.fillStyle = 'rgba(8,22,38,0.85)';
  roundRect(ctx, v.w / 2 - 330, v.h - 52, 660, 38, 10); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = '600 16px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(g.message, v.w / 2, v.h - 27); ctx.textAlign = 'left';
  if (g.phase === 'aim' && g.turn === 0) drawPower(ctx, v, g);
}

function drawPower(ctx, v, g) {
  const w = 300, x = v.w / 2 - w / 2, y = v.h - 86;
  ctx.fillStyle = 'rgba(8,22,38,0.85)'; roundRect(ctx, x - 8, y - 24, w + 16, 44, 10); ctx.fill();
  ctx.fillStyle = '#cfe4f2'; ctx.font = '600 12px system-ui, sans-serif';
  const curlLabel = g.aim.curl > 0 ? 'curl →' : '← curl';
  ctx.fillText(`POWER  ·  ${curlLabel}  (A/D handle, ←/→ aim, hold SPACE, release to throw)`, x, y - 8);
  ctx.fillStyle = 'rgba(255,255,255,0.2)'; roundRect(ctx, x, y, w, 12, 6); ctx.fill();
  const frac = (g.aim.speed - 1.2) / 3.4;
  ctx.fillStyle = frac > 0.82 ? '#e33f4e' : '#f2b134';
  roundRect(ctx, x, y, w * Math.max(0, Math.min(1, frac)), 12, 6); ctx.fill();
}

function drawTitle(ctx, v) {
  ctx.fillStyle = 'rgba(6,16,30,0.72)'; ctx.fillRect(0, 0, v.w, v.h);
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  ctx.font = '800 54px system-ui, sans-serif';
  ctx.fillText('🥌 Button & Broom', v.w / 2, v.h * 0.34);
  ctx.font = '500 19px system-ui, sans-serif'; ctx.fillStyle = '#cfe4f2';
  ctx.fillText('Four ends against Frostbyte. Closest stone to the button scores —', v.w / 2, v.h * 0.34 + 42);
  ctx.fillText('draw it in, guard it, or take theirs out. Sweep to make it run.', v.w / 2, v.h * 0.34 + 70);
  ctx.font = '700 21px system-ui, sans-serif'; ctx.fillStyle = '#f2b134';
  ctx.fillText('Click or press Enter to play', v.w / 2, v.h * 0.34 + 122);
  ctx.font = '500 15px system-ui, sans-serif'; ctx.fillStyle = '#9fc2da';
  ctx.fillText('Mouse aims · hold & release throws · hold mouse / SPACE to sweep · A/D sets the handle', v.w / 2, v.h * 0.34 + 154);
  ctx.textAlign = 'left';
}

function drawEndCard(ctx, v, g) {
  ctx.fillStyle = 'rgba(6,16,30,0.66)'; ctx.fillRect(0, 0, v.w, v.h);
  const w = 440, h = 240, x = v.w / 2 - w / 2, y = v.h / 2 - h / 2;
  ctx.fillStyle = '#10283f'; roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = '#f2b134'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText(g.cardTitle, v.w / 2, y + 58);
  ctx.font = '500 18px system-ui, sans-serif'; ctx.fillStyle = '#cfe4f2';
  g.cardLines.forEach((lineText, i) => ctx.fillText(lineText, v.w / 2, y + 100 + i * 30));
  ctx.font = '700 17px system-ui, sans-serif'; ctx.fillStyle = '#f2b134';
  ctx.fillText(g.phase === 'matchEnd' ? 'Click or press Enter for a rematch' : 'Click or press Enter for the next end', v.w / 2, y + h - 30);
  ctx.textAlign = 'left';
}

function line(ctx, v, x1, y1, x2, y2) {
  const [ax, ay] = toScreen(v, x1, y1), [bx, by] = toScreen(v, x2, y2);
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
