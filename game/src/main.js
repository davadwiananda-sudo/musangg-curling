// Button & Broom: a complete curling match — 4 ends, 4 stones each, hammer, sweeping, AI skip.
import { SHEET, STONES_PER_END, ENDS, TEAMS } from './config.js';
import { makeStone, launch, stepStones, anyMoving, scoreEnd, speedForDistance } from './physics.js';
import { planAiShot } from './ai.js';
import { makeView, draw, toScreen } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
let seed = Number(params.get('seed') || 7);
const rng = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

const g = {
  phase: 'title', stones: [], end: 1, score: [0, 0], thrown: [0, 0],
  turn: 0, hammer: 0, time: 0, message: '', cardTitle: '', cardLines: [],
  aim: { angle: 0, speed: speedForDistance(SHEET.teeY), curl: 1 },
  sweep: { active: false, side: 0, stone: null },
  charging: false, chargeDir: 1, aiTimer: 0, settleTimer: 0,
};
let view = makeView(innerWidth, innerHeight);
let mouse = { x: 0, y: 0, down: false };
let audio = null;

function say(text) { g.message = text; status.textContent = text; }

function newMatch() {
  g.score = [0, 0]; g.end = 1; g.hammer = rng() < 0.5 ? 0 : 1;
  startEnd();
}

function startEnd() {
  g.stones = []; g.thrown = [0, 0];
  g.turn = 1 - g.hammer; // hammer throws last
  g.phase = 'aim';
  resetAim();
  say(g.turn === 0
    ? `End ${g.end}: your stone. Aim with the mouse, hold to charge, release to throw.`
    : `End ${g.end}: Frostbyte has the first stone. You hold the hammer.`);
  if (g.turn === 1) g.aiTimer = 1.1;
}

function resetAim() {
  g.aim = { angle: 0, speed: speedForDistance(SHEET.teeY + 0.2), curl: 1 };
  g.charging = false;
}

function throwStone(team, angle, speed, curl) {
  const stone = makeStone(team, 0, 0);
  g.stones.push(stone);
  g.thrown[team]++;
  launch(stone, angle, speed, curl);
  g.sweep = { active: false, side: 0, stone };
  g.phase = 'sliding';
  g.settleTimer = 0;
  playTone(team === 0 ? 320 : 240, 0.12, 'sine', 0.05);
  say(team === 0 ? 'Away! Hold mouse or SPACE to sweep — sweeping makes it run farther.' : 'Frostbyte delivers…');
}

function nextTurn() {
  const total = g.thrown[0] + g.thrown[1];
  if (total >= STONES_PER_END * 2) return finishEnd();
  g.turn = 1 - g.turn;
  if (g.thrown[g.turn] >= STONES_PER_END) g.turn = 1 - g.turn;
  g.phase = 'aim';
  resetAim();
  const standing = scoreEnd(g.stones);
  const note = standing.points ? ` ${TEAMS[standing.team].name} counting ${standing.points}.` : '';
  say(g.turn === 0 ? `Your stone ${g.thrown[0] + 1} of ${STONES_PER_END}.${note}` : `Frostbyte to throw.${note}`);
  if (g.turn === 1) g.aiTimer = 1.0;
}

function finishEnd() {
  const result = scoreEnd(g.stones);
  if (result.team >= 0) {
    g.score[result.team] += result.points;
    g.hammer = 1 - result.team; // scored against? hammer passes to the team that did not score
  }
  const last = g.end >= ENDS;
  g.phase = last ? 'matchEnd' : 'endScore';
  g.cardTitle = last ? matchWinnerText() : `End ${g.end} complete`;
  g.cardLines = [
    result.points
      ? `${TEAMS[result.team].name} score${result.team === 0 ? '' : 's'} ${result.points} point${result.points > 1 ? 's' : ''}.`
      : 'Blank end — no stone in the house.',
    `Score: You ${g.score[0]} — ${g.score[1]} Frostbyte`,
    last ? 'Thanks for playing Button & Broom.' : `Hammer next end: ${g.hammer === 0 ? 'You' : 'Frostbyte'}`,
  ];
  say(g.cardTitle);
  playTone(523, 0.18, 'triangle', 0.06);
  setTimeout(() => playTone(659, 0.22, 'triangle', 0.06), 160);
}

