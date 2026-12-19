// When a car knocks the player over: the driver stops, police and an ambulance come, and it gets sorted out.
import { clamp, rot } from '../../shared/layout.js';
import { OUTER, RING } from '../../shared/island.js';
import { sig, walkOf } from '../../shared/signals.js';
import { cars, peds, state } from '../../shared/state.js';
import { VT } from '../../shared/vehicles.js';
import { getUp, pavement } from '../people/knocked.js';
import { freeCar } from './playerCar.js';
import { dropPerson, gone, person, scripted } from './playerWalk.js';
import { hush, siren, thud } from '../sound/effects.js';
import { bodyMotion, place } from '../traffic/sim.js';
import { fade } from '../ui/fade.js';
import { news } from '../ui/notices.js';
import { say } from '../ui/talk.js';

let I = null;
export const incident = () => I;
// A straight piece of road as a ruler: across it, and along it. Main roads are measured from the centre, ring roads from the middle of each side.
function roadAt(x, z) {
  let best = null, off = 1e9;
  for (let k = 0; k < 4; k++) { const [a, d] = rot(-k, x, z); if (d > 0 && Math.abs(a) < off) { off = Math.abs(a); best = { k, d, to: (x, z) => rot(-k, x, z), from: (a, d) => rot(k, a, d) }; } }
  for (const R of [RING, OUTER]) for (let k = 0; k < 4; k++) { const [d, r] = rot(-k, x, z); if (r > 0 && Math.abs(r - R) < off && Math.abs(d) < R - 8) { off = Math.abs(r - R); best = { k: -1, ring: true, d, to: (x, z) => { const [d, r] = rot(-k, x, z); return [R - r, d]; }, from: (a, d) => rot(k, d, R - a) }; } }
  return best;
}
const local = (x, z) => I.road.to(x, z);
export function knockedDown(p, car, speed, nx, nz) { // the player, or somebody the player hit
  if (I) return; const npc = !p.player; if (!npc) { const push = Math.min(speed, 13) * .98; p.down = true; car.v *= .85; p.vx = nx * push; p.vz = nz * push; p.fallen = p.fallen || 0; thud(.9, p.x, p.z); } else p.knock.wait = true;
  const road = roadAt(p.x, p.z), k = road.k, d = road.d, ax = road.to(p.x, p.z)[0], legal = npc ? p.crossing : k >= 0 && d > 12 && d < 17.2 && walkOf(k) !== 'dont';
  I = { p, car, npc, road, k, d, side: ax < 0 ? -1 : 1, legal, t: 0, stage: 'hit', wait: 0, dir: road.ring ? (d > 0 ? 1 : -1) : d > 115 ? 1 : -1, ev: [], crew: [] };
  if (!car.free) car.frozen = true; news(npc ? 'You hit someone! Stay here, help is on the way.' : 'You\'ve been hit. Help is on the way.', 5);
}
function move(e, dt) { // along the middle of the road; traffic has pulled over
  e.why = ''; const h0 = e.h, dir = I.dir, W = e.W / 2 + .08; let left = (e.stop - e.d) * dir, v = Math.sqrt(Math.max(0, 2 * 3 * left)); if (e.v > .5 && left > 8) v = Math.min(v, 16); else v = Math.min(v, 16);
  for (const c of cars) if (c !== e) for (let j = 0; j < 16; j += 2) { const [x, z] = local(c.pts[j], c.pts[j + 1]), a = (z - e.d) * dir - e.L / 2; if (Math.abs(x) < W && a > -1 && a < 60) { const q = Math.sqrt(Math.max(0, 2 * 6 * (a - 1.5))); if (q < v) { v = q; e.why = `${c.type}${c.k}${c.route} s${c.s | 0} v${c.v.toFixed(1)} x${x.toFixed(1)} ${c.frozen ? 'frozen' : ''}`; } } }
  for (const p of peds) { const [x, z] = local(p.x, p.z), a = (z - e.d) * dir - e.L / 2; if (Math.abs(x) < W + .35 && a > -.5 && a < 40) v = Math.min(v, Math.sqrt(Math.max(0, 2 * 6 * (a - 1.5)))); }
  const was = e.v; e.v += clamp(v - e.v, -9 * dt, 3.6 * dt); e.a = (e.v - was) / dt; e.d += e.v * dt * dir; e.braking = e.a < -.5 || e.v < .2;
  [e.cx, e.cz] = I.road.from(0, e.d); place(e); bodyMotion(e, dt, h0); e.held = e.v < .05 ? (e.held || 0) + dt : 0; return left < .4 || e.v < .05 && left < 2 || e.held > 2.5 && left < 50; // blocked close by: walk the rest
}
const go = s => { I.stage = s; I.wait = 0; };
export function stepIncident(dt) {
  if (!I) return; I.t += dt; I.wait += dt; const { p, car, dir } = I, from = I.road.from;
  for (const q of I.crew) q.watch = I.stage === 'help' ? p : q.watch;
  if (I.npc && !I.ran && I.stage !== 'leave' && Math.hypot(car.cx - p.x, car.cz - p.z) > 130) { I.ran = true; charge(90, 'Hit and run! The police have your number plate. Fine: $'); }
  if (I.stage === 'hit') {
    if (I.wait > 1.3 && !I.sorry) { I.sorry = true; if (!car.free) say(car, I.legal ? 'Oh no! I\'m so sorry!' : 'You came out of nowhere! Are you OK?', 4); }
    if (I.wait > 3) {
      const d = local(p.x, p.z)[1], [ox, oz] = from(0, 0), [hx, hz] = from(0, dir), h = Math.atan2(hz - oz, hx - ox); I.d = d;
      for (const type of ['sedan', 'van']) { const L = VT[type].L, e0 = d - dir * (95 + (type === 'van' ? 15 : 0)), [x, z] = from(0, e0), e = freeCar(type, 0xf1f1ee, x, z, h, type === 'van' ? 'ambulance' : 'police'); e.siren = true; e.d = e0; e.v = 13; e.stop = type === 'sedan' ? d - dir * (5 + L / 2) : I.ev[0].stop - dir * (I.ev[0].L / 2 + L / 2 + 2.6); I.ev.push(e); }
      go('coming');
    }
  } else if (I.stage === 'coming') {
    const here = I.ev.map(e => move(e, dt)); for (const e of I.ev) if (here[0] && e === I.ev[0]) e.quiet = true;
    if (here.every(Boolean) || I.wait > 26) {
      const out = (e, along) => from(-I.side * (e.W / 2 + .55), e.d + along), V = (x, z) => { const r = from(x, z); return { x: r[0], z: r[1] }; }, round = V(-I.side * 1.4, I.ev[0].d + dir * (I.ev[0].L / 2 + .9)), [c, v] = I.ev, make = (o, at) => { const q = person(o, at[0], at[1], c.h); q.script = true; q.move = dt => scripted(q, dt); q.home = { x: at[0], z: at[1] }; q.round = round; q.via = [round]; q.pace = 2.6; I.crew.push(q); return q; };
      const s = I.side, z = local(p.x, p.z)[1], x = local(p.x, p.z)[0], spot = (a, b) => { const r = from(x + a, z + b); return { x: r[0], z: r[1] }; };
      const m1 = make({ uniform: 0x1f7a4a, trousers: 0x17523a }, out(v, dir * 1.2)), m2 = make({ uniform: 0x1f7a4a, trousers: 0x17523a }, out(v, -dir * .6)), cop = make({ uniform: 0x1c2b4a, trousers: 0x14181f }, out(c, dir * .4));
      m1.to = spot(.75, -dir * .55); m2.to = spot(-.75, -dir * .7); cop.to = spot(-s * 1.9, -dir * 1.6); for (const e of I.ev) { e.quiet = true; e.v = e.a = 0; } go('help');
    }
  } else if (I.stage === 'help') {
    const there = I.crew.filter(q => q.there).length;
    if (!I.spoke && (there > 0 || I.wait > 8)) { I.spoke = I.wait; say(I.crew[0], 'Stay still, we\'ve got you.', 3.5); for (const q of I.crew.slice(0, 2)) q.lean = .42; }
    if (I.spoke && I.wait > I.spoke + 4 && !I.asked) { I.asked = true; say(I.crew[2], I.npc ? (I.legal ? 'They were on the crossing. That\'s a fine.' : 'Slow down around people, OK?') : I.legal ? 'They had the walk signal. This one\'s on the driver.' : 'You need to use the crossing next time, OK?', 4.5); }
    if (I.spoke && I.wait > I.spoke + 8.5) resolve();
  } else if (I.stage === 'leave') {
    if (I.wait > 1.5 && car.frozen) car.frozen = false;
    if (I.crew.length && (I.crew.every(q => q.there) || I.wait > 9)) { I.crew.forEach(dropPerson); I.crew = []; I.wait = 2; for (const e of I.ev) e.stop = dir * 230; }
    if (!I.crew.length) { for (const e of I.ev) move(e, dt); for (const e of I.ev.slice()) if (e.d * dir > (I.road.ring ? 118 : 205) || Math.hypot(e.cx - p.x, e.cz - p.z) > 120) { gone(e); I.ev.splice(I.ev.indexOf(e), 1); } if (!I.ev.length || I.wait > 60) { clearIncident(); return; } }
  }
  sig.hold = !I.road.ring && I.ev.some(e => e.v > .5 && Math.abs(e.d) < 70 && ((e.stop - e.d) * dir > 0) && (e.d * dir < 14) && e.stop * dir > -24);
}
function charge(amount, text) { const P = state.player; if (!P) return; const pay = Math.min(amount, P.money); P.money -= pay; P.save(); news(text + pay + '.', 6); }
export function resolve() { // also what skipping does
  if (!I || I.stage === 'leave') return; const { p, side, legal, road } = I; if (I.resolving) return; I.resolving = true;
  if (I.npc) { getUp(p); for (const q of I.crew) { q.lean = .02; q.to = q.home; q.via = [q.round]; q.watch = null; } if (I.crew[0]) say(I.crew[0], 'You\'re OK. Take it slowly.', 3.5); if (!I.ran) charge(legal ? 45 : 25, 'They\'re all right. Fine: $'); I.stage = 'leave'; I.wait = 0; return; }
  fade(() => {
    if (!I) return; const d = local(p.x, p.z)[1], at = pavement(...road.from(side * 8.6, road.ring || d > 19.5 ? d : 19.5)); /* at a junction, beside one road is still on the other */ p.down = false; p.x = at.x; p.z = at.z; p.vx = p.vz = 0;
    for (const q of I.crew) { q.lean = .02; q.to = q.home; q.via = [q.round]; q.watch = null; } go('leave');
    news(legal ? 'You\'re patched up. The driver got a ticket.' : 'You\'re patched up. The police let you off with a warning.', 6);
    if (I.crew[0]) say(I.crew[0], 'You\'re good to go. Take it easy!', 3.5);
  });
}
export function clearIncident() {
  if (!I) return; I.crew.forEach(dropPerson); I.ev.forEach(gone); I.car.frozen = false; if (I.npc) getUp(I.p); else I.p.down = false; I = null; sig.hold = false; hush();
}
export function soundIncident() {
  if (!I) return;
  for (const e of I.ev) siren(e, !e.quiet && state.speed > 0);
}
