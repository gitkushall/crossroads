// Work at the wheel: a courier round and time trials. (Passengers live in jobs.js.)
import { BEND, OUTER, RING, loop, outerLoop } from '../../shared/island.js';
import { rot } from '../../shared/layout.js';
import { state } from '../../shared/state.js';
import { clock, far, kerb, pay, tip, work } from './work.js';
import { news } from '../ui/notices.js';
import { door, till } from '../sound/effects.js';

const beside = (c, at) => Math.abs(c.v) < .4 && Math.hypot(c.cx - at.x, c.cz - at.z) < 6.5;

// ---- courier: three parcels, three stops
export const courier = {
  id: 'courier', title: 'Courier run', blurb: 'drop three parcels at the kerb', car: true,
  start(P) {
    const stops = []; let from = { x: P.car.cx, z: P.car.cz }, length = 0;
    for (let n = 0; n < 40 && stops.length < 3; n++) { const at = kerb(null, from, 50, 150); if (!at) return null; if (stops.some(s => far(s, at) < 40)) continue; length += far(from, at); stops.push(at); from = at; }
    if (stops.length < 3) return null;
    P.car.bumps = 0; news('Courier run: three parcels. Stop beside each marker.', 6);
    return { kind: 'courier', stops, i: 0, to: { x: stops[0].x, z: stops[0].z, name: 'Parcel 1 of 3' }, t: 0, hold: 0, fee: Math.round(14 + length / 9), par: length / 7 + 45 };
  },
  step(J, dt, P) {
    const c = P.car, at = J.stops[J.i];
    if (P.mode === 'drive' && beside(c, at)) J.hold += dt; else J.hold = 0;
    if (J.hold < 1.2) return; door(c.cx, c.cz); J.i++; J.hold = 0;
    if (J.i < J.stops.length) { const n = J.stops[J.i]; J.to = { x: n.x, z: n.z, name: `Parcel ${J.i + 1} of 3` }; news(`Parcel ${J.i} delivered.`, 3); return; }
    const bumps = c.bumps || 0, extra = Math.max(0, tip(J.fee, J.t, J.par) - bumps * 3);
    pay(J.fee + extra, `All parcels delivered: $${J.fee}${extra ? ` and a $${extra} bonus` : ''}${bumps ? ` (${bumps} bump${bumps > 1 ? 's' : ''} cost you)` : ''}.`, 'courier');
  },
};

// ---- time trial: checkpoints along the roads, against the clock
const ROADS = []; // points in the middle of the roads, where checkpoints can go
for (let k = 0; k < 4; k++) for (let d = 30; d <= OUTER - 20; d += 25) ROADS.push(rot(k, 0, d));
for (const r of [RING, OUTER]) for (let k = 0; k < 4; k++) for (let t = -(r - BEND) + 10; t < r - BEND - 5; t += 25) ROADS.push(rot(k, t, r)); // the straight sides of both ring roads
for (let i = 0; i < loop.length; i += 8) ROADS.push(loop[i], outerLoop[i]); // and their corners
function route(c) {
  const cps = []; let from = { x: c.cx, z: c.cz }, length = 0;
  for (let i = 0; i < 5; i++) {
    const fits = p => { const d = far(p, from); return d > (i ? 70 : 40) && d < (i ? 170 : 120) && cps.every(q => far(q, p) > 60); }, ahead = p => (p.x - c.cx) * Math.cos(c.h) + (p.z - c.cz) * Math.sin(c.h) > 0;
    let ok = ROADS.map(([x, z]) => ({ x, z })).filter(fits); if (!i && ok.some(ahead)) ok = ok.filter(ahead); // start ahead of the car if the roads allow
    if (!ok.length) return [null, 0]; const p = ok[Math.floor(Math.random() * ok.length)]; length += far(from, p); cps.push(p); from = p;
  }
  return [cps, length];
}
const MEDALS = [['gold', 45], ['silver', 28], ['bronze', 15]];
export const race = {
  id: 'race', title: 'Time trial', blurb: 'race through checkpoints against the clock', car: true,
  start(P) {
    const c = P.car; let cps = null, length = 0;
    for (let n = 0; n < 40 && !cps; n++) [cps, length] = route(c); // a random route can run into a dead end: draw another
    if (!cps) return null;
    c.bumps = 0; c.reds = 0; news('Time trial! Five checkpoints. Every bump costs 2 seconds, every red light 5.', 5);
    return { kind: 'race', cps, i: 0, t: -3.5, count: 4, to: { ...cps[0], name: '' }, par: length / 13 + 8 };
  },
  step(J, dt, P) {
    const c = P.car; if (P.mode !== 'drive') { work.J = null; news('You left the car. Time trial over.', 4); return; }
    if (J.t < 0) { const n = Math.ceil(-J.t); if (n < J.count) { J.count = n; news(n > 0 ? String(n) : 'Go!', 1); if (n === 0) till(); } }
    if (J.t >= 0 && J.count > 0) { J.count = 0; news('Go!', 1.2); till(); }
    J.to.name = `Checkpoint ${J.i + 1} of 5 · ${clock(J.t)}`;
    if (J.t < 0 || Math.hypot(c.cx - J.cps[J.i].x, c.cz - J.cps[J.i].z) > 11) return;
    J.i++; till();
    if (J.i < J.cps.length) { J.to = { ...J.cps[J.i], name: '' }; return; }
    const bumps = c.bumps || 0, reds = c.reds || 0, total = J.t + bumps * 2 + reds * 5, m = total <= J.par ? 0 : total <= J.par * 1.2 ? 1 : total <= J.par * 1.45 ? 2 : 3;
    const P2 = state.player; if (m < 3) { P2.medals = { ...(P2.medals || {}) }; P2.medals[MEDALS[m][0]] = (P2.medals[MEDALS[m][0]] || 0) + 1; }
    const how = `${clock(total)}${bumps || reds ? ` with penalties (${clock(J.t)} on the clock)` : ''}`;
    pay(m < 3 ? MEDALS[m][1] : 3, m < 3 ? `${MEDALS[m][0][0].toUpperCase() + MEDALS[m][0].slice(1)}! ${how}. You won $${MEDALS[m][1]}.` : `${how}: too slow for a medal. $3 for trying. Gold needs ${clock(J.par)}.`, 'race');
  },
};
