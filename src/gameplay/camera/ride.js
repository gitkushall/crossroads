import { walkingSurface } from '../../shared/ground.js';
import { $, clamp, pick } from '../../shared/layout.js';
import { walkOf } from '../../shared/signals.js';
import { wallsNear } from '../../shared/solids.js';
import { cars, peds, state } from '../../shared/state.js';
import { VT } from '../../shared/vehicles.js';
import { cam, clearView, goal } from './orbit.js';
import { film } from './film.js';
import { dropFade, fade } from '../ui/fade.js';

function choose(role, not) { // someone with a whole trip ahead of them
  let list = role === 'car' ? cars.filter(c => c !== not && c.s > 25 && c.s < c.path.stopS - 45) : peds.filter(p => p !== not && !p.crossing && p.wp.slice(p.i).some(w => w.cross != null) && Math.hypot(p.x, p.z) < 60);
  if (!list.length) list = role === 'car' ? cars.filter(c => c !== not && c.s < c.path.boxS) : peds.filter(p => p !== not);
  return list.length ? pick(list) : null;
}
export function board(role, not) {
  const who = choose(role, not); if (!who) return false;
  state.ride = { role, who, inside: state.ride ? state.ride.inside : true, yaw: 0, pitch: 0, idle: 9, fov: state.ride ? state.ride.fov : 64, h: who.h, swap: false };
  $('#ride').hidden = false; document.body.classList.add('riding'); clearView(); rideLabel();
  document.querySelectorAll('#roles button').forEach(b => b.classList.toggle('on', b.dataset.r === role));
  return true;
}
function startRide(role) { $('#start').hidden = true; if (!$('#hud').classList.contains('folded')) $('#fold').click(); fade(() => board(role, state.ride && state.ride.who)); }
export function leaveRide() {
  dropFade(); if (!state.ride) return;
  const w = state.ride.who; state.ride = null; $('#ride').hidden = true; document.body.classList.remove('riding'); document.querySelectorAll('#roles button').forEach(b => b.classList.remove('on'));
  Object.assign(goal, { tx: clamp(w.cx != null ? w.cx : w.x, -130, 130), tz: clamp(w.cz != null ? w.cz : w.z, -130, 130), dist: 45, phi: .95 }); Object.assign(cam, goal);
}
function toggleInside() { if (!state.ride) return; state.ride.inside = !state.ride.inside; state.ride.yaw = state.ride.pitch = 0; rideLabel(); }
const TYPE_NAME = { kestrel: 'a Kestrel', vortex: 'a Vortex', sedan: 'a saloon', hatch: 'a hatchback', suv: 'an SUV', pickup: 'a pickup', van: 'a van', taxi: 'a taxi', bus: 'a bus', truck: 'a truck' };
export function rideLabel() {
  if (state.player) return;
  const w = state.ride.who; let what;
  $('#rWho').textContent = state.ride.role === 'car' ? 'Driving ' + TYPE_NAME[w.type] : 'On foot'; $('#rCam').textContent = state.ride.inside ? 'Outside view' : 'First person';
  if (state.ride.role === 'car') { const before = w.s < w.path.stopS; what = Math.round(w.v * 3.6) + ' km/h, ' + (w.lcU < 1 ? 'changing lane' : w.v < .2 ? (before ? 'waiting' : 'giving way') : w.s - w.L < w.path.boxS + 20 && w.want !== 'S' ? (w.want === 'L' ? 'turning left' : 'turning right') + (before ? ' ahead' : '') : 'straight on'); }
  else { const n = w.wp[w.i]; what = w.crossing ? (walkOf(w.crossArm) === 'walk' ? 'Crossing' : 'Crossing, hurry up') : n && n.cross != null && w.sp < .25 ? 'Waiting to cross' : 'Walking'; }
  $('#rWhat').textContent = what;
}
export function clearView3(x, z, a, d) { // pull the camera in when a wall is in the way
  for (let t = .6; t < d; t += .2) { const px = x - Math.cos(a) * t, pz = z - Math.sin(a) * t; if (wallsNear(px, pz).some(w => px > w[0] - .25 && px < w[2] + .25 && pz > w[1] - .25 && pz < w[3] + .25)) return Math.max(.8, t - .2); }
  return d;
}
const roofs = Object.fromEntries(Object.entries(VT).map(([t, c]) => [t, t === 'bus' || t === 'truck' ? 3.5 : .25 + c.hb + c.ch]));
export function overTraffic(me, x, z, a, d, hgt) { // a bus, van or car between you and the camera: look down over it, or come closer when it is right behind you
  const ux = -Math.cos(a), uz = -Math.sin(a); let lift = 0, room = d;
  for (const c of cars) {
    const rx = x - c.cx, rz = z - c.cz, high = roofs[c.type] + (c.y || 0) + .3 - hgt; if (c === me || high <= 0 || Math.hypot(rx, rz) > d + c.L) continue;
    const cc = Math.cos(c.h), sc = Math.sin(c.h); let t0 = 0, t1 = d + .6;
    for (const [p, v, half] of [[rx * cc + rz * sc, ux * cc + uz * sc, c.L / 2 + .3], [rz * cc - rx * sc, uz * cc - ux * sc, c.W / 2 + .3]]) {
      if (Math.abs(v) < 1e-6) { if (Math.abs(p) > half) t1 = -1; } else { const near = (-half - p) / v, far = (half - p) / v; t0 = Math.max(t0, Math.min(near, far)); t1 = Math.min(t1, Math.max(near, far)); }
    }
    if (t1 <= t0) continue; const e = Math.atan2(high, Math.max(t0, .01)); if (e < 1) lift = Math.max(lift, e); else room = Math.min(room, Math.max(.8, t0 - .15));
  }
  return { lift, room };
}
const follow = (dt, rate) => 1 - Math.exp(-dt * rate); // the same movement at any number of pictures per second
// Where the viewer's eyes are. Graphics turns state.view into a real camera.
export function rideView(dt) { lookThrough(dt); state.view = film(state.view); }
function lookThrough(dt) {
  const R = state.ride, w = R.who, car = R.role === 'car';
  const over = state.player ? false : car ? cars.indexOf(w) < 0 || w.s > w.path.len - 70 : peds.indexOf(w) < 0 || w.i >= w.wp.length - 1 && Math.hypot(w.x, w.z) > 85;
  if (over && !R.swap) { R.swap = true; fade(() => { if (state.ride === R && !board(R.role, w)) leaveRide(); }); }
  R.idle += dt; if (R.idle > 2.5 && (R.inside || state.player && car)) { const f = Math.exp(-dt * 2); R.yaw *= f; R.pitch *= f; } // eyes drift back to the road
  const jolt = car && w.jolt > .01 ? (w.jolt *= Math.exp(-dt * 4.5)) : 0; // a crash throws your head about
  if (car && R.inside) { // the head follows the car round gently: the bonnet swings first, then the view
    const gap = a => Math.atan2(Math.sin(a), Math.cos(a)), s = Math.min(dt, .05), n = 5.2;
    R.hv = (R.hv || 0) + (gap(w.h - R.h) * n * n - (R.hv || 0) * 2 * n) * s; R.h = w.h - clamp(gap(w.h - R.h - R.hv * s), -.42, .42);
    state.view = { from: 'driver', car: w, yaw: R.yaw + gap(R.h - w.h) + jolt * .05 * Math.sin(state.blinkT * 47), pitch: R.pitch - (w.L > 7 ? .14 : .1) - jolt * .07 * Math.cos(state.blinkT * 39), fov: R.fov, near: .07 }; return; }
  let dh = w.h - R.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); R.h += dh * follow(dt, R.inside ? 5 : 3.4);
  const x = car ? w.cx : w.x, z = car ? w.cz : w.z, a = R.look != null ? R.look : R.h + R.yaw; let eye, at;
  if (R.inside) { // eyes sit just ahead of the face in the direction of the look
    const bob = Math.min(1, w.sp / 1.15), floor = R.floor = R.floor == null || Math.abs(walkingSurface(w) - R.floor) > .5 ? walkingSurface(w) : R.floor + (walkingSurface(w) - R.floor) * follow(dt, 11), y = floor + 1.655 * w.size + (.016 + .016 * (w.run || 0)) * bob * Math.cos(2 * w.phase), side = .01 * bob * Math.cos(w.phase), p = R.pitch - .03 - (w.phone && R.idle > 2.5 ? .12 : 0);
    eye = [x + Math.cos(a) * .17 * w.size - Math.sin(a) * side, y, z + Math.sin(a) * .17 * w.size + Math.cos(a) * side];
    at = [eye[0] + Math.cos(p) * Math.cos(a), y + Math.sin(p), eye[2] + Math.cos(p) * Math.sin(a)];
  } else {
    const rush = R.rush = car ? (R.rush || 0) + (clamp(Math.abs(w.v) / 30, 0, 1) - (R.rush || 0)) * follow(dt, 1.6) : 0; // a little further back, and a wider view, at speed
    const far = car ? w.L * .75 + (w.type === 'bike' && state.player ? 2.7 : 4.6) + rush * 1.6 : w.down ? 5 : 3.4, hgt = car ? (w.L > 7 ? 3.4 : 1.5) : 1.35 * w.size, over = overTraffic(w, x, z, a, far, hgt), room = Math.min(over.room, state.player ? clearView3(x, z, a, far) : far);
    const dist = R.dist = R.dist == null || room < R.dist ? room : R.dist + (room - R.dist) * follow(dt, 3.5); // in at once when a wall is in the way, gently back out
    R.lift = R.lift == null ? over.lift : R.lift + (over.lift - R.lift) * follow(dt, over.lift > R.lift ? 10 : 2); const e = Math.max(clamp(.24 - R.pitch, .04, 1.2), R.lift);
    eye = [x - Math.cos(a) * dist * Math.cos(e), hgt + dist * Math.sin(e), z - Math.sin(a) * dist * Math.cos(e)]; at = [x, hgt + jolt * .18 * Math.sin(state.blinkT * 51), z];
  }
  state.view = { from: 'point', eye, at, up: [0, 1, 0], fov: R.fov + (car && !R.inside ? R.rush * 7 : 0), near: .07 };
}
document.querySelectorAll('#roles button').forEach(b => b.addEventListener('click', () => startRide(b.dataset.r)));
$('#rNext').addEventListener('click', () => state.ride && startRide(state.ride.role)); $('#rCam').addEventListener('click', toggleInside); $('#rExit').addEventListener('click', leaveRide);
addEventListener('keydown', e => { if (!state.ride || state.player || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.toLowerCase(); if (k === 'n') startRide(state.ride.role); else if (k === 'c') toggleInside(); else if (k === 'escape') leaveRide(); });
