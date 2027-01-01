// Button & Broom — match flow, input, sound.
//
// Four ends, four stones a team, alternating deliveries. The team without
// the hammer throws first; the loser of an end takes the hammer for the
// next. You aim with the mouse, choose the handle with Q/E, charge weight
// with SPACE, then sweep your own stone home with SPACE held down.
import { SHEET, STONES_PER_END, ENDS, TEAMS, POWER } from './config.js';
import {
  makeStone, launch, stepStones, anyMoving, scoreEnd, previewPath,
  speedForDistance, distToButton,
} from './physics.js';
import { planAiShot, describeShot } from './ai.js';
import { makeView, draw, toScreen } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

// A seeded generator keeps Frostbyte's error reproducible for screenshots
// and tests: ?seed=7 plays the same match every load.
const params = new URLSearchParams(location.search);
let seed = Number(params.get('seed') || 7) >>> 0;
function rng() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}

const g = {
  phase: 'title',           // title | aim | charge | running | endScore | matchEnd
  stones: [],
  end: 1,
  score: [0, 0],
  thrown: [0, 0],
  turn: 0,                  // whose delivery is next: 0 you, 1 Frostbyte
  hammer: 0,                // who throws last this end
  time: 0,
  message: '',
  cardTitle: '',
  cardLines: [],
  aim: { angle: 0, curl: 1 },
  preview: null,
  power: 0,
  powerLabel: '',
  sweep: { active: false, side: 0, stone: null },
  aiTimer: 0,
  settleTimer: 0,
  delivered: null,          // the stone currently running, for hog-line rules
  mouse: { x: 0, y: 0 },
};

let view = makeView(canvas.width, canvas.height);

function resize() {
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.floor(window.innerWidth * ratio);
  canvas.height = Math.floor(window.innerHeight * ratio);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  view = makeView(canvas.width, canvas.height);
}
window.addEventListener('resize', resize);
resize();

// --- Sound: tiny synthesized rink noises, no audio files. ---
let audio = null;
function ensureAudio() {
  if (!audio) {
    try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch { audio = null; }
  }
  if (audio && audio.state === 'suspended') audio.resume();
}
function tone(freq, seconds, gainValue, type = 'sine') {
  if (!audio) return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(gainValue, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + seconds);
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + seconds);
}
function clack(strength) {
  // Granite on granite: a short filtered knock.
  tone(180 + strength * 260, 0.09, Math.min(0.25, 0.05 + strength * 0.12), 'triangle');
  tone(720 + strength * 500, 0.04, Math.min(0.12, strength * 0.05), 'square');
}
function cheer() {
  [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.35, 0.08), i * 110));
}

// --- Match setup ---
function startMatch() {
  g.end = 1;
  g.score = [0, 0];
  g.hammer = rng() < 0.5 ? 0 : 1;
  startEnd();
}

function startEnd() {
  g.stones = [];
  g.thrown = [0, 0];
  g.turn = 1 - g.hammer;   // the hammer throws last, so the other team leads
  g.delivered = null;
  g.sweep = { active: false, side: 0, stone: null };
  say(`End ${g.end}. ${g.hammer === 0 ? 'You hold the hammer.' : 'Frostbyte holds the hammer.'}`);
  nextTurn();
}

function say(text) {
  g.message = text;
  if (statusEl) statusEl.textContent = text;
}

function stonesLeft(team) {
  return STONES_PER_END - g.thrown[team];
}

function nextTurn() {
  if (g.thrown[0] >= STONES_PER_END && g.thrown[1] >= STONES_PER_END) {
    finishEnd();
    return;
  }
  if (g.turn === 0) {
    g.phase = 'aim';
    g.power = 0;
    updatePreview(speedForDistance(SHEET.teeY));
    say(stonesLeft(0) === 1 && g.hammer === 0
      ? 'Last stone, hammer in hand. Make it count.'
      : 'Aim with the mouse. Q / E sets the handle, hold SPACE for weight.');
  } else {
    g.phase = 'aiWait';
    g.aiTimer = 0.9;
    say('Frostbyte studies the house…');
  }
}

function updatePreview(speed) {
  g.preview = previewPath(g.stones, g.aim.angle, speed, g.aim.curl);
}

