// Work at the wheel: a courier round, fragile cargo and time trials. (Passengers live in passengers.js.)
import { BEND, OUTER, RING, loop, outerLoop } from '../../shared/island.js';
import { pick, rot } from '../../shared/layout.js';
import { state } from '../../shared/state.js';
import { beside, clock, far, kerb, pay, timeFor, work } from './work.js';
import { hushNews, news } from '../ui/notices.js';
import { door, thud, till } from '../sound/effects.js';

// ---- courier: three parcels, three stops, and a clock on each
export const courier = {
  id: 'courier', title: 'Courier run', blurb: 'Three parcels, each on the clock', car: true,
  start(P) {
    const stops = []; let from = { x: P.car.cx, z: P.car.cz }, length = 0;
    for (let n = 0; n < 40 && stops.length < 3; n++) { const at = kerb(null, from, 50, 150) || kerb(); if (!at) return null; if (stops.some(s => far(s, at) < 40)) continue; at.time = timeFor(from, at, stops.length ? 20 : 26); length += far(from, at); stops.push(at); from = at; }
    if (stops.length < 3) return null;
    news('Three parcels. Stop beside each marker in time.', 5);
    return { kind: 'courier', stops, i: 0, to: { x: stops[0].x, z: stops[0].z, name: '' }, t: 0, hold: 0, left: stops[0].time, quick: 0, fee: Math.round(14 + length / 9) };
  },
  step(J, dt, P) {
    const c = P.car, at = J.stops[J.i]; J.left -= dt; J.to.name = `Parcel ${J.i + 1} of 3 · ${J.left > 0 ? clock(J.left + .99) : 'late'}`;
    if (P.mode === 'drive' && beside(c, at)) J.hold += dt; else J.hold = 0;
    if (J.hold < 1.2) return; door(c.cx, c.cz); const part = Math.round(J.fee * .3), intime = J.left + J.hold > 0; J.i++; J.hold = 0; if (intime) J.quick++;
    if (J.i < J.stops.length) { const n = J.stops[J.i]; J.to = { x: n.x, z: n.z, name: '' }; J.left = n.time; news(intime ? `On time: $${part} tip.` : 'Late. No tip.', 3); return; }
    const extra = J.quick === 3 ? J.fee : J.quick * part;
    pay(J.fee + extra, J.quick === 3 ? `All on time: double pay, $${J.fee + extra}!` : `${J.quick} of 3 on time. You earned $${J.fee}${extra ? ` and $${extra} in tips` : ''}.`, 'courier');
  },
};

// ---- fragile cargo: every knock breaks a bit more, and so does braking or cornering too hard
const BREAKABLE = ['Wedding cake', 'Fish tank', 'China vase', 'Chandelier', 'Crate of eggs', 'Antique mirror'];
export const fragile = {
  id: 'fragile', title: 'Fragile cargo', blurb: 'Drive gently. Bumps break it', car: true, seats: true,
  start(P) {
    const c = P.car, at = kerb(null, { x: c.cx, z: c.cz }, 30, 130) || kerb(), end = at && kerb(null, at, 110, 300); if (!end) return null; const item = pick(BREAKABLE);
    news(`Pick up the ${item.toLowerCase()}. Then drive gently.`, 5); return { kind: 'fragile', stage: 'fetch', item, at, end, to: { x: at.x, z: at.z, name: item }, t: 0, hold: 0, whole: 1, fee: Math.round(16 + far(at, end) / 6) };
  },
  step(J, dt, P) {
    const c = P.car, dv = J.vx == null ? 0 : Math.hypot(c.vx - J.vx, c.vz - J.vz), kerbed = (c.kerbT || 0) > (J.kerbT || 0) + .1; J.vx = c.vx; J.vz = c.vz; J.kerbT = c.kerbT || 0; J.told = (J.told || 0) - dt;
    if (P.mode === 'drive' && beside(c, J.stage === 'fetch' ? J.at : J.end)) J.hold += dt; else J.hold = 0;
    if (J.stage === 'fetch') { if (J.hold > 1.2) { door(c.cx, c.cz); hushNews(); Object.assign(J, { stage: 'carry', hold: 0, t: 0, to: { x: J.end.x, z: J.end.z, name: '' } }); } return; }
    const pull = dv / dt, knock = P.mode === 'drive' && dv > .8 && pull > 25;
    J.whole -= knock ? dv * .09 : (pull > 7 && pull < 25 ? (pull - 7) * dt * .012 : 0) + (kerbed ? .04 : 0);
    if (J.whole < .3) { work.J = null; thud(.5, c.cx, c.cz); news(`The ${J.item.toLowerCase()} is in pieces. No pay.`, 5); return; }
    if ((knock || kerbed) && J.told <= 0) { J.told = 3; news(pick(['Careful!', 'Something cracked.', 'That did not sound good.']), 2); }
    J.to.name = `${J.item} ${Math.round(J.whole * 100)}%`; if (J.hold < 1.2) return; door(c.cx, c.cz);
    const fee = Math.round(J.fee * J.whole), extra = Math.round(J.fee * (J.whole >= .9 ? .6 : J.whole >= .75 ? .25 : 0));
    pay(fee + extra, `${J.whole >= .9 ? 'Perfect' : J.whole >= .75 ? 'A few scratches' : 'Badly damaged'}: $${fee}${extra ? ` and a $${extra} tip` : ''}.`, 'fragile');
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
  id: 'race', title: 'Time trial', blurb: 'Checkpoints against the clock', car: true,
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
