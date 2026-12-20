// The two ring roads: cars going round both ways, turning on and off the main roads, and the lights at the eight side junctions.
// c.on is 'ring' (following a loop) or 'link' (turning at a side junction); cars on the main roads have neither.
import { ARM, BOX, HALF, LANES, STOP, clamp, rnd, rot } from '../../shared/layout.js';
import { BEND, OUTER, RING, junctions } from '../../shared/island.js';
import { signalAt } from '../../shared/signals.js';
import { cars, peds, state } from '../../shared/state.js';
import { PATHS, Path, routePoints, yieldFor } from './paths.js';

const LEAD = 60, RADII = [RING, OUTER]; // a turn starts and ends LEAD metres from the middle of its junction
// ---------- paths ----------
export const RINGS = RADII.map(radius => [1, -1].map(dir => LANES.map(off => { // dir 1 keeps to the outside of the loop, -1 to the inside: everyone drives on the right
  const pts = [], R = BEND + dir * off, T = radius - BEND, Q = 2 * T + R * Math.PI / 2;
  for (let n = 0; n < 12; n++) { const k = dir * n; // three laps, so there is always road ahead and behind
    pts.push(rot(k, 0, radius + dir * off)); for (let i = 0; i <= 40; i++) { const a = i * Math.PI / 80; pts.push(rot(k, dir * (T + R * Math.sin(a)), T + R * Math.cos(a))); } }
  return Object.assign(new Path(pts), { Q, dir, stopS: -1, boxS: -1, route: 'S' });
})));
const links = new Map();
function link(ring, k, a, route) { // a: which way you arrive. 0 from the sea, 2 from the centre, 1 and 3 round the ring
  const id = `${ring} ${k} ${a} ${route}`; let P = links.get(id); if (P) return P;
  const pts = routePoints(route, route === 'L' ? 0 : 1, LEAD), [x0, z0] = rot(k, 0, RADII[ring]), local = new Path(pts); P = new Path(pts.map(([x, z]) => { const [X, Z] = rot(k + a, x, z); return [X + x0, Z + z0]; }));
  Object.assign(P, { LX: local.X, stopS: LEAD - STOP, boxS: LEAD - BOX, route, outS: P.len - LEAD + 13 }); links.set(id, P); return P;
}
const tmp = { x: 0, z: 0, h: 0 }, prj = { s: 0, d: 0, sd: 0 };
function hop(c, P, guess) { c.path.at(c.s, tmp); const r = P.project(tmp.x, tmp.z, guess - 6, guess + 6, prj); if (!r) return false; c.s = r.s; c.path = P; return true; } // same spot, next path
const heavy = c => c.type === 'bus' || c.type === 'truck';
const onRing = r => { let n = 0; for (const c of cars) if (c.on && c.ring === r) n++; return n; };
export const ringTarget = r => Math.round([20, 34][r] * Math.min(1.7, state.trafficMul));

