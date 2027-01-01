// Frostbyte, the opposing skip.
//
// It reads the house the way a club skip does: if you hold shot stone it
// tries to remove it, if it is counting with stones to spare it guards the
// front, and otherwise it draws toward the button. Every plan is checked
// against the same physics preview the player sees, then given a human
// amount of error so no two ends play alike.
import { SHEET } from './config.js';
import { distToButton, houseStones, previewPath, speedForDistance } from './physics.js';

const AI_TEAM = 1;
const HUMAN_TEAM = 0;

// Pick the shot Frostbyte wants to play, before aiming it.
function chooseShot(stones, stonesLeft, rng) {
  const ranked = houseStones(stones);
  const yourBest = ranked.find((s) => s.team === HUMAN_TEAM);
  const aiBest = ranked.find((s) => s.team === AI_TEAM);
  const aiCounting = ranked.length > 0 && ranked[0].team === AI_TEAM;

  if (yourBest && (!aiBest || distToButton(yourBest) < distToButton(aiBest))) {
    // You hold shot: take it out, with weight to roll and stay in the house.
    return {
      kind: 'takeout',
      targetX: yourBest.x,
      targetY: yourBest.y,
      extraMetres: 2.8,
      error: 0.010,
    };
  }
  if (aiCounting && stonesLeft > 1) {
    // Protect the lead: a centre guard short of the house.
    return {
      kind: 'guard',
      targetX: (rng() - 0.5) * 0.45,
      targetY: SHEET.guardY + (rng() - 0.5) * 0.5,
      extraMetres: 0,
      error: 0.016,
    };
  }
  if (aiCounting && stonesLeft === 1) {
    // Last stone and counting: draw a second counter behind the guard.
    return {
      kind: 'draw',
      targetX: (rng() - 0.5) * 0.8,
      targetY: SHEET.teeY + 0.35 + (rng() - 0.5) * 0.4,
      extraMetres: 0,
      error: 0.018,
    };
  }
  // Open house or chasing: draw to the button, a touch heavy so it settles
  // in the rings rather than dying on the hog line side.
  return {
    kind: 'draw',
    targetX: (rng() - 0.5) * 0.65,
    targetY: SHEET.teeY + (rng() - 0.5) * 0.45,
    extraMetres: 0.15,
    error: 0.018,
  };
}

// Aim a plan: start wide of the target and let the curl bring the stone
// back, then refine the line once against the physics preview.
function aim(stones, plan, rng) {
  const curl = plan.targetX >= 0 ? 1 : -1;
  const distance = Math.hypot(plan.targetX, plan.targetY) + plan.extraMetres;
  let speed = speedForDistance(distance);
  let angle = Math.atan2(plan.targetX - curl * 0.55, plan.targetY);

  if (plan.kind !== 'takeout') {
    const seen = previewPath(stones, angle, speed, curl);
    const missX = plan.targetX - seen.rest.x;
    const missY = plan.targetY - seen.rest.y;
    angle += missX / Math.max(6, plan.targetY);
    speed *= 1 + missY / (2 * Math.max(6, plan.targetY));
  }

  // Human error: line error in radians, weight error as a fraction.
  angle += (rng() - 0.5) * 2 * plan.error;
  speed *= 1 + (rng() - 0.5) * 0.04;
  return { angle, speed, curl, kind: plan.kind };
}

export function planAiShot(stones, stonesLeft, rng = Math.random) {
  const live = stones.filter((s) => !s.removed);
  return aim(live, chooseShot(live, stonesLeft, rng), rng);
}

// The line Frostbyte announces before delivering, for the commentary strip.
export function describeShot(kind) {
  switch (kind) {
    case 'takeout': return 'Frostbyte calls the takeout';
    case 'guard': return 'Frostbyte puts up a guard';
    default: return 'Frostbyte draws to the house';
  }
}
