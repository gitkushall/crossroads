import { WALLS } from '../game/solids.js';
import { resize } from './camera.js';
import { clearView } from './camera.js';
import { smooth01 } from '../core/layout.js';
import * as T from 'three';
import { state, cars, peds, sky3 } from '../state.js';
import { pick, $, clamp } from '../core/layout.js';
import { camera, renderer, scene } from '../core/renderer.js';
import { UP } from '../core/build.js';
import { WET, sun } from '../world/environment.js';
import { LAMPS } from '../world/furniture.js';
import { VT } from '../traffic/carModels.js';
import { walkOf } from '../traffic/signals.js';
import { rainMesh, spots, sunDir } from '../world/weather.js';
import { goal, cam } from './camera.js';
import { seat, fade, interiorOf, holePlanes, drawDial, drawNav, intMat, clothMat, skinMat, beamLight, rearCam, rearRT } from './cabin.js';

function choose(role, not) { // someone with a whole trip ahead of them
  let list = role === 'car' ? cars.filter(c => c !== not && c.s > 25 && c.s < c.path.stopS - 45) : peds.filter(p => p !== not && !p.crossing && p.wp.slice(p.i).some(w => w.cross != null) && Math.hypot(p.x, p.z) < 60);
  if (!list.length) list = role === 'car' ? cars.filter(c => c !== not && c.s < c.path.boxS) : peds.filter(p => p !== not);
  return list.length ? pick(list) : null;
}
export function board(role, not) {
  const who = choose(role, not); if (!who) return false;
  state.ride = { role, who, inside: state.ride ? state.ride.inside : true, yaw: 0, pitch: 0, idle: 9, fov: state.ride ? state.ride.fov : 64, h: who.h, swap: false };
  $('#ride').hidden = false; document.body.classList.add('riding'); clearView(); seat(); rideLabel();
  document.querySelectorAll('#roles button').forEach(b => b.classList.toggle('on', b.dataset.r === role));
  camera.near = .07; camera.updateProjectionMatrix(); return true;
}
function startRide(role) { $('#start').hidden = true; if (!$('#hud').classList.contains('folded')) $('#fold').click(); fade(() => board(role, state.ride && state.ride.who)); }
export function leaveRide() {
  if (!state.ride) return; clearTimeout(fade.t); $('#fade').style.opacity = 0;
  const w = state.ride.who; state.ride = null; seat(); for (const p of peds) p.m.grp.visible = true; $('#ride').hidden = true; document.body.classList.remove('riding'); document.querySelectorAll('#roles button').forEach(b => b.classList.remove('on'));
  Object.assign(goal, { tx: clamp(w.cx != null ? w.cx : w.x, -130, 130), tz: clamp(w.cz != null ? w.cz : w.z, -130, 130), dist: 45, phi: .95 }); Object.assign(cam, goal); camera.near = 1; resize();
}
function toggleInside() { if (!state.ride) return; state.ride.inside = !state.ride.inside; state.ride.yaw = state.ride.pitch = 0; seat(); rideLabel(); }
const TYPE_NAME = { sedan: 'a saloon', hatch: 'a hatchback', suv: 'an SUV', pickup: 'a pickup', van: 'a van', taxi: 'a taxi', bus: 'a bus', truck: 'a truck' };
export function rideLabel() {
  if (state.player) return;
  const w = state.ride.who; let what;
  $('#rWho').textContent = state.ride.role === 'car' ? 'Driving ' + TYPE_NAME[w.type] : 'On foot'; $('#rCam').textContent = state.ride.inside ? 'Outside view' : 'First person';
  if (state.ride.role === 'car') { const before = w.s < w.path.stopS; what = Math.round(w.v * 3.6) + ' km/h, ' + (w.lcU < 1 ? 'changing lane' : w.v < .2 ? (before ? 'waiting' : 'giving way') : w.s - w.L < w.path.boxS + 20 && w.want !== 'S' ? (w.want === 'L' ? 'turning left' : 'turning right') + (before ? ' ahead' : '') : 'straight on'); }
  else { const n = w.wp[w.i]; what = w.crossing ? (walkOf(w.crossArm) === 'walk' ? 'Crossing' : 'Crossing, hurry up') : n && n.cross != null && w.sp < .25 ? 'Waiting to cross' : 'Walking'; }
  $('#rWhat').textContent = what;
}
function clearView3(x, z, a, d) { // pull the camera in when a wall is in the way
  for (let t = .6; t < d; t += .2) { const px = x - Math.cos(a) * t, pz = z - Math.sin(a) * t; if (WALLS.some(w => px > w[0] - .25 && px < w[2] + .25 && pz > w[1] - .25 && pz < w[3] + .25)) return Math.max(.8, t - .2); }
  return d;
}
const rA = new T.Vector3(), rB = new T.Vector3(), rQ = new T.Quaternion();
let dialT0 = 0;
export function rideCam(dt) {
  const R = state.ride, w = R.who, car = R.role === 'car';
  const over = state.player ? false : car ? cars.indexOf(w) < 0 || w.s > w.path.len - 70 : peds.indexOf(w) < 0 || w.i >= w.wp.length - 1 && Math.hypot(w.x, w.z) > 85;
  if (over && !R.swap) { R.swap = true; fade(() => { if (state.ride === R && !board(R.role, w)) leaveRide(); }); }
  R.idle += dt; if (R.idle > 2.5 && (R.inside || state.player && car)) { const f = Math.exp(-dt * 2); R.yaw *= f; R.pitch *= f; } // eyes drift back to the road
  if (camera.fov !== R.fov) { camera.fov = R.fov; camera.updateProjectionMatrix(); }
  const g = w.m.grp; g.updateMatrixWorld(true);
  if (car && R.inside) {
    const I = interiorOf(w), glance = clamp(w.steer * .75, -.4, .4), yaw = R.yaw + glance, p = R.pitch - (w.L > 7 ? .14 : .1);
    I.hole.forEach((p, i) => holePlanes[i].copy(p).applyMatrix4(g.matrixWorld)); camera.position.copy(I.eye).applyMatrix4(g.matrixWorld);
    camera.up.set(0, 1, 0).applyQuaternion(g.quaternion);
    rA.set(Math.cos(p) * Math.cos(yaw), Math.sin(p), Math.cos(p) * Math.sin(yaw)).applyQuaternion(g.quaternion).add(camera.position); camera.lookAt(rA);
    I.wheel.rotation.x = clamp(w.steer * 4.5, -1.9, 1.9);
    I.tilt.updateMatrix(); I.wheel.updateMatrix();
    I.arms.forEach((m, i) => { rA.copy(I.grips[i]).applyMatrix4(I.wheel.matrix).applyMatrix4(I.tilt.matrix); rB.copy(rA).sub(I.elbows[i]); const l = rB.length(); m.position.copy(I.elbows[i]); m.quaternion.setFromUnitVectors(UP, rB.normalize()); m.scale.set(1, l, 1); });
    const sweep = sky3.rain > .1 ? (.5 - .5 * Math.cos(WET.uTime.value * 4.2)) * 1.45 : 0; I.wipers.forEach(x => x.rotation.x = 1.52 - sweep); I.drops.visible = sky3.rain > .05; I.drops.material.uniforms.lit.value = .2 + .7 * (1 - sky3.night);
    if ((dialT0 += dt) > .07) { dialT0 = 0; drawDial(w, sky3.night); if (rideCam.n = !rideCam.n) drawNav(w, sky3.night); }
  } else {
    let dh = w.h - R.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); R.h += dh * Math.min(1, dt * (R.inside ? 5 : 3));
    const x = car ? w.cx : w.x, z = car ? w.cz : w.z, a = R.look != null ? R.look : R.h + R.yaw; camera.up.set(0, 1, 0);
    if (R.inside) { // eyes sit just ahead of the face in the direction of the look
      const bob = Math.min(1, w.sp / 1.15), y = g.position.y + 1.655 * w.size + .016 * bob * Math.cos(2 * w.phase), side = .01 * bob * Math.cos(w.phase), p = R.pitch - .03 - (w.phone && R.idle > 2.5 ? .12 : 0);
      camera.position.set(x + Math.cos(a) * .17 * w.size - Math.sin(a) * side, y, z + Math.sin(a) * .17 * w.size + Math.cos(a) * side);
      rA.set(Math.cos(p) * Math.cos(a), Math.sin(p), Math.cos(p) * Math.sin(a)).add(camera.position); camera.lookAt(rA);
    } else {
      const dist = state.player ? clearView3(x, z, a, car ? w.L * .75 + 4.6 : w.down ? 5 : 3.4) : car ? w.L * .75 + 4.6 : 3.4, hgt = car ? (w.L > 7 ? 3.4 : 1.5) : 1.35 * w.size, e = clamp(.24 - R.pitch, .04, 1.2);
      camera.position.set(x - Math.cos(a) * dist * Math.cos(e), hgt + dist * Math.sin(e), z - Math.sin(a) * dist * Math.cos(e)); camera.lookAt(x, hgt, z);
    }
  }
  camera.updateMatrixWorld();
  if (!car) for (const p of peds) p.m.grp.visible = p === w || !R.inside || Math.hypot(p.x - camera.position.x, p.z - camera.position.z) > .55;
  if (w.umb) w.umb.position.y = R.inside ? .2 : 0;
  intMat.emissive.setRGB(.011, .009, .007); intMat.emissiveIntensity = sky3.night; for (const m of [clothMat, skinMat]) { const n = sky3.night; m.emissive.setRGB(.045 - .033 * n, .044 - .034 * n, .042 - .034 * n); m.emissiveIntensity = 1; }
  const n = car ? sky3.night : 0; beamLight.visible = n > .25; beamLight.intensity = 1.5 * n;
  if (beamLight.visible) { const lh = VT[w.type].lh; beamLight.position.set(w.L / 2 + .1, lh, 0).applyMatrix4(g.matrixWorld); beamLight.target.position.set(w.L / 2 + 20, lh - 1.1, 0).applyMatrix4(g.matrixWorld); }
}
let rearTick = 0;
export function rearView() { // what the driver sees in the mirror: a small second render looking back
  if (!state.ride || state.ride.role !== 'car' || !state.ride.inside || state.ride.who.L > 7 || rearTick++ % 2) return; // every other frame is plenty
  const g = state.ride.who.m.grp, I = interiorOf(state.ride.who), wet = WET.uWet.value, rain = rainMesh.visible, auto = renderer.shadowMap.autoUpdate;
  rearCam.position.set(-state.ride.who.L / 2 + .1, I.mir.y, 0).applyMatrix4(g.matrixWorld); rearCam.up.set(0, 1, 0); rA.set(-state.ride.who.L / 2 - 20, I.mir.y - 1, 0).applyMatrix4(g.matrixWorld); rearCam.lookAt(rA);
  g.visible = false; WET.uWet.value = 0; rainMesh.visible = false; renderer.shadowMap.autoUpdate = false;
  renderer.setRenderTarget(rearRT); renderer.clear(); renderer.render(scene, rearCam); renderer.setRenderTarget(null);
  g.visible = true; WET.uWet.value = wet; rainMesh.visible = rain; renderer.shadowMap.autoUpdate = auto;
}
const homeLamps = [];
function streetLights() { // riding: six real lights hop to the lamps nearest the viewer, fading with distance
  if (!homeLamps.length) spots.forEach(s => homeLamps.push(s.position.clone()));
  const n = sky3.night, on = n > .05; if (!on) return;
  if (!state.ride) { spots.forEach((s, i) => { s.visible = true; s.intensity = 1.35 * n; s.position.copy(homeLamps[i]); s.target.position.set(homeLamps[i].x, 0, homeLamps[i].z); }); return; }
  const w = state.ride.who, x = w.cx != null ? w.cx : w.x, z = w.cz != null ? w.cz : w.z, ax = x + Math.cos(w.h) * 12, az = z + Math.sin(w.h) * 12;
  const near = LAMPS.map(l => [Math.hypot(l[0] - ax, l[2] - az), l]).sort((a, b) => a[0] - b[0]);
  spots.forEach((s, i) => { s.visible = i < 6; if (i >= 6) return; const [d, l] = near[i]; s.position.set(l[0], l[1], l[2]); s.target.position.set(l[0], 0, l[2]); s.intensity = 1.35 * n * (1 - smooth01(30, 46, d)); });
}
export function atmosphere() {
  streetLights(); // haze hides the far end of the street at eye level; shadows follow the viewer
  const near = state.ride ? 110 : 260, far = state.ride ? 400 : 900; scene.fog.near = near - near * .65 * sky3.rain; scene.fog.far = far - far * .4 * sky3.rain;
  const w = state.ride && state.ride.who, x = w ? Math.round((w.cx != null ? w.cx : w.x) / 8) * 8 : 0, z = w ? Math.round((w.cz != null ? w.cz : w.z) / 8) * 8 : 0;
  sun.target.position.set(x, 0, z); sun.position.copy(sunDir); sun.position.x += x; sun.position.z += z;
  rainMesh.material.uniforms.dry.value = state.ride && state.ride.inside ? (state.ride.role === 'car' ? state.ride.who.L > 7 ? 2.4 : 1.9 : state.ride.who.umb ? 1 : .3) : 0;
}
// the simulation runs in fixed steps; draw everyone a fraction of a step ahead so eye-level motion is smooth
export function nudge(list, x, z, vel) { for (const o of list) { o.ox = o[x]; o.oz = o[z]; const [vx, vz] = vel(o); o[x] += vx * state.acc; o[z] += vz * state.acc; } }
export function unnudge(list, x, z) { for (const o of list) { o[x] = o.ox; o[z] = o.oz; } }
document.querySelectorAll('#roles button').forEach(b => b.addEventListener('click', () => startRide(b.dataset.r)));
$('#rNext').addEventListener('click', () => state.ride && startRide(state.ride.role)); $('#rCam').addEventListener('click', toggleInside); $('#rExit').addEventListener('click', leaveRide);
addEventListener('keydown', e => { if (!state.ride || state.player || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.toLowerCase(); if (k === 'n') startRide(state.ride.role); else if (k === 'c') toggleInside(); else if (k === 'escape') leaveRide(); });
