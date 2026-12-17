import { ARM, rnd } from '../shared/layout.js';
import { cars, peds, shops, state } from '../shared/state.js';
import { visuals } from '../shared/visuals.js';
import { spawnPed, stepPeds } from './people/walking.js';
import { stepGame } from './player/player.js';
import { stepSignal } from './traffic/signals.js';
import { ringTarget } from './traffic/coast.js';
import { nextSpawn, rates, spawnCar, spawnOnLoop, stepCars } from './traffic/sim.js';

// ---------- population ----------
export function randomizeRates() { for (let k = 0; k < 4; k++) rates[k] = rnd(.05, .22); state.pedRate = rnd(.4, 1.2); }
export function clearAll() { for(const shop of shops) {shop.reserved=false;shop.customer=null;} for (const c of cars) visuals.removeCar(c); cars.length = 0; for (const p of peds) visuals.removePerson(p); peds.length = 0; }
export function populate() {
  for (let k = 0; k < 4; k++) {
    const dens = rates[k] * state.trafficMul;
    for (let s = 8; s < ARM - 22; s += rnd(6, 20) / Math.max(.15, dens * 3)) spawnCar(k, s);
    for (let s = ARM + 15; s < 2 * ARM - 15; s += rnd(10, 30) / Math.max(.15, dens * 3)) { const c = spawnCar(k, s, 'S'); if (c) c.counted = true; }
  }
  for (const r of [0, 1]) for (let i = 0, n = 0; i < 400 && n < ringTarget(r); i++) if (spawnOnLoop(r)) n++;
  for (let i = 0; i < crowd(); i++) spawnPed(true);
}
const pedNext = { t: 0 };
const crowd = () => Math.min(230, (45 + 75 * state.pedRate) * state.crowdMul); // how many people are out and about
function spawning(dt) {
  for (let k = 0; k < 4; k++) {
    nextSpawn[k] -= dt;
    if (nextSpawn[k] <= 0) {
      if (cars.length < 190 && spawnCar(k)) nextSpawn[k] = -Math.log(1 - Math.random()) / Math.max(.01, rates[k] * state.trafficMul) + .6;
      else nextSpawn[k] = .5;
    }
  }
  pedNext.t -= dt;
  if (pedNext.t <= 0) { if (peds.length < crowd()) spawnPed(false); pedNext.t = rnd(.2, .9); }
}
export function simStep(dt) { stepSignal(dt); spawning(dt); stepGame(dt); stepCars(dt); stepPeds(dt); state.blinkT += dt; }
