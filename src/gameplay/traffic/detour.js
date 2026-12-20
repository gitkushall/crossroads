// Going round something that stands in the lane: your parked car, or a wreck. Drivers swing into the lane beside it and back again.
// c.detour: { side, s1, s2, D }: from s1 the middle of the car moves `side` metres across over D metres of road, and from s2 it moves back.
// c.keep: the room a driver leaves in front to be able to swing out.
// c.back: how many metres a driver still has to reverse, having stopped too close to swing out.
import { junctions } from '../../shared/island.js';
import { BOX, LW } from '../../shared/layout.js';
import { cars } from '../../shared/state.js';

const prj = { s: 0, d: 0, sd: 0 };
const ramp = u => u <= 0 ? 0 : u >= 1 ? 1 : u * u * u * (10 - 15 * u + 6 * u * u);
const reach = r => { let a = 0, b = 1; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (ramp(m) < r) a = m; else b = m; } return b; }; // how far along the swing this share of it is done
export const offAt = (d, s) => d.side * ramp((s - d.s1) / d.D) * (1 - ramp((s - d.s2) / d.D));
export const detourSpeed = (c, v0) => { const d = c.detour, s = c.s - c.L / 2; return Math.min(v0, s < d.s1 + d.D || s > d.s2 - 6 ? d.D * .33 : 9); };

