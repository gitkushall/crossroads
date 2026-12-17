// Optional work. On foot: carry a parcel from one shop to another. At the wheel: drive a passenger.
import { junctions, kerbPoint } from '../../shared/island.js';
import { state, shops, peds } from '../../shared/state.js';
import { HALF, rot, rnd, pick } from '../../shared/layout.js';
import { HOME, postsNear } from '../../shared/solids.js';
import { trades } from '../../shared/trades.js';
import { visuals } from '../../shared/visuals.js';
import { signalAt } from '../../shared/signals.js';
import { EDGE } from './settings.js';
import { person, scripted, dropPerson } from './playerWalk.js';
import { news } from '../ui/notices.js';
import { say } from '../ui/talk.js';
import { till, door } from '../sound/effects.js';

let J = null;
export const job = () => J;
export const target = () => J && J.to; // { x, z, name }
const nameOf = s => trades[s.trade][0], far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), inside = s => Math.max(Math.abs(s.x), Math.abs(s.z)) < EDGE - 20;
const shopTo = s => ({ x: s.x + s.nx * .6, z: s.z + s.nz * .6, name: nameOf(s), shop: s });
function pay(amount, text) { const P = state.player; P.money += amount; P.earned = (P.earned || 0) + amount; P.jobs = (P.jobs || 0) + 1; till(); news(text, 6); J = null; P.save(); }

export function startJob() {
  const P = state.player;
  if (J) { if (J.kind === 'ride' && J.stage === 'drive') say(J.who, 'OK, I\'ll get out here then.', 3); endJob(); news('Job cancelled.', 2.5); return; }
  if (P.mode === 'drive') ride(P); else parcel(P);
}
function parcel(P) {
  const open = shops.filter(inside), near = open.filter(s => far(s, P.me) > 12).sort((a, b) => far(a, P.me) - far(b, P.me)).slice(0, 6); if (!near.length) return;
  const from = pick(near), ends = open.filter(s => s.trade !== from.trade && far(s, from) > 45), end = ends.length ? pick(ends) : null; if (!end) return;
  J = { kind: 'parcel', stage: 'fetch', from, end, to: shopTo(from), t: 0 }; news(`Delivery: pick up a parcel at ${nameOf(from)}.`, 6);
}
export function atCounter(s) { // true if the job wants something here
  if (!J || J.kind !== 'parcel' || J.to.shop !== s) return ''; return J.stage === 'fetch' ? 'Pick up the parcel' : 'Hand over the parcel';
}
export function useCounter(s) {
  const P = state.player;
  if (J.stage === 'fetch') {
    const length = far(J.from, J.end); Object.assign(J, { stage: 'carry', to: shopTo(J.end), t: 0, par: length / 2.1 + 25, fee: Math.round(8 + length / 12) });
    if (!P.me.carry) { visuals.giveBag(P.me, s); P.me.carry = true; } news(`Take it to ${nameOf(J.end)}. Be quick for a tip.`, 6);
  } else { const tip = Math.round(J.fee * .5 * Math.max(0, Math.min(1, 2 - J.t / J.par))); pay(J.fee + tip, `Delivered. You earned $${J.fee}${tip ? ` and a $${tip} tip` : ''}.`); }
}
// ---- passengers
function kerb(avoid) { // a clear bit of pavement beside the road
  for (let n = 0; n < 60; n++) {
    const { x, z, rx, rz } = kerbPoint(Math.floor(rnd(0, 4)), pick([-1, 1]), rnd(34, 165));
    if (avoid && far({ x, z }, avoid) < 80 || far({ x, z }, HOME) < 16 || postsNear(x, z).some(o => Math.hypot(o.x - x, o.z - z) < o.rad + .6) || peds.some(p => Math.hypot(p.x - x, p.z - z) < .8)) continue;
    return { x, z, rx, rz };
  }
  return null;
}
function ride(P) {
  const at = kerb(); if (!at) return; const who = person({}, at.x, at.z, Math.atan2(at.rz - at.z, at.rx - at.x)); who.script = true; who.move = dt => scripted(who, dt); who.to = { x: at.x, z: at.z }; who.watch = null;
  J = { kind: 'ride', stage: 'pickup', who, at, to: { x: at.x, z: at.z, name: 'Passenger' }, t: 0 }; news('Someone needs a lift. Pull up next to them.', 6);
  P.car.bumps = P.car.reds = 0;
}
const beside = (c, at) => Math.abs(c.v) < .4 && Math.hypot(c.cx - at.x, c.cz - at.z) < 6.5;
function doorOf(c, p) { // the side of the car they are standing on
  const s = -(p.x - c.cx) * Math.sin(c.h) + (p.z - c.cz) * Math.cos(c.h) > 0 ? 1 : -1, w = s * (c.W / 2 + .4); return { x: c.cx - Math.cos(c.h) * .5 - Math.sin(c.h) * w, z: c.cz - Math.sin(c.h) * .5 + Math.cos(c.h) * w };
}
export function stepJob(dt) {
  if (!J) return; J.t += dt; const P = state.player, c = P.car;
  if (J.kind !== 'ride') return;
  if (J.stage === 'pickup') {
    const w = J.who; w.watch = { x: c.cx, z: c.cz };
    if (P.mode === 'drive' && beside(c, w)) { w.to = doorOf(c, w); J.board = (J.board || 0) + dt; if (Math.hypot(w.to.x - w.x, w.to.z - w.z) < .5 || J.board > 5) {
      const end = kerb(J.at); dropPerson(w); door(c.cx, c.cz); if (!end) { J = null; return; }
      const length = far(J.at, end); Object.assign(J, { stage: 'drive', who: c, at: end, to: { x: end.x, z: end.z, name: 'Drop off' }, t: 0, par: length / 5 + 35, fee: Math.round(7 + length / 9) }); c.bumps = c.reds = 0; say(c, pick(['Thanks for stopping!', 'Hi! Not too fast, please.', 'Great, let\'s go.']), 3.5); } }
    else { w.to = { x: J.at.x, z: J.at.z }; J.board = 0; }
  } else if (P.mode === 'drive' && beside(c, J.at)) {
    const to = J.at, side = doorOf(c, to), w = person({}, side.x, side.z, c.h); door(c.cx, c.cz); w.script = true; w.to = { x: to.x, z: to.z }; w.move = dt => { scripted(w, dt); w.gone = (w.gone || 0) + dt; if (w.gone > 7) w.leave = true; }; leaving.push(w);
    const stars = Math.max(1, 5 - (c.bumps || 0) - (c.reds || 0) * 2 - (J.t > J.par * 1.6 ? 1 : 0)), tip = Math.round(J.fee * [0, 0, 0, .1, .3, .6][stars]);
    say(w, stars > 4 ? 'Perfect, thank you!' : stars > 2 ? 'Thanks. Bye!' : 'Never again!', 3.5); P.stars = [...(P.stars || []), stars].slice(-20);
    pay(J.fee + tip, `${stars} star${stars > 1 ? 's' : ''}. You earned $${J.fee}${tip ? ` and a $${tip} tip` : ''}.`);
  }
}
const leaving = []; // people who got out and walk out of the game once they are out of sight
export function tidy(dt) { const me = state.player && (state.player.mode === 'drive' ? { x: state.player.car.cx, z: state.player.car.cz } : state.player.me);
  for (let i = leaving.length - 1; i >= 0; i--) { const w = leaving[i]; if (w.leave && (!me || far(w, me) > 35) || w.gone > 90) { dropPerson(w); leaving.splice(i, 1); } } }
