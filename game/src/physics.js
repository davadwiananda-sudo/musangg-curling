// Stone physics: sliding friction, curl from spin, sweeping, and stone-on-stone collisions.
import { SHEET, STONE_R, FRICTION, SWEEP_FRICTION, CURL } from './config.js';

export function makeStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, spin: 0, angle: 0, moving: false, removed: false, trail: [] };
}

export function launch(stone, angleRad, speed, curlDir) {
  stone.vx = Math.sin(angleRad) * speed;
  stone.vy = Math.cos(angleRad) * speed;
  stone.spin = curlDir; // +1 curls right, -1 curls left
  stone.moving = true;
}

// Speed needed to stop after travelling `distance` metres, before curl bends the line.
export function speedForDistance(distance, sweeping = false) {
  return Math.sqrt(2 * (sweeping ? SWEEP_FRICTION : FRICTION) * distance);
}

// Advance every moving stone by dt seconds. `sweep` is {active, side} for the delivered stone:
// sweeping cuts friction and nudges the stone toward the side being brushed.
export function stepStones(stones, dt, sweep, events) {
  for (const s of stones) {
    if (!s.moving || s.removed) continue;
    const speed = Math.hypot(s.vx, s.vy);
    if (speed < 0.02) { s.vx = s.vy = 0; s.moving = false; continue; }
    const swept = sweep.active && s === sweep.stone;
    const friction = swept ? SWEEP_FRICTION : FRICTION;
    // Curl grows as the stone slows: lateral acceleration perpendicular to travel.
    const curlAccel = CURL * s.spin * Math.min(1, 1.6 / (speed + 0.4));
    const px = s.vy / speed, py = -s.vx / speed;
    s.vx += px * curlAccel * dt;
    s.vy += py * curlAccel * dt;
    if (swept && sweep.side !== 0) s.vx += sweep.side * 0.05 * dt;
    const drop = Math.min(speed, friction * dt);
    s.vx -= (s.vx / speed) * drop;
    s.vy -= (s.vy / speed) * drop;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * 0.9;
    s.trail.push({ x: s.x, y: s.y });
    if (s.trail.length > 90) s.trail.shift();
    if (Math.abs(s.x) > SHEET.halfWidth + STONE_R || s.y > SHEET.backY + STONE_R || s.y < -1) {
      s.removed = true; s.moving = false; events.push({ type: 'out', stone: s });
    }
  }
  collide(stones, events);
}

// Equal-mass elastic collisions: stones swap the velocity component along the line of centres.
function collide(stones, events) {
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (a.removed || b.removed) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy), min = STONE_R * 2;
      if (dist === 0 || dist >= min) continue;
      const nx = dx / dist, ny = dy / dist, overlap = (min - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const restitution = 0.92;
      const impulse = rel * restitution;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      b.spin = a.spin * 0.4; a.spin *= 0.55;
      a.moving = b.moving = true;
      events.push({ type: 'hit', speed: rel, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    }
  }
}

export function anyMoving(stones) {
  return stones.some((s) => s.moving && !s.removed);
}

export function distToButton(s) {
  return Math.hypot(s.x, s.y - SHEET.teeY);
}

// Standard curling scoring: only the team with the closest stone scores, one point per
// stone inside the house that sits closer than the opponent's best.
export function scoreEnd(stones) {
  const inHouse = stones.filter((s) => !s.removed && distToButton(s) <= SHEET.houseR + STONE_R);
  if (!inHouse.length) return { team: -1, points: 0, counting: [] };
  inHouse.sort((a, b) => distToButton(a) - distToButton(b));
  const winner = inHouse[0].team;
  const counting = [];
  for (const s of inHouse) {
    if (s.team !== winner) break;
    counting.push(s);
  }
  return { team: winner, points: counting.length, counting };
}