function matchWinnerText() {
  if (g.score[0] > g.score[1]) return '🏆 You win the match!';
  if (g.score[1] > g.score[0]) return 'Frostbyte wins the match';
  return 'A tied match — honours even';
}

function update(dt) {
  g.time += dt;
  if (g.phase === 'aim' && g.turn === 1) {
    g.aiTimer -= dt;
    if (g.aiTimer <= 0) {
      const shot = planAiShot(g.stones, STONES_PER_END - g.thrown[1], rng);
      throwStone(1, shot.angle, shot.speed, shot.curl);
    }
  }
  if (g.phase === 'aim' && g.turn === 0 && g.charging) {
    g.aim.speed += g.chargeDir * dt * 1.5;
    if (g.aim.speed > 4.6) { g.aim.speed = 4.6; g.chargeDir = -1; }
    if (g.aim.speed < 1.2) { g.aim.speed = 1.2; g.chargeDir = 1; }
  }
  if (g.phase === 'sliding') {
    const delivered = g.sweep.stone;
    const playerStone = delivered && delivered.team === 0;
    g.sweep.active = Boolean(playerStone && (mouse.down || keys.has(' ')) && delivered.moving);
    if (g.sweep.active) {
      const [, stoneScreenY] = toScreen(view, delivered.x, delivered.y);
      g.sweep.side = Math.sign(mouse.y - stoneScreenY) || 0;
      if (Math.floor(g.time * 8) !== Math.floor((g.time - dt) * 8)) playNoise(0.05);
    }
    const events = [];
    stepStones(g.stones, dt, g.sweep, events);
    for (const e of events) {
      if (e.type === 'hit') playTone(180 + e.speed * 120, 0.08, 'square', 0.04);
      if (e.type === 'out') say('That stone is out of play.');
    }
    // Hog-line rule: a delivered stone that stops short of the hog line is removed.
    if (!anyMoving(g.stones)) {
      g.settleTimer += dt;
      if (g.settleTimer > 0.7) {
        if (delivered && !delivered.removed && delivered.y < SHEET.hogY) {
          delivered.removed = true;
          say('Short of the hog line — stone removed.');
        }
        g.sweep.active = false;
        nextTurn();
      }
    } else g.settleTimer = 0;
  }
}

