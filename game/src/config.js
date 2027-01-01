// Button & Broom tuning: sheet geometry in metres, match shape, ice physics.
// The run-up is shortened from a real sheet so a delivery takes seconds, not
// half a minute, but the house, rings and stone keep real proportions.
export const SHEET = {
  halfWidth: 2.375,     // a curling sheet is 4.75 m wide
  hackY: 0,             // where the stone is delivered from
  hogY: 6.4,            // far hog line: a stone must fully cross it
  teeY: 17.37,          // centre of the house, the button
  backY: 19.2,          // back line: stones sliding past it are removed
  houseR: 1.83,         // 12-foot ring
  rings: [1.83, 1.22, 0.61, 0.15],
  guardY: 13.9,         // a good guard sits about here, short of the house
};
export const STONE_R = 0.145;          // granite stone radius
export const FRICTION = 0.32;          // deceleration on pebbled ice, m/s^2
export const SWEEP_FRICTION = 0.17;    // sweeping warms ice, stone runs on
export const CURL = 0.03;              // lateral pull from the handle spin
export const RESTITUTION = 0.94;       // stone-on-stone energy kept
export const STOP_SPEED = 0.015;       // below this a stone is at rest
export const STONES_PER_END = 4;       // per team, alternating deliveries
export const ENDS = 4;                 // a short match, about five minutes
export const TEAMS = [
  { id: 'you', name: 'You', color: '#e63946', dark: '#8f1f2c', light: '#ffb3ba' },
  { id: 'ai', name: 'Frostbyte', color: '#2f7fe0', dark: '#174a86', light: '#bcd9ff' },
];
// Delivery speeds the power meter spans, slowest draw to hardest takeout.
export const POWER = { min: 2.2, max: 5.6, chargeSeconds: 1.6 };
