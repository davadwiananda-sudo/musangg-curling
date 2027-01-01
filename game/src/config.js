// Sheet geometry in metres (real curling proportions, shortened run-up) and game tuning.
export const SHEET = {
  halfWidth: 2.375,          // sheet is 4.75 m wide
  hackY: 0,                  // delivery point
  hogY: 6.4,                 // hog line the stone must cross
  teeY: 17.37,               // centre of the house (the button)
  backY: 19.2,               // back line; stones past it are removed
  houseR: 1.83,              // 12-foot ring radius
  rings: [1.83, 1.22, 0.61, 0.15],
};
export const STONE_R = 0.145;
export const FRICTION = 0.32;        // m/s^2 deceleration on pebbled ice
export const SWEEP_FRICTION = 0.17; // sweeping warms the ice: the stone runs farther
export const CURL = 0.04;           // lateral acceleration from the handle (spin)
export const STONES_PER_END = 4;     // per team
export const ENDS = 4;
export const TEAMS = [
  { id: 'you', name: 'You', color: '#e33f4e', dark: '#8f1f2c' },
  { id: 'ai', name: 'Frostbyte', color: '#2f7fe0', dark: '#174a86' },
];