// --- input -----------------------------------------------------------------
const keys = new Set();
function aimFromMouse() {
  if (g.phase !== 'aim' || g.turn !== 0) return;
  const [hx, hy] = toScreen(view, 0, 0);
  const dx = mouse.y - hy, dy = mouse.x - hx;
  if (dy > 20) g.aim.angle = Math.max(-0.16, Math.min(0.16, Math.atan2(dx, dy)));
}
canvas.addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; aimFromMouse(); });
canvas.addEventListener('pointerdown', (e) => {
  mouse.down = true; mouse.x = e.clientX; mouse.y = e.clientY; initAudio();
  if (g.phase === 'title') return newMatch();
  if (g.phase === 'endScore') { g.end++; return startEnd(); }
  if (g.phase === 'matchEnd') return newMatch();
  if (g.phase === 'aim' && g.turn === 0) { g.charging = true; g.chargeDir = 1; g.aim.speed = 1.2; }
});
addEventListener('pointerup', () => {
  mouse.down = false;
  if (g.phase === 'aim' && g.turn === 0 && g.charging) {
    g.charging = false;
    throwStone(0, g.aim.angle, g.aim.speed, g.aim.curl);
  }
});
addEventListener('keydown', (e) => {
  keys.add(e.key);
  initAudio();
  if (e.key === 'Enter') {
    if (g.phase === 'title' || g.phase === 'matchEnd') newMatch();
    else if (g.phase === 'endScore') { g.end++; startEnd(); }
  }
  if (g.phase !== 'aim' || g.turn !== 0) return;
  if (e.key === 'ArrowLeft') g.aim.angle -= 0.004;
  if (e.key === 'ArrowRight') g.aim.angle += 0.004;
  if (e.key === 'a' || e.key === 'A') g.aim.curl = -1;
  if (e.key === 'd' || e.key === 'D') g.aim.curl = 1;
  if (e.key === ' ' && !g.charging) { g.charging = true; g.chargeDir = 1; g.aim.speed = 1.2; e.preventDefault(); }
});
addEventListener('keyup', (e) => {
  keys.delete(e.key);
  if (e.key === ' ' && g.phase === 'aim' && g.turn === 0 && g.charging) {
    g.charging = false;
    throwStone(0, g.aim.angle, g.aim.speed, g.aim.curl);
  }
});
addEventListener('resize', () => { view = makeView(innerWidth, innerHeight); resizeCanvas(); });
function resizeCanvas() {
  const dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// --- tiny synth: stone rumble, hits, broom swishes (no audio files) --------
function initAudio() {
  if (!audio) { try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch { audio = null; } }
  if (audio && audio.state === 'suspended') audio.resume();
}
function playTone(freq, dur, type, gain) {
  if (!audio) return;
  const osc = audio.createOscillator(), amp = audio.createGain();
  osc.type = type; osc.frequency.value = freq;
  amp.gain.setValueAtTime(gain, audio.currentTime);
  amp.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
  osc.connect(amp).connect(audio.destination); osc.start(); osc.stop(audio.currentTime + dur);
}
function playNoise(dur) {
  if (!audio) return;
  const buffer = audio.createBuffer(1, audio.sampleRate * dur, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = audio.createBufferSource(); src.buffer = buffer;
  const amp = audio.createGain(); amp.gain.value = 0.03;
  src.connect(amp).connect(audio.destination); src.start();
}

// --- staged scenes for screenshots (?shot=start|play|end&seed=1) -----------
function stageShot(kind) {
  g.end = 2; g.score = [2, 1]; g.hammer = 0; g.thrown = [2, 2];
  const place = (team, x, y, angle) => {
    const s = makeStone(team, x, y); s.angle = angle; g.stones.push(s); return s;
  };
  place(1, 0.35, SHEET.teeY + 0.25, 0.6);
  place(0, -0.28, SHEET.teeY - 0.12, 2.1);
  place(0, 0.05, SHEET.teeY - 2.6, 1.2);   // guard
  place(1, -0.9, SHEET.teeY + 0.9, 2.8);
  if (kind === 'start') {
    g.phase = 'aim'; g.turn = 0; g.thrown = [2, 2];
    g.aim = { angle: -0.012, speed: speedForDistance(SHEET.teeY + 0.1), curl: 1 };
    say('Your stone. Aim with the mouse, hold to charge, release to throw.');
  } else if (kind === 'play') {
    const stone = place(0, -0.15, SHEET.teeY - 5.2, 0.4);
    stone.moving = true; stone.vy = 1.4; stone.spin = 1;
    for (let i = 0; i < 60; i++) stone.trail.push({ x: -0.15 + Math.sin(i / 9) * 0.05, y: SHEET.teeY - 8.4 + i * 0.055 });
    g.phase = 'sliding'; g.turn = 0; g.thrown = [3, 2];
    g.sweep = { active: true, side: 1, stone };
    g.time = 0.35;
    say('Away! Hold mouse or SPACE to sweep — sweeping makes it run farther.');
  } else {
    g.phase = 'endScore';
    g.cardTitle = 'End 2 complete';
    g.cardLines = ['You score 2 points.', 'Score: You 4 — 1 Frostbyte', 'Hammer next end: Frostbyte'];
    g.score = [4, 1];
    say('End 2 complete. You score 2 points.');
  }
}

resizeCanvas();
const shot = params.get('shot');
if (shot) stageShot(shot);
else say('Welcome to Button & Broom.');

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (!shot) update(dt);
  draw(ctx, view, g);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
