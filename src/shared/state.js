// Everything that changes while the game runs and is shared between files.
export const state = {
  ride: null,            // who we are looking through: { role, who, inside, ... }
  quality: 'high',       // graphics setting chosen by the player: 'low', 'medium' or 'high'
  shouters: [],          // drivers leaning out of their window to shout: people with seat { car } and yell { t, len }
  speed: 1, acc: 0,      // simulation speed, and time not yet simulated
  blinkT: 0,             // simulation clock
  grip: 1,               // 1 dry .. ~.8 in rain
  trafficMul: 1, crowdMul: 1, pedRate: .8,
  view: { from: 'point', eye: [0, 125, 0], at: [0, 0, 0], up: [0, 0, -1], fov: 0, near: 1 }, // where the camera is; gameplay writes it
  ears: { x: 0, z: 0, rx: 1, rz: 0 }, // where the camera ended up; graphics writes it
  impacts: [],           // crashes to show sparks and glass for: { t (blinkT), x, z, nx, nz, k strength }; only ever added to, trimmed by gameplay
  rider: null,           // the player's own person while driving: not in peds, but still drawn in the seat (person.seat)
  race: null,            // closed circuit and entrants, independent of the free-roam save
  player: null,          // the game in progress, or null when just watching
  hidden: null, envRT: null, thru: 0,
};
export const cars = [], peds = [], shops = [];
export const sky3 = { hour: 14, rain: 0, wantRain: 0, night: 0, shown: null };
