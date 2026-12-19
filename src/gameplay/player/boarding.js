// Walk to the driver's door, open it, sit down, pull it shut; and the same backwards.
// Writes car.door (0 shut .. 1 open) and person.seat { car, u (0 standing .. 1 seated), reach, grab }; graphics does the rest.
import { PI, smooth01 } from '../../shared/layout.js';
import { BIKE, cabinOf, toCar, toWorld } from '../../shared/cabinSpots.js';
import { clearView3 } from '../camera/ride.js';
import { stage } from '../camera/film.js';
import { door, latch } from '../sound/effects.js';
import { touching } from './collide.js';

let B = null;
export const boarding = () => B;
const onBike = c => c.type === 'bike';
const spots = c => { if (onBike(c)) return { I: { ex: BIKE.hip[0] }, by: BIKE.by, gap: BIKE.gap }; const I = cabinOf(c.type); return { I, by: [I.rear - .3, -(I.half + .42)], gap: [I.ex - .02, -(I.half + .36)] }; };
const free = (c, a, b, r = .22) => { let ok = true; const [x, z] = toWorld(c, a, b); touching(x, z, r, () => { ok = false; }, c); return ok; };
export function roomForDoor(c) { // nothing in the way of the door, or of someone standing beside it?
  if (onBike(c)) return free(c, ...BIKE.by); if (!cabinOf(c.type)) return false; const { I, by, gap } = spots(c), l = I.front - I.rear;
  return free(c, ...by) && free(c, ...gap) && free(c, I.front - l * .45, -(I.half + l * .9), .1);
}
function pathTo(c, me) { // round the car, never through it
  const { by } = spots(c), [a, b] = toCar(c, me.x, me.z), out = c.W / 2 + .45, end = c.L / 2 + .45; if (b < -c.W / 2) return [by];
  const round = s => [...(b > -out && Math.abs(a) < end ? [[s * end, Math.max(b, out)]] : []), [s * end, -out], by];
  const long = p => p.reduce((n, q, i) => { const o = i ? p[i - 1] : [a, b]; return n + Math.hypot(q[0] - o[0], q[1] - o[1]); }, 0);
  return [round(1), round(-1)].filter(p => p.every(q => free(c, ...q))).sort((p, q) => long(p) - long(q))[0] || null;
}
function shotOf(c) { // from behind, on the driver's side, so the open door hides nothing
  const { I } = spots(c), at = toWorld(c, I.ex + .1, -.75), eye = toWorld(c, I.ex - 1.75, -4.5), dx = at[0] - eye[0], dz = at[1] - eye[1], d = Math.hypot(dx, dz);
  const k = clearView3(at[0], at[1], Math.atan2(dz, dx), d) / d; return { eye: [at[0] - dx * k, 1.6, at[1] - dz * k], at: [at[0], .95, at[1]], fov: 46 };
}
function begin(P, into, on) {
  const me = P.me; B = { P, me, c: P.car, into, t: 0, rate: 1, walk: null, walked: 0, move: me.move, on, half: false }; me.move = () => {};
  me.vx = me.vz = 0; me.seat = { car: P.car, u: into ? 0 : 1, reach: 0, grab: 'out' };
}
export function startIn(P, on) { P.car.fell = false; const path = roomForDoor(P.car) && pathTo(P.car, P.me); if (!path) return false; begin(P, true, on); B.walk = path; return true; }
export function startOut(P, on) { if (!roomForDoor(P.car)) return false; begin(P, false, on); place(spots(P.car).gap, 0, 0); B.me.h = B.me.face; return true; }
export const hurry = () => { if (B) B.rate = 2.6; };
export function finish() { for (let i = 0; B && i < 900; i++) stepBoarding(1 / 30); }
export function cancel() { if (!B) return; B.me.move = B.move; B.me.seat = null; B.c.door = 0; B = null; stage(null); }
function place([a, b], face, dt) {
  const { me, c } = B, [x, z] = toWorld(c, a, b); if (dt) { me.vx = (x - me.x) / dt; me.vz = (z - me.z) / dt; } else me.vx = me.vz = 0;
  me.x = x; me.z = z; me.still = Math.hypot(me.vx, me.vz) < .05; me.face = c.h + face;
}
const span = (t, a, b) => smooth01(a, b, t), blend = (p, q, k) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
function walk(dt) {
  const { me, c } = B, [a, b] = toCar(c, me.x, me.z), to = B.walk[0], d = Math.hypot(to[0] - a, to[1] - b), go = (B.walk.length > 1 ? 2.7 : 1.9) * dt; B.walked += dt;
  if (d <= go || B.walked > 8) { place(to, B.walk.length > 1 ? Math.atan2(to[1] - b, to[0] - a) : PI / 2, d <= go ? dt : 0); B.walk.shift(); if (!B.walk.length) B.walk = null; return; }
  place(blend([a, b], to, go / d), Math.atan2(to[1] - b, to[0] - a), dt);
}
export function stepBoarding(dt) {
  if (!B) return; dt *= B.rate; const { me, c, into } = B, { by, gap } = spots(c), s = me.seat;
  if (B.walk) { walk(dt); B.film = Math.min(1, (B.film || 0) + dt / 1.1); stage(() => shotOf(c), smooth01(0, 1, B.film)); return; }
  if (onBike(c)) { mount(dt); return; }
  const was = B.t, t = B.t += dt, hit = at => was < at && t >= at;
  if (into) {
    if (hit(.38)) latch(c.cx, c.cz); if (hit(3.38)) door(c.cx, c.cz);
    c.door = span(t, .4, 1.15) * (1 - span(t, 2.7, 3.4)); s.u = Math.min(1, Math.max(0, (t - 1.5) / 1.25));
    s.grab = t < 1.6 ? 'out' : 'in'; s.reach = t < 1.6 ? span(t, .05, .36) * (1 - span(t, .85, 1.1)) : span(t, 2.45, 2.75) * (1 - span(t, 3.4, 3.65));
    place(blend(by, gap, span(t, .95, 1.5)), PI / 2 - (PI / 2 - .35) * span(t, 1.05, 1.5), dt);
    B.film = Math.min(1, (B.film || 0) + dt / 1.1); if (hit(2.8)) { B.half = true; B.on.half(); }
    stage(() => shotOf(c), smooth01(0, 1, B.film) * (1 - span(t, 2.85, 3.85))); if (t >= 3.85) end();
  } else {
    if (hit(.28)) latch(c.cx, c.cz); if (hit(3.08)) door(c.cx, c.cz);
    c.door = span(t, .3, 1) * (1 - span(t, 2.45, 3.1)); s.u = 1 - Math.min(1, Math.max(0, (t - .85) / 1.25));
    s.grab = t < 1.6 ? 'in' : 'out'; s.reach = t < 1.6 ? span(t, .02, .28) * (1 - span(t, .6, .85)) : span(t, 2.3, 2.55) * (1 - span(t, 3.1, 3.35));
    place(blend(gap, by, span(t, 2, 2.55)), .35 + (PI / 2 - .35) * span(t, 2, 2.5), dt);
    if (hit(1.3)) { B.half = true; B.on.half(); } stage(() => shotOf(c), span(t, 0, 1) * (1 - span(t, 2.6, 3.5))); if (t >= 3.5) end();
  }
}
const SWING = 1.35; // seconds to swing a leg over
function mount(dt) { // take the handlebars, right leg over the back, sit; off again the same way
  const { me, c, into } = B, { by, gap } = spots(c), t = B.t += dt, s = me.seat;
  if (into) {
    s.u = Math.min(1, Math.max(0, (t - .4) / SWING)); place(blend(by, gap, span(t, 0, .4)), PI / 2 * (1 - span(t, 0, .4)), dt); B.film = Math.min(1, (B.film || 0) + dt / 1.1);
    if (!B.half && t > 1.35) { B.half = true; B.on.half(); } stage(() => shotOf(c), smooth01(0, 1, B.film) * (1 - span(t, 1.4, 2.2))); if (t >= 2.2) end();
  } else {
    s.u = 1 - Math.min(1, Math.max(0, t / SWING)); place(blend(gap, by, span(t, 1.35, 1.75)), -.9 * span(t, 1.35, 1.75), dt);
    if (!B.half && t > .7) { B.half = true; B.on.half(); } stage(() => shotOf(c), span(t, 0, .6) * (1 - span(t, 1.2, 2))); if (t >= 2) end();
  }
}
function end() {
  const { me, c, into, on } = B; if (!B.half) on.half(); me.move = B.move; me.vx = me.vz = 0; c.door = 0; me.seat = into ? { car: c, u: 1, reach: 0, grab: 'in' } : null; B = null; stage(null); on.done();
}
