import { PI, clamp, pick, rnd } from '../../shared/layout.js';
import { EYES } from '../../shared/looks.js';
import { cars, peds, state } from '../../shared/state.js';
import { visuals } from '../../shared/visuals.js';
import { walkingStyle } from '../people/gait.js';
import { indoors, touching } from './collide.js';
import { on, stick } from './input.js';
import { HIT, WALK } from './settings.js';
import { shout } from '../ui/talk.js';

// Someone who is moved by code instead of following a route.
export function person(o, x, z, h) {
  const p = Object.assign({ age: 'adult', fem: Math.random() < .5, eye: pick(EYES), seed: rnd(0, 100), size: 1, speed: 1.6, lean: .02, phase: 0, crossing: false, crossArm: -1, react: 1,
    i: 0, wp: [{ x: 0, z: 0, visit: true }], x, z, vx: 0, vz: 0, h, face: h, still: true }, o);
  visuals.addPerson(p); walkingStyle(p); p.phone = false; p.phoneLift = 0; peds.push(p); return p;
}
export function stepPlayer(p, dt, hitBy) {
  const R = state.ride, dir = R && R.look != null ? R.look : p.h;
  let f = +on('up') - +on('down'), s = +on('right') - +on('left'), push = 1; if (stick.on) { f = stick.y; s = stick.x; push = Math.min(1, Math.hypot(f, s)); } // a thumb: how far it is pushed sets the pace
  const run = on('run') || stick.on && push > .93, busy = p.down || state.player.shopping || visuals.mapOpen();
  const len = busy ? 0 : Math.hypot(f, s), facing = R && R.inside ? (f < -.3 * len ? WALK.back : Math.abs(f) < .3 * len ? WALK.side : 1) : 1, sp = len ? (run ? WALK.run : WALK.walk) * facing * Math.max(.35, push) / len : 0; // from outside you turn to face the way you go
  const tx = (Math.cos(dir) * f - Math.sin(dir) * s) * sp, tz = (Math.sin(dir) * f + Math.cos(dir) * s) * sp, k = Math.min(1, dt * WALK.turn);
  if (p.down) { const v = Math.hypot(p.vx, p.vz), s = v > 0 ? Math.max(0, v - 7.5 * dt) / v : 0; p.vx *= s; p.vz *= s; } // sliding to a stop
  else { const ax = (tx - p.vx) * k, az = (tz - p.vz) * k, a = Math.hypot(ax, az), most = (Math.hypot(tx, tz) > Math.hypot(p.vx, p.vz) ? WALK.speedUp : WALK.slowDown) * dt, q = a > most ? most / a : 1; p.vx += ax * q; p.vz += az * q; }
  p.x += p.vx * dt; p.z += p.vz * dt;
  p.still = !len; p.speed = run ? WALK.run * .8 : 1.6; p.lean = .02;
  if (R && R.inside) p.face = dir;
  if (p.down || !indoors(p)) for (let n = 0; n < 2; n++) touching(p.x, p.z, WALK.radius, (x, z, d, o) => {
    if (o && o.pts) { // a moving car
      const push = (Math.cos(o.h) * x + Math.sin(o.h) * z) * o.v;
      if (push > HIT.knockdown && !o.siren && !p.down) { hitBy(o, push, x, z); return; }
      if (push > .4 && !o.free && !p.down) shout(o, 'close');
    }
    p.x += x * d; p.z += z * d; const into = p.vx * x + p.vz * z; if (into < 0) { p.vx -= x * into; p.vz -= z * into; }
  });
}
export function scripted(p, dt) { // police and medics: walk to p.to and wait there
  if (p.via && p.via.length) { const v = p.via[0]; if (Math.hypot(v.x - p.x, v.z - p.z) < .7 || (p.viaT = (p.viaT || 0) + dt) > 7) { p.via.shift(); p.viaT = 0; } else { go(p, v, dt); p.there = false; return; } }
  go(p, p.to, dt); if (p.still && p.watch) p.face = Math.atan2(p.watch.z - p.z, p.watch.x - p.x); p.there = p.still;
}
function go(p, to, dt) {
  const dx = to ? to.x - p.x : 0, dz = to ? to.z - p.z : 0, d = Math.hypot(dx, dz), far = d > .3, sp = far ? Math.min(p.pace || 2, d * 2) : 0;
  const k = Math.min(1, dt * 6); p.vx += ((far ? dx / d * sp : 0) - p.vx) * k; p.vz += ((far ? dz / d * sp : 0) - p.vz) * k;
  p.x += p.vx * dt; p.z += p.vz * dt; p.still = !far;
}
export const dropPerson = p => { const i = peds.indexOf(p); if (i >= 0) peds.splice(i, 1); visuals.removePerson(p); };
export const gone = c => { const i = cars.indexOf(c); if (i >= 0) cars.splice(i, 1); visuals.removeCar(c); };
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), QUARTER = PI / 2;
