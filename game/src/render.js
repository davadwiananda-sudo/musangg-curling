// Rendering for Button & Broom: a top-down sheet on canvas.
//
// The hack is on the left and the house on the right, so a delivery travels
// left to right like reading. Everything is drawn from the game state each
// frame; there are no images to load and nothing leaves the machine.
import { SHEET, STONE_R, TEAMS, STONES_PER_END, ENDS } from './config.js';
import { distToButton, scoreEnd } from './physics.js';

const ICE = '#dceef7';
const ICE_SHADE = '#c3ddef';
const LINE = '#7fa8c4';
const INK = '#10283d';

// Fit the sheet (about 21.5 m long, 4.75 m wide) into the canvas.
export function makeView(w, h) {
  const scale = Math.min(w / 23.6, h / 7.6);
  return { w, h, scale, ox: (w - 21.6 * scale) / 2, oy: h / 2 + 16 };
}

// World metres (x across the sheet, y down it) to screen pixels.
export function toScreen(v, x, y) {
  return [v.ox + (y + 1.7) * v.scale, v.oy + x * v.scale];
}

export function draw(ctx, v, g) {
  const sky = ctx.createLinearGradient(0, 0, 0, v.h);
  sky.addColorStop(0, '#0a1524');
  sky.addColorStop(1, '#14304a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, v.w, v.h);

  drawSheet(ctx, v);
  if (g.phase === 'aim' || g.phase === 'charge') drawAim(ctx, v, g);
  for (const s of g.stones) if (!s.removed) drawTrail(ctx, v, s);
  drawBrush(ctx, v, g);

  const counting = new Set(scoreEnd(g.stones).counting);
  const ordered = [...g.stones].sort((a, b) => a.y - b.y);
  for (const s of ordered) {
    if (!s.removed) drawStone(ctx, v, s, counting.has(s));
  }

  drawHouseInset(ctx, v, g);
  drawHud(ctx, v, g);
  if (g.phase === 'title') drawTitle(ctx, v);
  if (g.phase === 'endScore' || g.phase === 'matchEnd') drawEndCard(ctx, v, g);
}

function sheetRect(ctx, v, x0, y0, x1, y1, fill) {
  const [ax, ay] = toScreen(v, x0, y0);
  const [bx, by] = toScreen(v, x1, y1);
  ctx.fillStyle = fill;
  ctx.fillRect(ax, ay, bx - ax, by - ay);
}

function lineAcross(ctx, v, y, color, widthPx) {
  const [ax, ay] = toScreen(v, -SHEET.halfWidth, y);
  const [bx] = toScreen(v, SHEET.halfWidth, y);
  ctx.strokeStyle = color;
  ctx.lineWidth = widthPx;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, ay);
  ctx.stroke();
}

function drawSheet(ctx, v) {
  // Ice with a soft sheen down the middle.
  sheetRect(ctx, v, -SHEET.halfWidth, -1.7, SHEET.halfWidth, SHEET.backY + 0.9, ICE);
  sheetRect(ctx, v, -0.9, -1.7, 0.9, SHEET.backY + 0.9, 'rgba(255,255,255,0.35)');
  sheetRect(ctx, v, -SHEET.halfWidth, -1.7, -SHEET.halfWidth + 0.35, SHEET.backY + 0.9, ICE_SHADE);
  sheetRect(ctx, v, SHEET.halfWidth - 0.35, -1.7, SHEET.halfWidth, SHEET.backY + 0.9, ICE_SHADE);

  // Pebbled texture: a fixed scatter of faint dots, same every frame.
  ctx.fillStyle = 'rgba(127,168,196,0.25)';
  for (let i = 0; i < 260; i++) {
    const px = ((i * 137.5) % 21.6) - 1.7;
    const py = ((i * 89.3) % 4.75) - SHEET.halfWidth;
    const [sx, sy] = toScreen(v, py, px);
    ctx.fillRect(sx, sy, 2, 2);
  }

  // Centre line, hog line, tee line, back line.
  const [cx0, cy0] = toScreen(v, 0, -1.7);
  const [cx1] = toScreen(v, 0, SHEET.backY + 0.9);
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([7, 7]);
  ctx.beginPath();
  ctx.moveTo(cx0, cy0);
  ctx.lineTo(cx1, cy0);
  ctx.stroke();
  ctx.setLineDash([]);
  lineAcross(ctx, v, SHEET.hogY, '#c0392b', 4);
  lineAcross(ctx, v, SHEET.teeY, LINE, 2);
  lineAcross(ctx, v, SHEET.backY, LINE, 2);
  label(ctx, v, -SHEET.halfWidth + 0.15, SHEET.hogY - 0.35, 'HOG LINE');
  label(ctx, v, -SHEET.halfWidth + 0.15, SHEET.backY + 0.45, 'BACK LINE');

  drawHouse(ctx, v);
  drawHack(ctx, v);
}

