import { state, cars, peds } from '../state.js';
import { clamp, PI, rnd, pick } from '../core/layout.js';
import { EYES, makePedMesh } from '../people/model.js';
import { walkingStyle } from '../people/gait.js';
import { on } from './input.js';
import { touching, indoors } from './collide.js';
import { WALK, HIT } from './settings.js';
import { shout } from './talk.js';

// Someone who is moved by code instead of following a route.
export function person(o, x, z, h) {
  const p = Object.assign({ age: 'adult', fem: Math.random() < .5, eye: pick(EYES), seed: rnd(0, 100), size: 1, speed: 1.6, lean: .02, phase: 0, crossing: false, crossArm: -1, react: 1,
    i: 0, wp: [{ x: 0, z: 0, visit: true }], x, z, vx: 0, vz: 0, h, face: h, still: true }, o);
  makePedMesh(p); walkingStyle(p); p.phone = false; p.phoneLift = 0; peds.push(p); return p;
}
export function stepPlayer(p, dt, hitBy) {
  const R = state.ride, dir = R && R.look != null ? R.look : p.h;
  let f = +on('up') - +on('down'), s = +on('right') - +on('left'); const busy = p.down || state.player.shopping;
  const len = busy ? 0 : Math.hypot(f, s), sp = len ? (on('run') ? WALK.run : WALK.walk) / len : 0;
  const tx = (Math.cos(dir) * f - Math.sin(dir) * s) * sp, tz = (Math.sin(dir) * f + Math.cos(dir) * s) * sp, k = Math.min(1, dt * WALK.turn);
  if (p.down) { const v = Math.hypot(p.vx, p.vz), s = v > 0 ? Math.max(0, v - 7.5 * dt) / v : 0; p.vx *= s; p.vz *= s; } // sliding to a stop
  else { p.vx += (tx - p.vx) * k; p.vz += (tz - p.vz) * k; }
  p.x += p.vx * dt; p.z += p.vz * dt;
  p.still = !len; p.speed = on('run') ? WALK.run * .8 : 1.6; p.lean = clamp(Math.hypot(p.vx, p.vz) - 2, 0, 1) * .12;
  if (R && R.inside) p.face = dir;
  if (p.down ? Math.hypot(p.vx, p.vz) > .05 : !indoors(p)) for (let n = 0; n < 2; n++) touching(p.x, p.z, WALK.radius, (x, z, d, o) => {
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
export const dropPerson = p => { const i = peds.indexOf(p); if (i >= 0) peds.splice(i, 1); p.m.grp.parent && p.m.grp.parent.remove(p.m.grp); p.m.grp.geometry.dispose(); p.m.grp.skeleton.dispose(); };
export const gone = c => { const i = cars.indexOf(c); if (i >= 0) cars.splice(i, 1); c.m.grp.parent && c.m.grp.parent.remove(c.m.grp); };
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), QUARTER = PI / 2;