// --- Deliveries ---
function deliver(team, angle, speed, curl) {
  const stone = makeStone(team, 0, SHEET.hackY);
  launch(stone, angle, speed, curl);
  g.stones.push(stone);
  g.thrown[team] += 1;
  g.delivered = stone;
  g.sweep = { active: false, side: 0, stone: team === 0 ? stone : null };
  g.phase = 'running';
  g.settleTimer = 0;
  tone(320, 0.12, 0.04, 'sine');
}

function deliverAi() {
  const plan = planAiShot(g.stones, stonesLeft(1), rng);
  say(`${describeShot(plan.kind)}.`);
  deliver(1, plan.angle, plan.speed, plan.curl);
}

// Hog-line rule: a stone that stops short of fully crossing the far hog
// line, without touching another stone, is removed from play.
function applyHogRule(stone) {
  if (!stone || stone.removed) return false;
  const touched = g.stones.some(
    (s) => s !== stone && !s.removed &&
      Math.hypot(s.x - stone.x, s.y - stone.y) < 0.32,
  );
  if (stone.y < SHEET.hogY && !touched) {
    stone.removed = true;
    say('Short of the hog line — that stone comes off.');
    return true;
  }
  return false;
}

function finishEnd() {
  const result = scoreEnd(g.stones);
  if (result.team >= 0) g.score[result.team] += result.points;
  const lastEnd = g.end >= ENDS;
  const tied = g.score[0] === g.score[1];

  if (result.team === -1) {
    g.cardTitle = 'Blank end';
    g.cardLines = ['No stone in the house. Nobody scores.'];
    // A blank end keeps the hammer where it is.
  } else {
    const who = result.team === 0 ? 'You score' : 'Frostbyte scores';
    g.cardTitle = `${who} ${result.points}`;
    g.cardLines = [
      `Shot stone sat ${(distToButton(result.counting[0]) * 100).toFixed(0)} cm from the button.`,
    ];
    if (result.team === 0) cheer();
    g.hammer = 1 - result.team;   // loser of the end takes the hammer
  }
  g.cardLines.push(`Score — You ${g.score[0]} · Frostbyte ${g.score[1]}`);

  if (lastEnd && !tied) {
    g.phase = 'matchEnd';
    g.cardTitle = g.score[0] > g.score[1] ? 'You win the match!' : 'Frostbyte wins';
    g.cardLines.push(g.score[0] > g.score[1]
      ? 'The button is yours. The broom rests.'
      : 'The house skip defends the ice. Run it back?');
    if (g.score[0] > g.score[1]) cheer();
  } else {
    if (lastEnd && tied) {
      g.cardLines.push('All square — one extra end decides it.');
    }
    g.phase = 'endScore';
  }
  say(g.cardTitle);
}

// --- Input ---
function aimFromMouse() {
  const [hackX, hackY] = toScreen(view, 0, SHEET.hackY);
  const dx = g.mouse.x - hackX;
  const dy = g.mouse.y - hackY;
  // Screen x runs down the sheet, screen y across it.
  g.aim.angle = Math.atan2(dy, Math.max(40, dx));
  g.aim.angle = Math.max(-0.16, Math.min(0.16, g.aim.angle));
}

canvas.addEventListener('mousemove', (event) => {
  const rect = canvas.getBoundingClientRect();
  const ratio = canvas.width / rect.width;
  g.mouse.x = (event.clientX - rect.left) * ratio;
  g.mouse.y = (event.clientY - rect.top) * ratio;
  if (g.phase === 'aim') {
    aimFromMouse();
    updatePreview(speedForDistance(SHEET.teeY));
  }
  if (g.phase === 'running' && g.sweep.stone) {
    const [, stoneScreenY] = toScreen(view, g.sweep.stone.x, g.sweep.stone.y);
    g.sweep.side = Math.sign(g.mouse.y - stoneScreenY);
  }
});

function pressAction() {
  ensureAudio();
  if (g.phase === 'title') { startMatch(); return; }
  if (g.phase === 'endScore') { g.end += 1; startEnd(); return; }
  if (g.phase === 'matchEnd') { startMatch(); return; }
  if (g.phase === 'aim') {
    g.phase = 'charge';
    g.power = 0;
    g.chargeDir = 1;
    return;
  }
  if (g.phase === 'running' && g.sweep.stone && !g.sweep.stone.removed) {
    g.sweep.active = true;
    say('Sweep! Sweep!');
  }
}

