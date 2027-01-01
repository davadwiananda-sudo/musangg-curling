// Ice physics for Button & Broom: friction, handle curl, sweeping, collisions.
//
// A delivered stone starts fast and mostly straight; as it slows, the spin
// from the handle bends its line sideways, which is the whole art of curling.
// Sweeping warms the ice ahead of the stone, so it runs farther and straighter.
import {
  SHEET, STONE_R, FRICTION, SWEEP_FRICTION, CURL, RESTITUTION, STOP_SPEED,
} from './config.js';

export function makeStone(team, x, y) {
  return {
    team, x, y,
    vx: 0, vy: 0,
    spin: 0,          // +1 curls right, -1 curls left, 0 is a straight handle
    angle: 0,         // visual rotation of the handle
    moving: false,
    removed: false,
    trail: [],        // recent positions, drawn as a fading line on the ice
  };
}

export function launch(stone, angleRad, speed, curlDir) {
  stone.vx = Math.sin(angleRad) * speed;
  stone.vy = Math.cos(angleRad) * speed;
  stone.spin = curlDir;
  stone.moving = true;
  stone.trail.length = 0;
}

// The delivery speed that stops a stone after `distance` metres of clean ice.
export function speedForDistance(distance, sweeping = false) {
  const a = sweeping ? SWEEP_FRICTION : FRICTION;
  return Math.sqrt(2 * a * Math.max(0, distance));
}

// Where a stone thrown at `speed` would stop with no curl and no sweeping.
export function distanceForSpeed(speed) {
  return (speed * speed) / (2 * FRICTION);
}

// Advance all stones by dt. `sweep` describes the brush work on the delivered
// stone: {active, stone, side} where side -1/0/+1 is the brushed side.
export function stepStones(stones, dt, sweep, events) {
  for (const s of stones) {
    if (!s.moving || s.removed) continue;
    let speed = Math.hypot(s.vx, s.vy);
    if (speed < STOP_SPEED) {
      s.vx = 0; s.vy = 0; s.moving = false;
      continue;
    }
    const swept = Boolean(sweep && sweep.active && sweep.stone === s);
    const friction = swept ? SWEEP_FRICTION : FRICTION;

    // Curl: lateral acceleration across the direction of travel. It bites
    // harder as the stone slows, and sweeping holds the line straighter.
    const grip = Math.min(1, 1.7 / (speed + 0.35));
    const curlAccel = CURL * s.spin * grip * (swept ? 0.45 : 1);
    const acrossX = s.vy / speed;
    const acrossY = -s.vx / speed;
    s.vx += acrossX * curlAccel * dt;
    s.vy += acrossY * curlAccel * dt;

    // Brushing one side of the path nudges the stone toward that side.
    if (swept && sweep.side) s.vx += sweep.side * 0.06 * dt;

    // Friction takes speed off along the line of travel.
    speed = Math.hypot(s.vx, s.vy);
    const drop = Math.min(speed, friction * dt);
    s.vx -= (s.vx / speed) * drop;
    s.vy -= (s.vy / speed) * drop;

    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * 0.85;
    s.trail.push({ x: s.x, y: s.y });
    if (s.trail.length > 110) s.trail.shift();

    const offSheet =
      Math.abs(s.x) > SHEET.halfWidth + STONE_R ||
      s.y > SHEET.backY + STONE_R ||
      s.y < -1.2;
    if (offSheet) {
      s.removed = true;
      s.moving = false;
      events.push({ type: 'out', stone: s });
    }
  }
  collide(stones, events);
}

// Stones are equal masses: a hit swaps the velocity component along the line
// of centres, keeping RESTITUTION of it. A square hit stops the thrown stone
// dead and sends the target away; a thin hit deflects both.
function collide(stones, events) {
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i];
      const b = stones[j];
      if (a.removed || b.removed) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const touching = STONE_R * 2;
      if (dist === 0 || dist >= touching) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      const push = (touching - dist) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (closing <= 0) continue;
      const impulse = closing * RESTITUTION;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      // The hit steals most of the thrower's spin and gives the target some.
      b.spin = a.spin * 0.35;
      a.spin *= 0.5;
      a.moving = true;
      b.moving = true;
      events.push({
        type: 'hit',
        speed: closing,
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
      });
    }
  }
}

export function anyMoving(stones) {
  return stones.some((s) => s.moving && !s.removed);
}

export function distToButton(s) {
  return Math.hypot(s.x, s.y - SHEET.teeY);
}

// Stones that are still in play and touching the house, closest first.
export function houseStones(stones) {
  return stones
    .filter((s) => !s.removed && distToButton(s) <= SHEET.houseR + STONE_R)
    .sort((a, b) => distToButton(a) - distToButton(b));
}

// Curling scoring: only the team holding shot stone scores, one point for
// each of its stones in the house closer than the opponent's best.
export function scoreEnd(stones) {
  const ranked = houseStones(stones);
  if (!ranked.length) return { team: -1, points: 0, counting: [] };
  const winner = ranked[0].team;
  const counting = [];
  for (const s of ranked) {
    if (s.team !== winner) break;
    counting.push(s);
  }
  return { team: winner, points: counting.length, counting };
}

// Simulate a delivery on a copy of the ice and report where the thrown stone
// stops. The aim preview and the AI both plan with this, so what you see is
// what the ice does.
export function previewPath(stones, angleRad, speed, curlDir) {
  const ghost = makeStone(-1, 0, SHEET.hackY);
  launch(ghost, angleRad, speed, curlDir);
  const copies = stones
    .filter((s) => !s.removed)
    .map((s) => ({ ...s, trail: [] }));
  const field = [...copies, ghost];
  const points = [{ x: ghost.x, y: ghost.y }];
  const events = [];
  for (let t = 0; t < 30 && ghost.moving && !ghost.removed; t += 1 / 60) {
    stepStones(field, 1 / 60, null, events);
    if (points.length === 0 || Math.hypot(ghost.x - points[points.length - 1].x, ghost.y - points[points.length - 1].y) > 0.35) {
      points.push({ x: ghost.x, y: ghost.y });
    }
  }
  return { points, rest: { x: ghost.x, y: ghost.y }, removed: ghost.removed };
}