export function endJob() { if (J && J.kind === 'ride' && J.stage === 'pickup') dropPerson(J.who); J = null; }
export function changedCar(old, c) { if (J && J.who === old) J.who = c; } // the passenger moves over too
export function teleported(moved) { // no free lifts: a passenger gets out, a parcel's clock runs on. moved: the car, or metres walked for you
  if (!J) return; if (typeof moved === 'number') { if (J.stage === 'carry') J.t += moved / 2.1; return; }
  if (J.kind === 'ride' && J.stage === 'drive') { endJob(); news('Your passenger took another taxi.', 4); }
}
export function clearJobs() { endJob(); leaving.forEach(dropPerson); leaving.length = 0; }
// ---- driving over a stop line on red
export function watchLights(c) {
  const fx = c.cx + Math.cos(c.h) * c.L / 2, fz = c.cz + Math.sin(c.h) * c.L / 2;
  for (let j = 0; j < junctions.length; j++) for (let k = 0; k < 4; k++) {
    const [x, z] = rot(-k, fx - junctions[j][0], fz - junctions[j][1]); if (x < 0 || x > HALF || z < 10 || z > 30) continue;
    const was = c.line; c.line = z; if (was != null && was >= 17.6 && z < 17.6 && signalAt(j, k % 2) === 'R') { c.reds = (c.reds || 0) + 1; return true; } return false;
  }
  c.line = null; return false;
}
export const atRedLight = c => junctions.some(([a, b], j) => [0, 1, 2, 3].some(k => { const [x, z] = rot(-k, c.cx - a, c.cz - b); return z > 12 && z < (j ? 60 : 100) && x > 0 && x < HALF && signalAt(j, k % 2) !== 'G'; }));
