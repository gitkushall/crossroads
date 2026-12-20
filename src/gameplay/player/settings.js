// How the game feels. Change numbers here and reload.
export const DRIVE = {
  engine: 4.4,        // pull away, m/s²
  topSpeed: 36,       // m/s (130 km/h)
  reverseSpeed: 7,
  brake: 8.6, handbrake: 5, coast: .45,
  tyre: 8.8,          // sideways grip, m/s²; less in rain
  steer: .6,          // most the front wheels turn, radians
  steerSpeed: 1.7,    // how quickly the wheel follows the keys
  gasSpeed: 4.5, brakeSpeed: 7, // how quickly a foot presses the pedal, per second
  front: 1,           // share of the engine's push on the front wheels: 1 front-, 0 rear-, .5 four-wheel drive
  nose: .58,          // share of the weight on the front wheels
  high: .55,          // height of the weight, in metres: how much moves to the front wheels under braking
  tail: 1.06,         // rear grip compared with the front: above 1 it pushes wide before it spins
  catch: .55,         // how much the wheel helps you catch a slide
  calm: 5,            // strength of the stability control
};
// How each car differs from the numbers above (1 = the same).
export const CARS = {
  hatch:  { engine: 1,    topSpeed: 1,    brake: 1,    tyre: 1.05, steerSpeed: 1.1 }, // nimble
  sedan:  { engine: 1.12, topSpeed: 1.12, brake: 1.02, tyre: 1,    steerSpeed: 1,   front: 0, nose: .9 },
  kestrel:{ engine: 1.48, topSpeed: 1.35, brake: 1.23, tyre: 1.14, steerSpeed: 1.1, front: 0, nose: .91 },
  vortex: { engine: 1.85, topSpeed: 1.58, brake: 1.4,  tyre: 1.24, steerSpeed: 1.2, front: .38, nose: .86, tail: 1.04, calm: 1.5 }, // wide rear tyres and strong stability control
  taxi:   { engine: 1.05, topSpeed: 1.05, brake: 1.02, tyre: 1,    steerSpeed: 1 },
  suv:    { engine: 1.02, topSpeed: 1,    brake: .95,  tyre: .9,   steerSpeed: .88, front: .5, nose: .93 }, // four-wheel drive
  pickup: { engine: .95,  topSpeed: .95,  brake: .9,   tyre: .84,  steerSpeed: .82, front: 0, nose: .95, tail: .97 }, // light at the back: slides first
  van:    { engine: .78,  topSpeed: .85,  brake: .88,  tyre: .82,  steerSpeed: .78, front: 0, nose: .9 }, // slow and heavy
  bike:   { engine: 1.6,  topSpeed: 1.2,  brake: .85,  tyre: 1.02, steer: .4, steerSpeed: .65, front: 0, nose: .88, tail: 1.15, calm: 3, high: .6 }, // light and quick: leans instead of rolling
};
export const WALK = { walk: 1.65, run: 5.2, turn: 10, radius: .27,
  speedUp: 8.5, slowDown: 13, // m/s²: a body has weight, it does not start or stop at once
  back: .65, side: .85 };     // walking backwards and sideways is slower
export const LOOK = { mouse: .0023 };
export const HIT = { knockdown: 2.4, thrown: 7 }; // m/s: a car coming at you that knocks you over; speed lost at once that throws you off the bike
export const START_MONEY = 60;
export { QUAY as EDGE } from '../../shared/island.js';               // where the city ends
export const DAMAGE = {
  from: 3.5,   // m/s: gentler bumps leave no mark
  maxLoss: .18,
  impactWindow: .35, // seconds to group contacts from one crash
  range: 17,   // m/s above that for the worst possible blow
  repair: 85,  // what mending a wreck costs
  tow: 25,
};
export const BIKE_PAINT = 0xff421f; // everybody owns a motorbike: ride it from the menu or from any garage
export const PRICES = { bike: 40, hatch: 45, taxi: 60, sedan: 75, van: 80, pickup: 90, suv: 110, kestrel: 1250, vortex: 4800 };
export const FUEL = {
  price: 3,    // dollars a gallon, at every station
  tank: { hatch: 8, taxi: 10, sedan: 10, van: 14, pickup: 14, suv: 13, bike: 4, kestrel: 12, vortex: 14 }, // gallons
  range: { hatch: 10, taxi: 9.5, sedan: 9, van: 7, pickup: 7.5, suv: 8, bike: 12, kestrel: 9, vortex: 8 },  // km on a full tank, driven gently
  hard: 1.35,  // foot on the pedal burns more
  coast: .5,   // rolling without it burns less
  idle: .02,   // gallons a minute with the engine running and the car still
  low: .2,     // warn below this share of the tank
  rescue: 20, rescueGallons: 2, // roadside help when the tank is empty
};
