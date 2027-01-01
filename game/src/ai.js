// Frostbyte, the opposing skip: draws to the button, guards a lead, or takes out your best stone.
import { SHEET, STONE_R } from './config.js';
import { distToButton, scoreEnd, speedForDistance } from './physics.js';

// Returns {angle, speed, curl} for the AI's delivery, with human-like error.
export function planAiShot(stones, stonesLeft, rng) {
  const live = stones.filter((s) => !s.removed);
  const yours = live.filter((s) => s.team === 0).sort((a, b) => distToButton(a) - distToButton(b));
  const standing = scoreEnd(live);
  let targetX = 0, targetY = SHEET.teeY, extra = 0, kind = 'draw';
  if (yours.length && distToButton(yours[0]) < SHEET.houseR && standing.team === 0) {
    // Takeout: hit your counting stone hard enough to remove it and stay.
    targetX = yours[0].x; targetY = yours[0].y; extra = 2.6; kind = 'takeout';
  } else if (standing.team === 1 && stonesLeft > 1) {
    // Guard: park a stone on the centre line in front of the house.
    targetX = (rng() - 0.5) * 0.5; targetY = SHEET.teeY - SHEET.houseR - 1.1; kind = 'guard';
  } else {
    // Draw: finish a little past the button, offset from stones already there.
    targetX = (rng() - 0.5) * 0.7; targetY = SHEET.teeY + (rng() - 0.5) * 0.5;
  }
  const curl = targetX >= 0 ? 1 : -1;
  // Aim wide of the target; curl brings the stone back. Error grows on takeouts.
  const aimX = targetX - curl * 0.55;
  const angle = Math.atan2(aimX, targetY) + (rng() - 0.5) * (kind === 'takeout' ? 0.012 : 0.02);
  const distance = Math.hypot(targetX, targetY) + extra;
  const speed = speedForDistance(distance) * (1 + (rng() - 0.5) * 0.045);
  return { angle, speed, curl, kind };
}

export { STONE_R };
