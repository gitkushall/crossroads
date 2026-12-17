import { stepGame } from './player.js';
import { state, shops, cars, peds } from '../state.js';
import { rnd, ARM } from '../core/layout.js';
import { scene } from '../core/renderer.js';
import { stepSignal } from '../traffic/signals.js';
import { rates, spawnCar, nextSpawn, stepCars } from '../traffic/sim.js';
import { spawnPed, stepPeds } from '../people/walking.js';

// ---------- population ----------
export function randomizeRates() { for (let k = 0; k < 4; k++) rates[k] = rnd(.05, .22); state.pedRate = rnd(.4, 1.2); }
export function clearAll() { for(const shop of shops) {shop.reserved=false;shop.customer=null;} for (const c of cars) scene.remove(c.m.grp); cars.length = 0; for (const p of peds) { scene.remove(p.m.grp); p.m.grp.geometry.dispose(); p.m.grp.skeleton.dispose(); } peds.length = 0; }
export function populate() {
  for (let k = 0; k < 4; k++) {
    const dens = rates[k] * state.trafficMul;
    for (let s = 8; s < ARM - 22; s += rnd(6, 20) / Math.max(.15, dens * 3)) spawnCar(k, s);
    for (let s = ARM + 15; s < 2 * ARM - 15; s += rnd(10, 30) / Math.max(.15, dens * 3)) { const c = spawnCar(k, s, 'S'); if (c) c.counted = true; }
  }
  const np = Math.round(rnd(35, 85) * state.crowdMul);
  for (let i = 0; i < np; i++) spawnPed(true);
}
const pedNext = { t: 0 };
function spawning(dt) {
  for (let k = 0; k < 4; k++) {
    nextSpawn[k] -= dt;
    if (nextSpawn[k] <= 0) {
      if (cars.length < 190 && spawnCar(k)) nextSpawn[k] = -Math.log(1 - Math.random()) / Math.max(.01, rates[k] * state.trafficMul) + .6;
      else nextSpawn[k] = .5;
    }
  }
  pedNext.t -= dt;
  if (pedNext.t <= 0) { if (peds.length < 230) spawnPed(false); pedNext.t = -Math.log(1 - Math.random()) / Math.max(.02, state.pedRate * state.crowdMul); }
}
export function simStep(dt) { stepSignal(dt); spawning(dt); stepGame(dt); stepCars(dt); stepPeds(dt); state.blinkT += dt; }