function releaseAction() {
  if (g.phase === 'charge') {
    const speed = POWER.min + (POWER.max - POWER.min) * g.power;
    say(g.power > 0.82 ? 'Heavy weight — takeout speed!' : 'Stone away. Hold SPACE to sweep.');
    deliver(0, g.aim.angle, speed, g.aim.curl);
    return;
  }
  if (g.phase === 'running') g.sweep.active = false;
}

canvas.addEventListener('mousedown', pressAction);
window.addEventListener('mouseup', releaseAction);
canvas.addEventListener('touchstart', (e) => { e.preventDefault(); pressAction(); }, { passive: false });
window.addEventListener('touchend', releaseAction);

window.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  const key = event.key.toLowerCase();
  if (key === ' ') { event.preventDefault(); pressAction(); }
  if (key === 'q' || key === 'e') {
    g.aim.curl = key === 'q' ? -1 : 1;
    if (g.phase === 'aim') {
      updatePreview(speedForDistance(SHEET.teeY));
      say(g.aim.curl > 0 ? 'In-turn: the stone will curl right.' : 'Out-turn: the stone will curl left.');
    }
  }
  if (key === 'arrowleft' || key === 'arrowright') {
    g.aim.angle += key === 'arrowleft' ? -0.004 : 0.004;
    if (g.phase === 'aim') updatePreview(speedForDistance(SHEET.teeY));
  }
});
window.addEventListener('keyup', (event) => {
  if (event.key === ' ') releaseAction();
});

// --- Main loop ---
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  g.time += dt;
  update(dt);
  draw(ctx, view, g);
  requestAnimationFrame(frame);
}

function update(dt) {
  if (g.phase === 'charge') {
    g.power += (dt / POWER.chargeSeconds) * g.chargeDir;
    if (g.power >= 1) { g.power = 1; g.chargeDir = -1; }
    if (g.power <= 0) { g.power = 0; g.chargeDir = 1; }
    const speed = POWER.min + (POWER.max - POWER.min) * g.power;
    g.powerLabel = powerWord(g.power);
    updatePreview(speed);
  }

  if (g.phase === 'aiWait') {
    g.aiTimer -= dt;
    if (g.aiTimer <= 0) deliverAi();
  }

  if (g.phase === 'running') {
    const events = [];
    // Sub-step so fast takeouts cannot tunnel through a stone.
    const steps = 4;
    for (let i = 0; i < steps; i++) {
      stepStones(g.stones, dt / steps, g.sweep, events);
    }
    for (const event of events) {
      if (event.type === 'hit') clack(event.speed);
      if (event.type === 'out') say('Through the house and out the back.');
    }
    if (!anyMoving(g.stones)) {
      g.settleTimer += dt;
      if (g.settleTimer > 0.45) {
        applyHogRule(g.delivered);
        g.sweep.active = false;
        g.turn = 1 - g.turn;
        announceStanding();
        nextTurn();
      }
    } else {
      g.settleTimer = 0;
    }
  }
}

function powerWord(power) {
  if (power < 0.3) return 'guard weight';
  if (power < 0.55) return 'draw weight';
  if (power < 0.75) return 'firm draw';
  if (power < 0.9) return 'takeout weight';
  return 'peel weight';
}

function announceStanding() {
  const standing = scoreEnd(g.stones);
  if (standing.team === 0) say(`You sit ${standing.points}. ${TEAMS[1].name} to play.`);
  else if (standing.team === 1) say(`Frostbyte sits ${standing.points}. Your stone.`);
}

// A staged house for screenshots and the dossier: ?demo=1.
if (params.get('demo')) {
  g.phase = 'aim';
  g.end = 3;
  g.score = [2, 3];
  g.thrown = [2, 3];
  g.hammer = 0;
  const staged = [
    [0, 0.18, SHEET.teeY + 0.12],
    [1, -0.42, SHEET.teeY - 0.3],
    [0, 0.05, SHEET.guardY],
    [1, 0.72, SHEET.teeY + 0.55],
    [0, -0.85, SHEET.teeY + 0.4],
  ];
  g.stones = staged.map(([team, x, y]) => makeStone(team, x, y));
  updatePreview(speedForDistance(SHEET.teeY));
  say('End 3. You sit one, hammer still to come.');
}

requestAnimationFrame(frame);
