// Optional work. Pick one from the job board (J). On foot: parcels, errands, tourists, photos. At the wheel: passengers, a courier round, time trials.
import { junctions } from '../../shared/island.js';
import { state } from '../../shared/state.js';
import { HALF, rot, pick } from '../../shared/layout.js';
import { visuals } from '../../shared/visuals.js';
import { signalAt } from '../../shared/signals.js';
import { dropPerson, person } from './playerWalk.js';
import { courier, race } from './carJobs.js';
import { errand, guide, photos } from './footJobs.js';
import { far, inside, kerb, nameOf, pay, sendAllHome, shopTo, tidy as tidyWork, waiting, walkAway, work } from './work.js';
import { shops } from '../../shared/state.js';
import { news } from '../ui/notices.js';
import { say } from '../ui/talk.js';
import { door } from '../sound/effects.js';

export const job = () => work.J;
export const target = () => work.J && work.J.to; // { x, z, name }

// ---- parcels: from one shop's counter to another's
const parcel = {
  id: 'parcel', title: 'Delivery', blurb: 'carry a parcel from one shop to another', car: false,
  start(P) {
    const open = shops.filter(inside), near = open.filter(s => far(s, P.me) > 12).sort((a, b) => far(a, P.me) - far(b, P.me)).slice(0, 6); if (!near.length) return null;
    const from = pick(near), ends = open.filter(s => s.trade !== from.trade && far(s, from) > 45), end = ends.length ? pick(ends) : null; if (!end) return null;
    news(`Delivery: pick up a parcel at ${nameOf(from)}.`, 6); return { kind: 'parcel', stage: 'fetch', from, end, to: shopTo(from), t: 0 };
  },
  counter(J, s) { return J.to.shop !== s ? '' : J.stage === 'fetch' ? 'Pick up the parcel' : 'Hand over the parcel'; },
  useCounter(J, s) {
    const P = state.player;
    if (J.stage === 'fetch') {
      const length = far(J.from, J.end); Object.assign(J, { stage: 'carry', to: shopTo(J.end), t: 0, par: length / 2.1 + 25, fee: Math.round(8 + length / 12) });
      if (!P.me.carry) { visuals.giveBag(P.me, s); P.me.carry = true; } news(`Take it to ${nameOf(J.end)}. Be quick for a tip.`, 6);
    } else { const extra = Math.round(J.fee * .5 * Math.max(0, Math.min(1, 2 - J.t / J.par))); pay(J.fee + extra, `Delivered. You earned $${J.fee}${extra ? ` and a $${extra} tip` : ''}.`, 'parcel'); }
  },
};

// ---- passengers: pick someone up at the kerb, drop them off
const beside = (c, at) => Math.abs(c.v) < .4 && Math.hypot(c.cx - at.x, c.cz - at.z) < 6.5;
function doorOf(c, p) { // the side of the car they are standing on
  const s = -(p.x - c.cx) * Math.sin(c.h) + (p.z - c.cz) * Math.cos(c.h) > 0 ? 1 : -1, w = s * (c.W / 2 + .4); return { x: c.cx - Math.cos(c.h) * .5 - Math.sin(c.h) * w, z: c.cz - Math.sin(c.h) * .5 + Math.cos(c.h) * w };
}
const ride = {
  id: 'ride', title: 'Passengers', blurb: 'give someone a lift, gently and on time', car: true,
  start(P) { const at = kerb(); if (!at) return null; P.car.bumps = P.car.reds = 0; news('Someone needs a lift. Pull up next to them.', 6); return { kind: 'ride', stage: 'pickup', who: waiting(at), at, to: { x: at.x, z: at.z, name: 'Passenger' }, t: 0 }; },
  step(J, dt, P) {
    const c = P.car;
    if (J.stage === 'pickup') {
      const w = J.who; w.watch = { x: c.cx, z: c.cz };
      if (P.mode === 'drive' && beside(c, w)) { w.to = doorOf(c, w); J.board = (J.board || 0) + dt; if (Math.hypot(w.to.x - w.x, w.to.z - w.z) < .5 || J.board > 5) {
        const end = kerb(J.at); dropPerson(w); door(c.cx, c.cz); if (!end) { work.J = null; return; }
        const length = far(J.at, end); Object.assign(J, { stage: 'drive', who: c, at: end, to: { x: end.x, z: end.z, name: 'Drop off' }, t: 0, par: length / 5 + 35, fee: Math.round(7 + length / 9) }); c.bumps = c.reds = 0; say(c, pick(['Thanks for stopping!', 'Hi! Not too fast, please.', 'Great, let\'s go.']), 3.5); } }
      else { w.to = { x: J.at.x, z: J.at.z }; J.board = 0; }
    } else if (P.mode === 'drive' && beside(c, J.at)) {
      const to = J.at, side = doorOf(c, to), w = person({}, side.x, side.z, c.h); door(c.cx, c.cz); w.script = true; walkAway(w, { x: to.x, z: to.z });
      const stars = Math.max(1, 5 - (c.bumps || 0) - (c.reds || 0) * 2 - (J.t > J.par * 1.6 ? 1 : 0)), extra = Math.round(J.fee * [0, 0, 0, .1, .3, .6][stars]);
      say(w, stars > 4 ? 'Perfect, thank you!' : stars > 2 ? 'Thanks. Bye!' : 'Never again!', 3.5); P.stars = [...(P.stars || []), stars].slice(-20);
      pay(J.fee + extra, `${stars} star${stars > 1 ? 's' : ''}. You earned $${J.fee}${extra ? ` and a $${extra} tip` : ''}.`, 'ride');
    }
  },
  stop(J) { if (J.stage === 'pickup') dropPerson(J.who); else say(J.who, 'OK, I\'ll get out here then.', 3); },
};