function takeLink(c, ring, k, arrive, route, s) {
  const P = link(ring, k, arrive, route); if (!hop(c, P, s)) return false;
  Object.assign(c, { on: 'link', ring, k: -9, side: k, arrive, route, want: route, stopDec: null, committed: false, rtor: false, off: 0, yieldS: route === 'L' ? yieldFor(P, c.W) : 0 }); return true;
}
// Main road: some drivers turn off at a side junction instead of carrying on.
export function maybeTurnOff(c) {
  if (c.lcU < 1 || c.want !== c.route || heavy(c)) return;
  const P = c.path, inward = c.s < P.boxS, z = inward ? ARM - c.s : ARM - (P.len - c.s);
  for (let r = 0; r < 2; r++) {
    const s = inward ? LEAD - (z - RADII[r]) : LEAD - (RADII[r] - z); if (s < 1 || s > 9) continue;
    const id = r * 2 + +inward; if (c.asked === id) return; c.asked = id;
    if (Math.random() > .34 * clamp(2 - onRing(r) / Math.max(1, ringTarget(r)), 0, 1.6)) return;
    const k = Math.abs(c.cx) > Math.abs(c.cz) ? (c.cx > 0 ? 1 : 3) : c.cz > 0 ? 0 : 2; takeLink(c, r, k, inward ? 0 : 2, c.lane === 0 ? 'L' : 'R', s); return;
  }
}
function leaveLink(c) { // the turn is finished: join whatever road this is
  const { side: k, ring, route, path: P } = c, R = RADII[ring], e = LEAD - (P.len - c.s), b = (c.arrive + (route === 'R' ? 1 : 3)) % 4, lane = route === 'R' ? 1 : 0;
  if (b % 2) { const dir = b === 1 ? 1 : -1, W = RINGS[ring][dir === 1 ? 0 : 1][lane], n = dir === 1 ? k : (4 - k) % 4; if (hop(c, W, (4 + n) * W.Q + e)) joinRing(c, ring, dir, lane); return; }
  const inward = b === 2, arm = inward ? k : (k + 2) % 4;
  let next = 'S'; if (inward && !heavy(c) && Math.random() < .4) next = lane ? 'R' : 'L';
  if (!hop(c, PATHS[arm][next === 'S' ? 'S' + lane : next], inward ? ARM - R + e : ARM + R + e)) return;
  Object.assign(c, { on: null, k: arm, lane, route: next, want: next, stopDec: null, committed: false, counted: !inward, asked: -1, lcCool: rnd(4, 9), yieldS: next === 'L' ? yieldFor(PATHS[arm].L, c.W) : 0 });
}
export function joinRing(c, ring, dir, lane) { Object.assign(c, { on: 'ring', ring, k: -9, dir, lane, route: 'S', want: 'S', next: null, stopDec: null, side: -1, committed: false }); }

