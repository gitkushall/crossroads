import { framePedestrian } from './clearance.js';
import { mobile } from '../core/quality.js';
import { mirrorTrees } from '../world/trees.js';
// Turns state.view (plain numbers written by the gameplay) into the real camera, and brings the car interior to life.
import * as T from 'three';
import { clamp } from '../../shared/layout.js';
import { peds, sky3, state } from '../../shared/state.js';
import { VT } from '../../shared/vehicles.js';
import { UP } from '../core/build.js';
import { camera, renderer, scene, setResolution } from '../core/renderer.js';
import { beamLight, clothMat, drawDial, drawNav, holePlanes, intMat, interiorOf, rearCam, rearRT, seat, skinMat } from './cabin.js';
import { WET } from '../world/environment.js';
import { rainMesh } from '../world/weather.js';

const rA = new T.Vector3(), rB = new T.Vector3(), V = new T.Vector3();
export function resize() { setResolution(); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize);
let seated = null, dialT0 = 0;
const still=matchMedia('(prefers-reduced-motion: reduce)');
function gridApproach(r) {
  // Travel back down the actual road during the existing countdown.
  // Blend directly into the chase camera, ready before the start tone.
  const t=clamp((r.countdown-.65)/2.35,0,1), w=t*t*(3-2*t);
  const p=r.course.at(-10+78*w,3*Math.sin(t*Math.PI)), ahead=r.course.at(12+72*w);
  camera.position.lerp(rA.set(p.x,4+28*w,p.z),w);
  camera.getWorldDirection(rB);
  const aim=V.set(ahead.x,.7,ahead.z).sub(camera.position).normalize();
  camera.lookAt(rB.lerp(aim,w).normalize().add(camera.position));
}
export function applyView(dt, opening) {
  const v = opening || state.view, R = state.ride, driver = v.from === 'driver' ? v.car : null;
  if (driver !== seated) { seated = driver; seat(driver?.type==='bike'?null:driver); }
  const fov = v.fov || (innerWidth < innerHeight ? 50 : 35); if (camera.fov !== fov || camera.near !== v.near) { camera.fov = fov; camera.near = v.near; camera.updateProjectionMatrix(); }
  if(opening) {
    const shift=innerWidth>innerHeight ? -.155 : 0;
    camera.setViewOffset(innerWidth,innerHeight,shift*innerWidth,innerWidth>innerHeight ? 0 : .19*innerHeight,innerWidth,innerHeight);
  } else if(camera.view?.enabled) camera.clearViewOffset();
  if (driver) driverView(v, dt); else { camera.position.set(...v.eye); camera.up.set(...v.up); camera.lookAt(...v.at); }
  framePedestrian(camera,opening ? null : state.player,R,v,dt);
  if(!opening && !driver && !still.matches && state.race?.challenge && state.race.countdown>.65)
    gridApproach(state.race);
  camera.updateMatrixWorld(); const e = camera.matrixWorld.elements; Object.assign(state.ears, { x: camera.position.x, z: camera.position.z, rx: e[0], rz: e[2] });
  const me = R && R.role === 'ped' ? R.who : null; // nobody's face fills the screen
  for (const p of peds) p.m.grp.visible = p === me || !me || !R.inside || Math.hypot(p.x - camera.position.x, p.z - camera.position.z) > .55;
  if (me && me.umb) me.umb.position.y = R.inside ? .2 : 0;
  rideLight(R && R.role === 'car' ? R.who : null);
}
function driverView({ car: w, yaw, pitch: p }, dt) {
  if(w.type==='bike') {
    const g=w.m.grp;
    g.updateMatrixWorld(true);
    camera.position.set(-.23,1.51,0).applyMatrix4(g.matrixWorld);
    // A rider keeps their gaze closer to level than the leaning chassis.
    camera.up.set(0,1,0).applyQuaternion(g.quaternion).lerp(UP,.72).normalize();
    const pitch=p-.155;
    rA.set(Math.cos(pitch)*Math.cos(yaw),Math.sin(pitch),Math.cos(pitch)*Math.sin(yaw));
    camera.lookAt(rA.applyQuaternion(g.quaternion).add(camera.position));
    return;
  }
  // A slight downward sightline brings the wheel and instruments into view.
  if(w.type!=='bus' && w.type!=='truck') p-=.066;
  const g = w.m.grp, I = interiorOf(w); g.updateMatrixWorld(true);
  I.hole.forEach((p, i) => holePlanes[i].copy(p).applyMatrix4(g.matrixWorld)); camera.position.copy(I.eye).applyMatrix4(g.matrixWorld);
  camera.up.set(0, 1, 0).applyQuaternion(g.quaternion);
  rA.set(Math.cos(p) * Math.cos(yaw), Math.sin(p), Math.cos(p) * Math.sin(yaw)).applyQuaternion(g.quaternion).add(camera.position); camera.lookAt(rA);
  I.wheel.rotation.x = clamp(w.steer * 4.5, -1.9, 1.9);
  I.tilt.updateMatrix(); I.wheel.updateMatrix();
  I.arms.forEach((m, i) => { rA.copy(I.grips[i]).applyMatrix4(I.wheel.matrix).applyMatrix4(I.tilt.matrix); rB.copy(rA).sub(I.elbows[i]); const l = rB.length(); m.position.copy(I.elbows[i]); m.quaternion.setFromUnitVectors(UP, rB.normalize()); m.scale.set(1, l, 1); });
  const sweep = sky3.rain > .1 ? (.5 - .5 * Math.cos(WET.uTime.value * 4.2)) * 1.45 : 0; I.wipers.forEach(x => x.rotation.x = 1.52 - sweep); I.drops.visible = sky3.rain > .05; I.drops.material.uniforms.lit.value = .2 + .7 * (1 - sky3.night);
  if ((dialT0 += dt) > .07) { dialT0 = 0; drawDial(w, sky3.night); if (driverView.n = !driverView.n) drawNav(w, sky3.night); }
}
const lamps = n => n > .25 ? n : 0;
function rideLight(driving) { // light inside the cabin, and our own headlamps on the road
  intMat.emissive.setRGB(.011, .009, .007); intMat.emissiveIntensity = sky3.night; for (const m of [clothMat, skinMat]) { const n = sky3.night; m.emissive.setRGB(.045 - .033 * n, .044 - .034 * n, .042 - .034 * n); m.emissiveIntensity = 1; }
  // on with the street lamps, dark when nobody drives: another lamp would mean new shaders for everything
  beamLight.visible = sky3.night > .05;
  beamLight.intensity = driving?.m.head.visible && !driving.m.parked ? 1.5 * lamps(sky3.night) : 0;
  if (beamLight.visible && driving) { driving.m.grp.updateMatrixWorld(true); const lh = VT[driving.type].lh; beamLight.position.set(driving.L / 2 + .1, lh, 0).applyMatrix4(driving.m.grp.matrixWorld); beamLight.target.position.set(driving.L / 2 + 20, lh - 1.1, 0).applyMatrix4(driving.m.grp.matrixWorld); }
}
export function toScreen(x, y, z) { // where a point in the street lands on the screen
  V.set(x, y, z); const distance = V.distanceTo(camera.position); V.project(camera);
  return { x: (V.x + 1) / 2 * innerWidth, y: (1 - V.y) / 2 * innerHeight, distance, ahead: V.z < 1 };
}
let rearTick = 0;
export function rearView() { // what the driver sees in the mirror: a small second render looking back
  if (!state.ride || state.ride.role !== 'car' || !state.ride.inside || state.ride.who.type==='bike' || state.ride.who.L > 7 || rearTick++ % (mobile ? 4 : 2)) return; // Throttle the second city view.
  const g = state.ride.who.m.grp, I = interiorOf(state.ride.who), wet = WET.uWet.value, rain = rainMesh.visible, auto = renderer.shadowMap.autoUpdate;
  rearCam.position.set(-state.ride.who.L / 2 + .1, I.mir.y, 0).applyMatrix4(g.matrixWorld); rearCam.up.set(0, 1, 0); rA.set(-state.ride.who.L / 2 - 20, I.mir.y - 1, 0).applyMatrix4(g.matrixWorld); rearCam.lookAt(rA);
  g.visible = false; WET.uWet.value = 0; rainMesh.visible = false; renderer.shadowMap.autoUpdate = false;
  const target=renderer.getRenderTarget();
  try {
    mirrorTrees(rearCam);
    renderer.setRenderTarget(rearRT);
    renderer.clear();
    renderer.render(scene, rearCam);
  } finally {
    renderer.setRenderTarget(target);
    mirrorTrees(null);
    g.visible = true; WET.uWet.value = wet; rainMesh.visible = rain; renderer.shadowMap.autoUpdate = auto;
  }
}
