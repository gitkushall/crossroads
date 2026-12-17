// How the game feels. Change numbers here and reload.
export const DRIVE = {
  engine: 4.4,        // pull away, m/s²
  topSpeed: 36,       // m/s (130 km/h)
  reverseSpeed: 7,
  brake: 8.6, handbrake: 5, coast: .45,
  tyre: 8.8,          // sideways grip, m/s²; less in rain
  steer: .6,          // most the front wheels turn, radians
  steerSpeed: 2.3,    // how quickly the wheel follows the keys
  steerCalm: 11,      // m/s at which steering is half as sharp
};
export const WALK = { walk: 1.65, run: 3.7, turn: 10, radius: .27 };
export const LOOK = { mouse: .0023 };
export const HIT = { knockdown: 2.4 }; // car speed towards you (m/s) that knocks you over
export const START_MONEY = 60;
export const EDGE = 225;               // where the city ends
