// Everything that changes while the game runs and is shared between files.
export const state = {
  ride: null,            // who we are looking through: { role, who, inside, ... }
  speed: 1, acc: 0,      // simulation speed, and time not yet simulated
  blinkT: 0,             // simulation clock
  grip: 1,               // 1 dry .. ~.8 in rain
  trafficMul: 1, crowdMul: 1, pedRate: .8,
  player: null,          // the game in progress, or null when just watching
  hidden: null, envRT: null, thru: 0,
};
export const cars = [], peds = [], shops = [];
export const sky3 = { hour: 14, rain: 0, wantRain: 0, night: 0, shown: null };