export const KINDS = [parcel, errand, guide, photos, ride, courier, race];
const kind = J => KINDS.find(k => k.id === J.kind);
export function startJob(id) { // no id: cancel the job in progress, or start the usual one for walking or driving
  const P = state.player;
  if (!id && work.J) { endJob(); news('Job cancelled.', 2.5); return; }
  const K = id ? KINDS.find(k => k.id === id) : P.mode === 'drive' ? ride : parcel; if (!K) return;
  if (K.car !== (P.mode === 'drive')) { news(K.car ? 'Get in your car for that one.' : 'That one is on foot. Get out of the car first.', 3.5); return; }
  if (K === ride && P.car.type === 'bike') { news('No room for a passenger on the bike. Take a car, or try a courier run or a time trial (J).', 5); return; }
  endJob(); work.J = K.start(P); if (!work.J) news('No work like that nearby right now. Try again in a moment.', 3.5);
}
export function jobBoard(close) { // what the job board offers: [label, note, action]
  const J = work.J, P = state.player;
  if (J) return [['Cancel: ' + kind(J).title, '', () => { close(); startJob(); }], ['Keep going', '', close]];
  const done = id => (P.done && P.done[id]) || 0;
  return KINDS.map(K => [`${K.title}: ${K.blurb}`, (K.car ? 'car' : 'on foot') + (done(K.id) ? ` · ${done(K.id)} done` : ''), () => { close(); startJob(K.id); }]);
}
export const atCounter = s => { const J = work.J, K = J && kind(J); return K && K.counter ? K.counter(J, s) : ''; }; // what the job wants at this counter
export function useCounter(s) { const J = work.J; kind(J).useCounter(J, s); }
export const jobHere = P => { const J = work.J, K = J && kind(J); return K && K.here ? K.here(J, P) : ''; }; // something to do right here, with E
export function useJob(P) { const J = work.J; kind(J).use(J, P); }
export function stepJob(dt) { const J = work.J; if (!J) return; J.t += dt; const K = kind(J); if (K.step) K.step(J, dt, state.player); }
export function endJob() { const J = work.J; work.J = null; if (J) { const K = kind(J); if (K.stop) K.stop(J); } }
export const tidy = tidyWork;
export function changedCar(old, c) { const J = work.J; if (J && J.who === old) J.who = c; } // the passenger moves over too
export function teleported(moved) { // no free lifts: a passenger gets out, a parcel's clock runs on. moved: the car, or metres walked for you
  const J = work.J; if (!J) return; if (typeof moved === 'number') { if (J.stage === 'carry') J.t += moved / 2.1; return; }
  if (J.kind === 'ride' && J.stage === 'drive') { endJob(); news('Your passenger took another taxi.', 4); }
  if (J.kind === 'race' || J.kind === 'courier') { work.J = null; news('Job cancelled.', 3); }
}
export function clearJobs() { endJob(); sendAllHome(); }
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
