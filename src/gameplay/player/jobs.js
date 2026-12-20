// Optional work. Pick one from the job board (J). At the wheel: passengers, rush fares, fragile cargo, a courier round, time trials. On foot: parcels, errands, tourists, photos.
import { junctions } from '../../shared/island.js';
import { state } from '../../shared/state.js';
import { HALF, rot, pick } from '../../shared/layout.js';
import { visuals } from '../../shared/visuals.js';
import { signalAt } from '../../shared/signals.js';
import { courier, fragile, race } from './carJobs.js';
import { ride, rush } from './passengers.js';
import { errand, guide, photos } from './footJobs.js';
import { far, inside, nameOf, pay, sendAllHome, shopTo, tidy as tidyWork, work } from './work.js';
import { shops } from '../../shared/state.js';
import { news } from '../ui/notices.js';

export const job = () => work.J;
export const target = () => work.J && work.J.to; // { x, z, name }

// ---- parcels: from one shop's counter to another's
const parcel = {
  id: 'parcel', title: 'Delivery', blurb: 'Carry a parcel to another shop', car: false,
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

export const KINDS = [ride, rush, fragile, courier, race, parcel, errand, guide, photos]; // the car jobs first
const kind = J => KINDS.find(k => k.id === J.kind);
export function startJob(id) { // no id: cancel the job in progress, or start the usual one for walking or driving
  const P = state.player;
  if (!id && work.J) { endJob(); news('Job cancelled.', 2.5); return; }
  const K = id ? KINDS.find(k => k.id === id) : P.mode === 'drive' ? ride : parcel; if (!K) return;
  if (K.seats && P.car.type === 'bike') { news('Not on the bike. Take a car, or try a courier run.', 4); return; }
  if (K.car !== (P.mode === 'drive')) { news(K.car ? (P.car.type === 'bike' ? 'Get on your bike for that one.' : 'Get in your car for that one.') : 'That one is on foot. Get out of the car first.', 3.5); return; }
  endJob(); work.J = K.start(P); if (!work.J) news('No work like that nearby right now. Try again in a moment.', 3.5);
}
export function jobBoard(close) { // what the job board offers: [label, note, action]
  const J = work.J, P = state.player;
  if (J) return [['Cancel: ' + kind(J).title, '', () => { close(); startJob(); }], ['Keep going', '', close]];
  const done = id => (P.done && P.done[id]) || 0, bike = P.car.type === 'bike', where = K => !K.car ? 'on foot' : !bike ? 'car' : K.seats ? 'needs a car' : 'bike';
  const list = bike ? [...KINDS.filter(K => !K.seats), ...KINDS.filter(K => K.seats)] : KINDS; // on the bike, what you can't do comes last
  return list.map(K => [`${K.title}\n${K.blurb}`, where(K) + (done(K.id) ? ` · ${done(K.id)} done` : ''), () => { close(); startJob(K.id); }]);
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
  if (!kind(J).car || J.stage === 'pickup' || J.stage === 'fetch') return;
  if (J.stage === 'drive') { endJob(); news('Your passenger took another taxi.', 4); } else { work.J = null; news('Job cancelled.', 3); }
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
