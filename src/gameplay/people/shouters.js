// Drivers who lean out of their window to shout at you, then sit back and drive on.
// Traffic cars have nobody drawn inside; for a shout we seat a driver, let them lean out, and take them away again.
import { pick, rnd } from '../../shared/layout.js';
import { EYES } from '../../shared/looks.js';
import { cabinOf } from '../../shared/cabinSpots.js';
import { cars, state } from '../../shared/state.js';
import { visuals } from '../../shared/visuals.js';
import { walkingStyle } from './gait.js';

const OUT = .35, BACK = .45; // seconds to lean out and to sit back
export const driverOf = c => { // who drives this car: decided once, the same every time it shouts
  if (!c.driver) { const n = Math.abs(Math.round(c.id * 7919)) % 1000; c.driver = { fem: n % 2 === 0, age: n % 7 === 0 ? 'old' : 'adult', seed: n / 10 }; }
  return c.driver;
};
export function leanOut(c, len = 2.4) { // true when someone leans out; buses and lorries just use the horn
  if (!c.m || !cabinOf(c.type) || c.service) return false;
  const old = state.shouters.find(p => p.seat.car === c); if (old) { old.yell.len = Math.max(old.yell.len, old.yell.t + len); return true; }
  const d = driverOf(c), p = { age: d.age, fem: d.fem, eye: pick(EYES), seed: d.seed, size: rnd(.95, 1.05), speed: 0, lean: 0, phase: 0, crossing: false, crossArm: -1, react: 1,
    i: 0, wp: [{ x: c.cx, z: c.cz, visit: true }], x: c.cx, z: c.cz, vx: 0, vz: 0, h: c.h, face: c.h, still: true, phone: false, phoneLift: 0, motion: 0,
    seat: { car: c, u: 1, reach: 0, grab: 'in', wheel: false }, yell: { t: 0, len } };
  visuals.addPerson(p); walkingStyle(p); p.motion = 0; state.shouters.push(p); return true;
}
export const leaning = p => { const y = p.yell; return Math.max(0, Math.min(1, y.t / OUT, (y.len + BACK - y.t) / BACK)); }; // 0 seated .. 1 head out of the window
export const leanOf = c => { const p = state.shouters.find(q => q.seat.car === c); return p ? leaning(p) : 0; };
export function stepShouters(dt) {
  for (let i = state.shouters.length - 1; i >= 0; i--) {
    const p = state.shouters[i], c = p.seat.car; p.yell.t += dt;
    if (p.yell.t > p.yell.len + BACK || !cars.includes(c)) { visuals.removePerson(p); state.shouters.splice(i, 1); continue; }
    p.x = c.cx; p.z = c.cz; p.h = p.face = c.h; // the pose itself is drawn relative to the car
  }
}
export function clearShouters() { for (const p of state.shouters) visuals.removePerson(p); state.shouters.length = 0; }