function label(ctx, v, x, y, text) {
  const [sx, sy] = toScreen(v, x, y);
  ctx.fillStyle = 'rgba(16,40,61,0.55)';
  ctx.font = `600 ${Math.max(9, v.scale * 0.24)}px system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillText(text, sx, sy);
}

function drawHouse(ctx, v) {
  const [cx, cy] = toScreen(v, 0, SHEET.teeY);
  const paints = ['#2f7fe0', '#ffffff', '#e63946', '#ffffff'];
  SHEET.rings.forEach((r, i) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r * v.scale, 0, Math.PI * 2);
    ctx.fillStyle = paints[i];
    ctx.fill();
    ctx.strokeStyle = 'rgba(16,40,61,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
  });
  ctx.beginPath();
  ctx.arc(cx, cy, 3, 0, Math.PI * 2);
  ctx.fillStyle = INK;
  ctx.fill();
}

function drawHack(ctx, v) {
  const [hx, hy] = toScreen(v, 0, SHEET.hackY);
  ctx.fillStyle = '#5b7a92';
  ctx.fillRect(hx - 4, hy - v.scale * 0.55, 8, v.scale * 1.1);
  ctx.fillStyle = INK;
  ctx.font = `600 ${Math.max(9, v.scale * 0.24)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('HACK', hx, hy - v.scale * 0.75);
}

// The dotted line is the real physics preview: where this delivery, thrown
// exactly as aimed, will travel and stop.
function drawAim(ctx, v, g) {
  if (!g.preview || g.preview.points.length < 2) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(16,40,61,0.65)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([2, 7]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  g.preview.points.forEach((p, i) => {
    const [sx, sy] = toScreen(v, p.x, p.y);
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  });
  ctx.stroke();
  ctx.setLineDash([]);
  const rest = g.preview.rest;
  const [rx, ry] = toScreen(v, rest.x, rest.y);
  ctx.beginPath();
  ctx.arc(rx, ry, STONE_R * v.scale, 0, Math.PI * 2);
  ctx.strokeStyle = g.preview.removed ? 'rgba(192,57,43,0.8)' : 'rgba(16,40,61,0.8)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function drawTrail(ctx, v, s) {
  if (s.trail.length < 2) return;
  ctx.save();
  ctx.strokeStyle = TEAMS[s.team].color + '55';
  ctx.lineWidth = Math.max(2, STONE_R * v.scale * 0.7);
  ctx.lineCap = 'round';
  ctx.beginPath();
  s.trail.forEach((p, i) => {
    const [sx, sy] = toScreen(v, p.x, p.y);
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  });
  ctx.stroke();
  ctx.restore();
}

// The brush: a broom head scrubbing the ice just ahead of the moving stone.
function drawBrush(ctx, v, g) {
  if (!g.sweep.active || !g.sweep.stone || g.sweep.stone.removed) return;
  const s = g.sweep.stone;
  const ahead = 0.55;
  const speed = Math.hypot(s.vx, s.vy) || 1;
  const bx = s.x + (s.vx / speed) * ahead + g.sweep.side * 0.22;
  const by = s.y + (s.vy / speed) * ahead;
  const [sx, sy] = toScreen(v, bx, by);
  const wobble = Math.sin(g.time * 38) * v.scale * 0.12;
  ctx.save();
  ctx.translate(sx, sy + wobble);
  ctx.rotate(Math.atan2(s.vx, s.vy));
  ctx.fillStyle = '#f4c542';
  const bw = v.scale * 0.62;
  const bh = v.scale * 0.2;
  ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
  ctx.strokeStyle = '#8a6d1f';
  ctx.lineWidth = 1.5;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo((i * bw) / 7, bh / 2);
    ctx.lineTo((i * bw) / 7, bh / 2 + v.scale * 0.14);
    ctx.stroke();
  }
  ctx.strokeStyle = '#6b4f2a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -bh / 2);
  ctx.lineTo(-v.scale * 0.5, -v.scale * 0.85);
  ctx.stroke();
  ctx.restore();
}

function drawStone(ctx, v, s, counting) {
  const [sx, sy] = toScreen(v, s.x, s.y);
  const r = STONE_R * v.scale;
  const team = TEAMS[s.team];

  // Shadow, granite body, coloured running band, handle.
  ctx.beginPath();
  ctx.ellipse(sx + 2, sy + 3, r, r * 0.92, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(16,40,61,0.28)';
  ctx.fill();

  const body = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.4, r * 0.15, sx, sy, r);
  body.addColorStop(0, '#f7fafc');
  body.addColorStop(0.65, '#c9d6e2');
  body.addColorStop(1, '#8fa9bd');
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = 'rgba(16,40,61,0.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(sx, sy, r * 0.78, 0, Math.PI * 2);
  ctx.strokeStyle = team.color;
  ctx.lineWidth = r * 0.34;
  ctx.stroke();

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(s.angle);
  ctx.fillStyle = team.dark;
  const hw = r * 1.05;
  const hh = r * 0.3;
  roundRect(ctx, -hw / 2, -hh / 2, hw, hh, hh / 2);
  ctx.fill();
  ctx.restore();

  if (counting) {
    ctx.beginPath();
    ctx.arc(sx, sy, r + 4 + Math.sin(performance.now() / 280) * 1.2, 0, Math.PI * 2);
    ctx.strokeStyle = '#f4c542';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// A magnified house in the corner: shot stone is decided by centimetres.
function drawHouseInset(ctx, v, g) {
  const size = Math.min(190, v.w * 0.24);
  const x0 = v.w - size - 14;
  const y0 = 54;
  ctx.save();
  ctx.fillStyle = 'rgba(10,21,36,0.72)';
  roundRect(ctx, x0, y0, size, size + 24, 12);
  ctx.fill();
  ctx.fillStyle = '#dceef7';
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THE HOUSE', x0 + size / 2, y0 + 16);

  const cx = x0 + size / 2;
  const cy = y0 + 24 + size / 2;
  const scale = (size / 2 - 8) / (SHEET.houseR + 0.35);
  const paints = ['#2f7fe0', '#ffffff', '#e63946', '#ffffff'];
  SHEET.rings.forEach((r, i) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r * scale, 0, Math.PI * 2);
    ctx.fillStyle = paints[i];
    ctx.fill();
  });
  for (const s of g.stones) {
    if (s.removed || distToButton(s) > SHEET.houseR + 0.4) continue;
    ctx.beginPath();
    ctx.arc(cx + (s.y - SHEET.teeY) * scale, cy + s.x * scale, STONE_R * scale, 0, Math.PI * 2);
    ctx.fillStyle = TEAMS[s.team].color;
    ctx.fill();
    ctx.strokeStyle = '#10283d';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}

function drawHud(ctx, v, g) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,21,36,0.72)';
  roundRect(ctx, 12, 12, Math.min(430, v.w - 24), 64, 12);
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText(`End ${Math.min(g.end, ENDS)} of ${ENDS}`, 26, 38);
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillStyle = TEAMS[0].light;
  ctx.fillText(`You ${g.score[0]}`, 26, 62);
  ctx.fillStyle = TEAMS[1].light;
  ctx.fillText(`Frostbyte ${g.score[1]}`, 110, 62);
  ctx.fillStyle = '#dceef7';
  const hammer = g.hammer === 0 ? 'Hammer: you' : 'Hammer: Frostbyte';
  ctx.fillText(hammer, 235, 62);

  // Stones remaining this end, as little handles.
  for (let team = 0; team < 2; team++) {
    for (let i = 0; i < STONES_PER_END; i++) {
      const thrown = g.thrown[team] > i;
      ctx.beginPath();
      ctx.arc(300 + i * 18, 30 + team * 0, 6, 0, Math.PI * 2);
      ctx.fillStyle = thrown ? 'rgba(255,255,255,0.18)' : TEAMS[team].color;
      if (team === 0) ctx.fill();
    }
  }

  // Commentary strip along the bottom.
  if (g.message) {
    ctx.fillStyle = 'rgba(10,21,36,0.72)';
    const w = Math.min(v.w - 24, 620);
    roundRect(ctx, (v.w - w) / 2, v.h - 46, w, 34, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(g.message, v.w / 2, v.h - 24);
  }

  if (g.phase === 'charge') drawPower(ctx, v, g);
  ctx.restore();
}

function drawPower(ctx, v, g) {
  const w = Math.min(420, v.w * 0.55);
  const x0 = (v.w - w) / 2;
  const y0 = v.h - 92;
  ctx.fillStyle = 'rgba(10,21,36,0.72)';
  roundRect(ctx, x0 - 10, y0 - 24, w + 20, 52, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WEIGHT', x0, y0 - 8);
  ctx.textAlign = 'right';
  ctx.fillText(g.powerLabel || '', x0 + w, y0 - 8);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, x0, y0, w, 14, 7);
  ctx.fill();
  const grad = ctx.createLinearGradient(x0, 0, x0 + w, 0);
  grad.addColorStop(0, '#57c785');
  grad.addColorStop(0.65, '#f4c542');
  grad.addColorStop(1, '#e63946');
  ctx.fillStyle = grad;
  roundRect(ctx, x0, y0, Math.max(14, w * g.power), 14, 7);
  ctx.fill();
}

function drawTitle(ctx, v) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,17,30,0.55)';
  ctx.fillRect(0, 0, v.w, v.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${Math.min(64, v.w * 0.07)}px system-ui, sans-serif`;
  ctx.fillText('Button & Broom', v.w / 2, v.h * 0.34);
  ctx.font = '500 17px system-ui, sans-serif';
  ctx.fillStyle = '#dceef7';
  const lines = [
    'Four ends against Frostbyte, the house skip.',
    'Move to aim, Q / E for the handle, hold SPACE for weight, release to deliver.',
    'While your stone runs, hold SPACE to sweep it farther and straighter.',
    'Closest stone to the button scores. The loser of an end takes the hammer.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, v.w / 2, v.h * 0.34 + 42 + i * 26));
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillStyle = '#f4c542';
  ctx.fillText('Click or press SPACE to step onto the ice', v.w / 2, v.h * 0.34 + 42 + lines.length * 26 + 18);
  ctx.restore();
}

function drawEndCard(ctx, v, g) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,17,30,0.55)';
  ctx.fillRect(0, 0, v.w, v.h);
  const w = Math.min(460, v.w - 32);
  const h = 210;
  const x0 = (v.w - w) / 2;
  const y0 = (v.h - h) / 2;
  ctx.fillStyle = 'rgba(13,30,48,0.95)';
  roundRect(ctx, x0, y0, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(220,238,247,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText(g.cardTitle || '', v.w / 2, y0 + 58);
  ctx.font = '500 16px system-ui, sans-serif';
  ctx.fillStyle = '#dceef7';
  (g.cardLines || []).forEach((line, i) => {
    ctx.fillText(line, v.w / 2, y0 + 96 + i * 26);
  });
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillStyle = '#f4c542';
  ctx.fillText(g.phase === 'matchEnd' ? 'Click or press SPACE for a rematch' : 'Click or press SPACE for the next end', v.w / 2, y0 + h - 28);
  ctx.restore();
}
