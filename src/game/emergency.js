// When a car knocks the player over: the driver stops, police and an ambulance come, and it gets sorted out.
import * as T from 'three';
import { state, cars, peds } from '../state.js';
import { rot, clamp } from '../core/layout.js';
import { glowTex } from '../world/textures.js';
import { sig, walkOf } from '../traffic/signals.js';
import { place, bodyMotion } from '../traffic/sim.js';
import { VT } from '../traffic/carModels.js';
import { fade } from '../view/cabin.js';
import { freeCar } from './playerCar.js';
import { person, scripted, dropPerson, gone } from './playerWalk.js';
import { say } from './talk.js';
import { siren, hush, thud } from '../audio/effects.js';
import { news } from './notices.js';

const BLUE = new T.MeshStandardMaterial({ color: 0x1030a0, emissive: 0x2a6bff }), RED = new T.MeshStandardMaterial({ color: 0x901010, emissive: 0xff2418 });
function sign(text, ink, bg, w) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 512, 96); g.fillStyle = ink; g.font = '800 68px Overpass,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 52, 490);
  const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return new T.Mesh(new T.PlaneGeometry(w, w * 96 / 512), new T.MeshStandardMaterial({ map: t, roughness: .6 }));
}
function emergencyCar(type, x, z, h) {
  const police = type === 'sedan', c = freeCar(type, 0xf1f1ee, x, z, h), v = VT[type], top = v.hb + v.ch + (v.R || .34) * .6, g = c.m.grp;
  const box = new T.Box3().setFromObject(g.children[1]), roof = Math.max(top, box.max.y); // sit the light bar on the real roof
  c.lights = [];
  for (const s of [-1, 1]) {
    const m = new T.Mesh(new T.BoxGeometry(.26, .13, .5), s < 0 ? BLUE.clone() : (police ? RED : BLUE).clone()); m.position.set(v.co, roof + .05, s * .3); g.add(m);
    const glow = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: s > 0 && police ? 0xff3020 : 0x3a78ff, blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); glow.scale.setScalar(2.4); glow.position.copy(m.position); g.add(glow); c.lights.push([m, glow]);
    const t = police ? sign('POLICE', '#ffffff', '#16408f', 1.3) : sign('AMBULANCE', '#ffffff', '#c8201c', 2); t.position.set(police ? -.15 : v.co - .4, police ? .62 : .95, s * (c.W / 2 + .012)); t.rotation.y = s > 0 ? 0 : Math.PI; g.add(t);
  }
  c.siren = true; return c;
}
let I = null;
export const incident = () => I;
const local = (x, z) => rot(-I.k, x, z);
export function knockedDown(p, car, speed, nx, nz) {
  if (I) return; p.down = true; const push = Math.min(speed, 13) * .98; car.v *= .85; p.vx = nx * push; p.vz = nz * push; p.fallen = p.fallen || 0; thud(.9, p.x, p.z);
  let k = 0, d = -1e9; for (let a = 0; a < 4; a++) { const z = rot(-a, p.x, p.z)[1]; if (z > d) { d = z; k = a; } }
  const ax = rot(-k, p.x, p.z)[0], legal = d > 12 && d < 17.2 && walkOf(k) !== 'dont';
  I = { p, car, k, d, side: ax < 0 ? -1 : 1, legal, t: 0, stage: 'hit', wait: 0, dir: d > 115 ? 1 : -1, ev: [], crew: [] };
  if (!car.free) car.frozen = true; news('You\'ve been hit. Help is on the way.', 5);
}
function move(e, dt) { // along the middle of the road; traffic has pulled over
  const h0 = e.h, dir = I.dir, W = e.W / 2 + .15; let left = (e.stop - e.d) * dir, v = Math.sqrt(Math.max(0, 2 * 3 * left)); if (e.v > .5 && left > 8) v = Math.min(v, 16); else v = Math.min(v, 16);
  for (const c of cars) if (c !== e) for (let j = 0; j < 16; j += 2) { const [x, z] = local(c.pts[j], c.pts[j + 1]), a = (z - e.d) * dir - e.L / 2; if (Math.abs(x) < W && a > -1 && a < 60) v = Math.min(v, Math.sqrt(Math.max(0, 2 * 6 * (a - 1.5)))); }
  for (const p of peds) { const [x, z] = local(p.x, p.z), a = (z - e.d) * dir - e.L / 2; if (Math.abs(x) < W + .35 && a > -.5 && a < 40) v = Math.min(v, Math.sqrt(Math.max(0, 2 * 6 * (a - 1.5)))); }
  const was = e.v; e.v += clamp(v - e.v, -9 * dt, 3.6 * dt); e.a = (e.v - was) / dt; e.d += e.v * dt * dir; e.braking = e.a < -.5 || e.v < .2;
  [e.cx, e.cz] = rot(I.k, 0, e.d); place(e); bodyMotion(e, dt, h0); return left < .4 || e.v < .05 && left < 2;
}
const go = s => { I.stage = s; I.wait = 0; };
export function stepIncident(dt) {
  if (!I) return; I.t += dt; I.wait += dt; const { p, car, k, dir } = I;
  for (const q of I.crew) q.watch = I.stage === 'help' ? p : q.watch;
  if (I.stage === 'hit') {
    if (I.wait > 1.3 && !I.sorry) { I.sorry = true; if (!car.free) say(car, I.legal ? 'Oh no! I\'m so sorry!' : 'You came out of nowhere! Are you OK?', 4); }
    if (I.wait > 3) {
      const d = local(p.x, p.z)[1], [hx, hz] = rot(k, 0, dir), h = Math.atan2(hz, hx); I.d = d;
      for (const type of ['sedan', 'van']) { const L = VT[type].L, e0 = d - dir * (95 + (type === 'van' ? 15 : 0)), [x, z] = rot(k, 0, e0), e = emergencyCar(type, x, z, h); e.d = e0; e.v = 13; e.stop = type === 'sedan' ? d - dir * (5 + L / 2) : I.ev[0].stop - dir * (I.ev[0].L / 2 + L / 2 + 2.6); I.ev.push(e); }
      go('coming');
    }
  } else if (I.stage === 'coming') {
    const here = I.ev.map(e => move(e, dt)); for (const e of I.ev) if (here[0] && e === I.ev[0]) e.quiet = true;
    if (here.every(Boolean) || I.wait > 26) {
      const out = (e, along) => rot(k, -I.side * (e.W / 2 + .55), e.d + along), V = (x, z) => { const r = rot(k, x, z); return { x: r[0], z: r[1] }; }, round = V(-I.side * 1.4, I.ev[0].d + dir * (I.ev[0].L / 2 + .9)), [c, v] = I.ev, make = (o, at) => { const q = person(o, at[0], at[1], c.h); q.script = true; q.move = dt => scripted(q, dt); q.home = { x: at[0], z: at[1] }; q.round = round; q.via = [round]; q.pace = 2.6; I.crew.push(q); return q; };
      const s = I.side, z = local(p.x, p.z)[1], x = local(p.x, p.z)[0], spot = (a, b) => { const r = rot(k, x + a, z + b); return { x: r[0], z: r[1] }; };
      const m1 = make({ uniform: 0x1f7a4a, trousers: 0x17523a }, out(v, dir * 1.2)), m2 = make({ uniform: 0x1f7a4a, trousers: 0x17523a }, out(v, -dir * .6)), cop = make({ uniform: 0x1c2b4a, trousers: 0x14181f }, out(c, dir * .4));
      m1.to = spot(.75, -dir * .55); m2.to = spot(-.75, -dir * .7); cop.to = spot(-s * 1.9, -dir * 1.6); for (const e of I.ev) e.quiet = true; go('help');
    }
  } else if (I.stage === 'help') {
    const there = I.crew.filter(q => q.there).length;
    if (!I.spoke && (there > 0 || I.wait > 8)) { I.spoke = I.wait; say(I.crew[0], 'Stay still, we\'ve got you.', 3.5); for (const q of I.crew.slice(0, 2)) q.lean = .42; }
    if (I.spoke && I.wait > I.spoke + 4 && !I.asked) { I.asked = true; say(I.crew[2], I.legal ? 'They had the walk signal. This one\'s on the driver.' : 'You need to use the crossing next time, OK?', 4.5); }
    if (I.spoke && I.wait > I.spoke + 8.5) resolve();
  } else if (I.stage === 'leave') {
    if (I.wait > 1.5 && car.frozen) car.frozen = false;
    if (I.crew.length && (I.crew.every(q => q.there) || I.wait > 9)) { I.crew.forEach(dropPerson); I.crew = []; I.wait = 2; for (const e of I.ev) e.stop = dir * 230; }
    if (!I.crew.length) { for (const e of I.ev) move(e, dt); for (const e of I.ev.slice()) if (e.d * dir > 205 || Math.hypot(e.cx - p.x, e.cz - p.z) > 120) { gone(e); I.ev.splice(I.ev.indexOf(e), 1); } if (!I.ev.length || I.wait > 60) { clearIncident(); return; } }
  }
  sig.hold = I.ev.some(e => e.v > .5 && Math.abs(e.d) < 70 && ((e.stop - e.d) * dir > 0) && (e.d * dir < 14) && e.stop * dir > -24);
}
export function resolve() { // also what skipping does
  if (!I || I.stage === 'leave') return; const { p, k, side, legal } = I; if (I.resolving) return; I.resolving = true;
  fade(() => {
    if (!I) return; const d = local(p.x, p.z)[1], [x, z] = rot(k, side * 8.6, Math.max(d, 19.5)); p.down = false; p.x = x; p.z = z; p.vx = p.vz = 0;
    for (const q of I.crew) { q.lean = .02; q.to = q.home; q.via = [q.round]; q.watch = null; } go('leave');
    news(legal ? 'You\'re patched up. The driver got a ticket.' : 'You\'re patched up. The police let you off with a warning.', 6);
    if (I.crew[0]) say(I.crew[0], 'You\'re good to go. Take it easy!', 3.5);
  });
}
export function clearIncident() {
  if (!I) return; I.crew.forEach(dropPerson); I.ev.forEach(gone); I.car.frozen = false; I.p.down = false; I = null; sig.hold = false; hush();
}
export function drawIncident() {
  if (!I) return; const t = state.blinkT * 2.6 % 1;
  for (const e of I.ev) { e.lights.forEach(([m, g], i) => { const on = (t < .5) === (i === 0) && t * 8 % 2 < 1.3; m.material.emissiveIntensity = on ? 3 : .1; g.visible = on; }); siren(e, !e.quiet && state.speed > 0); }
}
