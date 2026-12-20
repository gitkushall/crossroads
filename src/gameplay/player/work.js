// Shared by every job: the job in progress, paying, finding a spot on the pavement, sending helpers home.
import { kerbPoint } from '../../shared/island.js';
import { pick, rnd } from '../../shared/layout.js';
import { HOME, postsNear } from '../../shared/solids.js';
import { peds, state } from '../../shared/state.js';
import { trades } from '../../shared/trades.js';
import { EDGE } from './settings.js';
import { dropPerson, person, scripted } from './playerWalk.js';
import { till } from '../sound/effects.js';
import { news } from '../ui/notices.js';

export const work = { J: null }; // the job in progress, or null
export const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const nameOf = s => trades[s.trade][0];
export const inside = s => Math.max(Math.abs(s.x), Math.abs(s.z)) < EDGE - 20;
export const shopTo = s => ({ x: s.x + s.nx * .6, z: s.z + s.nz * .6, name: nameOf(s), shop: s });
export const where = () => { const P = state.player; return P.mode === 'drive' ? { x: P.car.cx, z: P.car.cz } : P.me; };
export const NAMES = ['Mrs Patel', 'Mr Okafor', 'Grandma Rose', 'Tom', 'Aisha', 'Mr Novak', 'Lena', 'Mr Silva', 'Priya', 'Old Mr Hughes', 'Sofia', 'Kwame'];
export const clock = t => `${Math.floor(Math.max(0, t) / 60)}:${String(Math.floor(Math.max(0, t) % 60)).padStart(2, '0')}`;

export function pay(amount, text, kind) {
  const P = state.player; P.money += amount; P.earned = (P.earned || 0) + amount; P.jobs = (P.jobs || 0) + 1;
  P.done = { ...(P.done || {}) }; P.done[kind] = (P.done[kind] || 0) + 1; till(); news(text, 7); work.J = null; P.save();
}
const arm = p => Math.abs(p.x) > Math.abs(p.z) ? Math.sign(p.x) : 2 * Math.sign(p.z);
export const timeFor = (a, b, spare) => Math.round((Math.abs(a.x - b.x) + Math.abs(a.z - b.z)) / 9 + spare + (arm(a) !== arm(b) ? 12 : 0)); // a fair clock: the streets run along x and z, and the lights in the middle take a while
export const beside = (c, at) => Math.abs(c.v) < .4 && Math.hypot(c.cx - at.x, c.cz - at.z) < 6.5; // stopped next to it
export const tip = (fee, t, par) => Math.round(fee * .6 * Math.max(0, Math.min(1, 2 - t / par))); // quick work earns up to 60% more

export function kerb(avoid, near, lo = 0, hi = 1e9) { // a clear bit of pavement beside a road; near: somewhere lo to hi metres from there
  for (let n = 0; n < 300; n++) {
    const { x, z, rx, rz } = kerbPoint(Math.floor(rnd(0, 4)), pick([-1, 1]), rnd(34, 165)), p = { x, z };
    if (near && (far(p, near) < lo || far(p, near) > hi)) continue;
    if (avoid && far(p, avoid) < 80 || far(p, HOME) < 16 || postsNear(x, z).some(o => Math.hypot(o.x - x, o.z - z) < o.rad + .6) || peds.some(o => Math.hypot(o.x - x, o.z - z) < .8)) continue;
    return { x, z, rx, rz };
  }
  return null;
}
export function waiting(at) { // someone standing at a spot, watching for you
  const w = person({}, at.x, at.z, Math.atan2(at.rz - at.z, at.rx - at.x)); w.script = true; w.to = { x: at.x, z: at.z }; w.watch = null; w.move = dt => scripted(w, dt); return w;
}
const leaving = []; // people who are done with you and walk out of the game once out of sight
export function walkAway(w, to = kerb(null, w, 25, 70) || { x: w.x, z: w.z }) { w.to = { x: to.x, z: to.z }; w.pace = 1.5; w.watch = null; w.move = dt => { scripted(w, dt); w.gone = (w.gone || 0) + dt; if (w.gone > 7) w.leave = true; }; leaving.push(w); }
export function tidy() { const me = state.player && where();
  for (let i = leaving.length - 1; i >= 0; i--) { const w = leaving[i]; if (w.leave && (!me || far(w, me) > 35) || w.gone > 90) { dropPerson(w); leaving.splice(i, 1); } } }
export function sendAllHome() { leaving.forEach(dropPerson); leaving.length = 0; }