function outline(P, o, from, to) { // where the thing in the way lies: along the road, and across it
  let a = 1e9, b = -1e9, lo = 1e9, hi = -1e9;
  for (let j = 0; j < 16; j += 2) { const r = P.project(o.pts[j], o.pts[j + 1], from, to, prj); if (!r) continue; a = Math.min(a, r.s); b = Math.max(b, r.s); lo = Math.min(lo, r.sd); hi = Math.max(hi, r.sd); }
  return b < a ? null : { a, b, lo, hi };
}
function queueOf(c, at) { // more standing things close behind the first: go round them all at once
  for (let n = 0; n < 3; n++) { const b = at.b; for (const o of cars) if (o.stands && o !== c && o !== c.lead) { const q = outline(c.path, o, c.s - 1, at.b + 24); if (q && q.b > at.b && q.lo < c.W / 2 + .3 && q.hi > -c.W / 2 - .3) Object.assign(at, { b: q.b, lo: Math.min(at.lo, q.lo), hi: Math.max(at.hi, q.hi) }); } if (at.b === b) break; }
}
function laneClear(c, side, end) { // is there room beside me, and does nobody come up fast from behind?
  for (const o of cars) {
    if (o === c || o === c.lead) continue; const dx = o.cx - c.cx, dz = o.cz - c.cz; if (dx * dx + dz * dz > 4900) continue;
    const r = c.path.project(o.cx, o.cz, c.s - 60, end + 12, prj); if (!r || Math.abs(r.sd - side) > (c.W + o.W) / 2 + .45 && !(o.detour && r.s < c.s)) continue;
    const ahead = r.s - o.L / 2 - c.s, behind = c.s - c.L - r.s - o.L / 2;
    if (ahead > (o.stands ? 1e9 : 4)) continue;
    if (o.lead === c && o.v < .3 && behind > .6) continue; // stopped behind me, perhaps half-way across the line: it waits until I have gone
    if (behind < 2.5 + Math.max(0, o.v - c.v) * 1.1 + o.v * o.v / 6) return false;
  }
  return true;
}
function finishChange(c, o, gap, dt) { // caught half-way through a lane change: back up if need be, then finish it
  if (c.v > .1) { c.stuck = 0; return; } if ((c.stuck = (c.stuck || 0) + dt) < 1.5) return;
  const at = outline(c.path, o, c.s - 1, c.s + gap + o.L + 6), from = c.off; if (!at || !from) return;
  const left = Math.max(0, from > 0 ? at.lo - c.W / 2 - .35 : -at.hi - c.W / 2 - .35), share = 1 - left / Math.abs(from), room = at.a - c.s - .2, D = Math.max(5, 5.4 * Math.sqrt(Math.abs(from))) * (c.L > 7 ? 1.8 : 1), u = share > 0 ? reach(Math.min(1, share)) : 0;
  if (room < u * D) { c.back = Math.min(12, u * D - room + .3); return; }
  if (!laneClear(c, 0, at.b + c.L)) return;
  c.detour = { side: from, s1: -1e9, s2: c.s - c.L / 2, D }; c.lcU = 1; c.stuck = 0;
}
// Called while c.lead stands in the way.
export function planDetour(c, gap, dt) {
  const o = c.lead; if (o && o.stands && c.lcU < 1 && !c.detour && !(c.back > 0) && !c.frozen) { finishChange(c, o, gap, dt); return; }
  if (!o || !o.stands || c.detour || c.back > 0 || c.on === 'link' || c.lcU < 1 || c.frozen || c.give || gap > 45) { if (!o || !o.stands) c.stuck = c.keep = 0; return; }
  if (c.v < .5) c.stuck = (c.stuck || 0) + dt;
  if ((c.plan = (c.plan || 0) - dt) > 0) return; c.plan = .3;
  const P = c.path, at = outline(P, o, c.s - 1, c.s + gap + o.L + 6); if (!at) return; queueOf(c, at);
  const side = c.lane === 0 ? LW : -LW, need = (side > 0 ? at.hi : -at.lo) + c.W / 2 + .35; if (need > LW + .1) { c.keep = 0; return; } // it blocks both lanes
  const u = reach(Math.min(1, Math.max(.05, need / LW))), big = c.L > 7, least = big ? (c.stuck > 12 ? 13 : 18) : 9.5, /* a truck turns sharper once it has waited a while */ room = at.a - c.s - .2, D = Math.min(Math.max(least, c.v * 2.6), room / u);
  c.keep = Math.max(0, least * u + .5 - c.s0);
  if (D < least) { if (c.v < .1 && c.stuck > 1.5 && laneClear(c, side, at.b + 12)) c.back = Math.min(big ? 12 : 7, least * u - room + .3); return; }
  const s1 = at.a - .2 - c.L / 2 - u * D; if (s1 > c.s - c.L / 2 + c.v * .8 + 1.5) return; // not yet
  const s2 = Math.max(s1 + D, at.b + c.L / 2 + .6 - (1 - u) * D), end = s2 + D + c.L / 2;
  if (!c.on && (c.route !== 'S' && c.s < P.boxS && end > P.boxS || end > P.len - 5)) return; // must turn first
  if (!laneClear(c, side, end)) return;
  c.detour = { side, s1, s2, D }; c.turn = null; c.stuck = c.keep = 0;
}
export function holdBack(c, gap) { // still swinging out: look over the shoulder once more, and wait on my side of the line if somebody comes
  const d = c.detour; if (!d) return gap; const left = d.s1 + d.D * .3 - (c.s - c.L / 2);
  return left > 0 && d.s1 > -1e8 && !laneClear(c, d.side, d.s2) ? Math.min(gap, left + c.s0 * .6) : gap;
}
export function moveOver(c, dt) { // after the car has moved along: its place across the road
  const d = c.detour, s = c.s - c.L / 2, off = offAt(d, s); c.latv = (off - c.off) / dt; c.off = off;
  if (s > d.s2 + d.D) { c.detour = null; c.off = c.latv = 0; }
}
function roomBehind(c, people) {
  const rx = c.pts[2], rz = c.pts[3]; if (junctions.some(([x, z]) => Math.abs(rx - x) < BOX + 1 && Math.abs(rz - z) < BOX + 1)) return 0; // never back into a junction
  let best = 99;
  for (const o of cars) { if (o === c) continue; const dx = o.cx - c.cx, dz = o.cz - c.cz; if (dx * dx + dz * dz > 900) continue; 
    for (let j = 0; j < 16; j += 2) for (const t of [0, 1.2]) { const r = c.path.project(o.pts[j] + Math.cos(o.h) * o.v * t, o.pts[j + 1] + Math.sin(o.h) * o.v * t, c.s - c.L - 24, c.s - c.L * .6, prj); if (r && r.d < c.W / 2 + .35) best = Math.min(best, c.s - c.L - r.s); } // where it is, and where it is going
  }
  for (const p of people) { const r = c.path.project(p.x, p.z, c.s - c.L - 10, c.s, prj); if (r && r.d < c.W / 2 + .8) best = Math.min(best, c.s - c.L - r.s - .6); }
  return best;
}
export function reverse(c, dt, people) { // back up gently; whoever stands close behind does the same if they can
  const room = roomBehind(c, people); if (room < .9) { c.v = 0; if ((c.backT = (c.backT || 0) + dt) > 6) c.back = c.backT = 0; return; }
  c.v = Math.max(-1.3, c.v - 1.2 * dt, -Math.sqrt(2 * c.back) - .05); c.back += c.v * dt; c.s += c.v * dt; c.a = 0; if (c.back <= .02) { c.back = c.backT = 0; c.v = 0; }
}
export const makeRoom = (c, gap) => { const o = c.lead; if (o && o.back > 0 && gap < 2.6 && c.v < .1 && !(c.back > 0) && !c.on === !o.on) c.back = Math.min(8, o.back + .3); };
// Someone has been waiting to get past: every other driver in the free lane holds back and lets them in.
let askers = [];
export function whoAsks() { askers = cars.filter(c => c.detour ? c.s - c.L / 2 < c.detour.s1 + c.detour.D * .6 : c.stuck > 2.5); }
export function letIn(c, gap) {
  if (!askers.length || c.detour || c.on === 'link') return gap;
  for (const a of askers) {
    if (a === c || !a.detour && (c.id + a.id) % 2 && a.stuck < 14 || (a.cx - c.cx) ** 2 + (a.cz - c.cz) ** 2 > 2500) continue;
    const r = c.path.project(a.cx, a.cz, c.s, c.s + 40, prj); if (!r || r.d < LW * (a.detour ? .3 : .6) || r.d > LW * 1.4 || Math.cos(a.h - c.h) < .9) continue;
    const g = r.s - a.L / 2 - 3.5 - c.s; if (g > 0 && c.v * c.v / (2 * g) < 2.4) gap = Math.min(gap, g);
  }
  return gap;
}