// ---------- rules at the side junctions ----------
const busy = junctions.map(() => [false, false]), lefts = junctions.map(() => [0, 0, 0, 0]); // lefts: a car that came from this arm is turning left across the others
const axisOf = c => c.on === 'link' ? (c.side + c.arrive) % 2 : +(Math.abs(Math.cos(c.h)) > .7); // 0 north-south, 1 east-west
export function lookAtJunctions() { // who is in the middle of each one right now
  for (const b of busy) b[0] = b[1] = false; for (const l of lefts) l.fill(0);
  for (const c of cars) if (c.on === 'link' && c.committed && c.s - c.L < c.yieldS + 11) lefts[1 + c.ring * 4 + c.side][(c.side + c.arrive) % 4] = 1;
  for (const c of cars) if (!c.stands) for (let j = 1; j < junctions.length; j++) { const [x, z] = junctions[j]; if (Math.abs(c.cx - x) < BOX + 1 + c.L * .3 && Math.abs(c.cz - z) < BOX + 1 + c.L * .3 && (Math.abs(c.cx - x) < HALF + 3 && Math.abs(c.cz - z) < HALF + 3 || Math.max(Math.abs(c.fx - x), Math.abs(c.fz - z)) < BOX - 1)) busy[j][axisOf(c)] = true; }
}
function oncoming(c) { // turning left: is anybody coming the other way, or walking over the street I want?
  const f = c.side + c.arrive, over = (1 + c.ring * 4 + c.side) * 4 + (f + 3) % 4; if (peds.some(p => p.crossing && p.crossArm === over)) return true;
  const [x0, z0] = rot(c.side, 0, RADII[c.ring]), lamp = signalAt(1 + c.ring * 4 + c.side, f % 2);
  for (const o of cars) {
    if (o === c || o.on === 'link' && o.side === c.side && o.ring === c.ring && o.route !== 'S') continue; // also turning: not in my way
    const [x, z] = rot(-f, o.cx - x0, o.cz - z0); if (x > 1 || x < -HALF - .5 || z < -90 || z > 22) continue;
    const v = rot(-f, Math.cos(o.h), Math.sin(o.h))[1] * o.v, front = z + o.L / 2; if (v < -.3 || z - o.L / 2 > 7) continue;
    if (front > -13) { if (rot(-f, Math.cos(o.h), Math.sin(o.h))[1] > .7) return true; continue; }
    if (v < .5 && (lamp !== 'G' || front < -24 || o.gap < o.s0 + 2)) continue; if (lamp !== 'G' && !o.amberPass && o.a < .2 && v * v < 6.4 * (-STOP - front - .5)) continue; // stopping for the light, and still able to
    if ((-9 - front) / Math.max(v, 4) < 5.2) return true;
  }
  return false;
}
// Lights, a full junction and left turns. Returns the gap and the speed of what is in front.
export function sideRules(c, gap, vl) {
  if (c.on === 'ring') {
    const P = c.path, n = Math.ceil((c.s - c.L - BOX - 1) / P.Q);
    if (n !== c.next) { c.next = n; c.side = ((c.dir * n) % 4 + 4) % 4; c.turn = !heavy(c) && Math.random() < (onRing(c.ring) > ringTarget(c.ring) ? .5 : .3) ? (c.lane ? 'R' : 'L') : null; }
    const left = n * P.Q - c.s; if (c.turn && !c.detour && left < LEAD - 1 && left > STOP + 12) { const t = c.turn; c.turn = null; takeLink(c, c.ring, c.side, c.dir === 1 ? 3 : 1, t, LEAD - left); }
  }
  const take = g => { if (g < gap) { gap = Math.max(g, .01); vl = 0; } };
  if (c.on === 'link' && c.route === 'L' && !c.committed) { if (c.s > c.path.stopS - 2 && !oncoming(c)) c.committed = true; else take(c.yieldS - c.s + c.s0 - .2); }
  const ew = Math.abs(Math.cos(c.h)), dirX = ew > .85 ? Math.sign(Math.cos(c.h)) : 0, dirZ = ew < .5 ? Math.sign(Math.sin(c.h)) : 0; if (!dirX && !dirZ) return [gap, vl];
  for (let j = 1; j < junctions.length; j++) {
    const dx = junctions[j][0] - c.fx, dz = junctions[j][1] - c.fz; if (Math.abs(dirX ? dz : dx) > HALF + .45) continue;
    const d = (dirX ? dx * dirX : dz * dirZ) - STOP; if (d < -5 || d > 65) continue;
    const turner = lefts[j][dirX ? (dirX > 0 ? 1 : 3) : dirZ > 0 ? 0 : 2] && c.on !== 'link'; // someone turning left across me; when I turn too, our ways don't meet
    if (d < -.4) { if (turner && c.v * c.v < 5 * (d + 4.6)) take(d + 4.6 + c.s0); break; } // already past the line: stop only if that is still possible
    const axis = dirX ? 1 : 0, lamp = signalAt(j, axis), hard = c.v * c.v / (2 * Math.max(d - .5, .1)), ld = c.lead;
    if (lamp === 'G' || d > 40) c.amberPass = 0; else if (lamp !== 'Y') { /* through on amber: carry on when it turns red */ } else if (hard > 3.6 && c.v > 1) c.amberPass = j;
    const full = ld && ld.v < 2 && c.s + gap < c.s + d + 2 * STOP + c.L + 1 && hard < 3;
    if (lamp === 'R' && !(c.amberPass === j) || lamp === 'Y' && c.amberPass !== j || lamp === 'G' && (busy[j][1 - axis] || turner) && hard < 5 || full) take(d - .6 + c.s0);
    break;
  }
  return [gap, vl];
}
export function afterMove(c) {
  if (c.on === 'ring') { const Q = c.path.Q; if (c.s > 8.5 * Q) { c.s -= 4 * Q; c.next -= 4; if (c.detour) { c.detour.s1 -= 4 * Q; c.detour.s2 -= 4 * Q; } } }
  else if (c.s - c.L > c.path.outS) leaveLink(c);
}
export const ringSpot = r => { const P = RINGS[r][Math.random() < .5 ? 0 : 1][Math.random() < .5 ? 0 : 1]; return { path: P, ring: r, dir: P.dir, lane: RINGS[r][P.dir === 1 ? 0 : 1].indexOf(P), s: (4 + rnd(0, 4)) * P.Q }; };
