import { ARM, BOX, DS, HALF, LW, PI, clamp, pick, rnd, rot } from '../../shared/layout.js';
import { BUSPAINT, PAINTS } from '../../shared/looks.js';
import { roadDistance, RING, OUTER } from '../../shared/island.js';
import { vehSig, walkOf } from '../../shared/signals.js';
import { cars, peds, state } from '../../shared/state.js';
import { VT } from '../../shared/vehicles.js';
import { visuals } from '../../shared/visuals.js';
import { afterMove, joinRing, lookAtJunctions, maybeTurnOff, ringSpot, sideRules } from './coast.js';
import { detourSpeed, holdBack, letIn, makeRoom, moveOver, offAt, planDetour, reverse, whoAsks } from './detour.js';
import { PATHS, yieldFor } from './paths.js';
import { untilChange } from './signals.js';

// ---------- vehicles: simulation ----------

let carId = 0;
export const rates = [0, 0, 0, 0];
export const nextSpawn = [0, 0, 0, 0];
const TYPES = Object.keys(VT), TW = TYPES.map(t => VT[t].w), TWS = TW.reduce((a, b) => a + b, 0);
function pickType() { let r = Math.random() * TWS; for (let i = 0; i < TYPES.length; i++) { r -= TW[i]; if (r <= 0) return TYPES[i]; } return 'sedan'; }
const tmpA = { x: 0, z: 0, h: 0 }, tmpB = { x: 0, z: 0, h: 0 }, prj = { s: 0, d: 0, sd: 0 };

let spawnGap = 1e9;
function laneFree(k, lane, sFront, L) {
  spawnGap = 1e9;
  for (const o of cars) {
    if (o.k !== k || o.lane !== lane || o.s > o.path.boxS + 2) continue;
    const ahead = o.s - o.L - sFront, behind = (sFront - L) - o.s;
    if (ahead < 6 && behind < 4) return false;
    if (ahead >= 0) spawnGap = Math.min(spawnGap, ahead);
  }
  return true;
}
export function spawnCar(k, sFront, forceRoute, forceType) {
  const type = forceType || pickType(), cfg = VT[type];
  const r = Math.random();
  let route = forceRoute || (r < .58 ? 'S' : r < .79 ? 'L' : 'R');
  if ((type === 'bus' || type === 'truck') && route !== 'S') route = !forceRoute && type === 'truck' && Math.random() < .35 ? 'R' : 'S'; // a 12 m bus can't make this corner
  let lane = route === 'L' ? 0 : route === 'R' ? 1 : (Math.random() < .5 ? 0 : 1), want = route;
  if (route !== 'S' && sFront == null && !forceRoute && Math.random() < .3) { lane = 1 - lane; route = 'S'; } // must merge before the solid line
  const path = PATHS[k][route === 'S' ? 'S' + lane : route];
  if (sFront == null) sFront = cfg.L;
  spawnGap = 1e9;
  if (sFront < path.boxS && !laneFree(k, lane, sFront, cfg.L)) return null;
  const heavy = type === 'bus' || type === 'truck';
  const c = {
    id: carId++, k, lane, route, want, type,
    off0: 0, off: 0, lcU: 1, lcCool: rnd(1, 5), latv: 0, rtor: false, still: 0, pitch: 0, pv: 0, roll: 0, rv: 0, steer: 0, spin: rnd(0, 6), yaw: 0,
    path, L: cfg.L, W: cfg.W, s: sFront,
    v0: heavy ? rnd(10.5, 12.5) : rnd(11.5, 15.5), amax: heavy ? rnd(.9, 1.3) : rnd(1.6, 2.6), b: heavy ? 1.8 : 2.4,
    T: rnd(1.0, 1.7), s0: rnd(1.7, 2.6), react: rnd(.25, 1.0), wait: 0, a: 0,
    stopDec: null, committed: false, counted: sFront > path.stopS, blink: 0,
    paint: type === 'taxi' ? 0xf2c200 : type === 'bus' ? pick(BUSPAINT) : pick(PAINTS),
    pts: new Float32Array(16), cx: 0, cz: 0, h: 0, fx: 0, fz: 0,
  };
  c.v = Math.min(c.v0, 9, Math.sqrt(Math.max(0, 3 * (spawnGap - 5))));
  c.yieldS = route === 'L' ? yieldFor(path, c.W) : 0;
  visuals.addCar(c); pose(c); c.yaw = 0; cars.push(c);
  return c;
}
export function spawnOnLoop(ring) { // a car already going round the coast road
  const at = ringSpot(ring), type = pickType(), L = VT[type].L; at.path.at(at.s - L / 2, tmpA);
  if (cars.some(o => Math.hypot(o.cx - tmpA.x, o.cz - tmpA.z) < (L + o.L) / 2 + 12) || roadDistance(tmpA.x, tmpA.z) < 1) return null;
  const J = at.s / at.path.Q; if (Math.abs(J - Math.round(J)) * at.path.Q < 40) return null; // not on top of a junction
  const c = spawnCar(0, ARM * 2 - 20, 'S', type); if (!c) return null;
  c.path = at.path; c.s = at.s; c.counted = true; joinRing(c, ring, at.dir, at.lane); c.v = 8; pose(c); c.yaw = 0; return c;
}
function pose(c) {
  const P = c.path; P.at(c.s - c.L * .2, tmpA); P.at(c.s - c.L * .8, tmpB);
  const ph = Math.atan2(tmpA.z - tmpB.z, tmpA.x - tmpB.x), h = ph + (c.latv ? Math.atan2(c.latv, Math.max(c.v, 2)) : 0);
  const cx = (tmpA.x + tmpB.x) / 2 - Math.sin(ph) * (c.off + (c.give || 0)), cz = (tmpA.z + tmpB.z) / 2 + Math.cos(ph) * (c.off + (c.give || 0));
  c.h = h; c.cx = cx; c.cz = cz;
  place(c);
}
export function place(c) { // corners and mid-points of the body, used by everyone else to see this car
  const { h, cx, cz } = c, fx = Math.cos(h), fz = Math.sin(h), hl = c.L / 2, hw = c.W / 2, p = c.pts;
  c.fx = cx + fx * hl; c.fz = cz + fz * hl;
  const set = (i, a, b) => { p[i] = cx + fx * a - fz * b; p[i + 1] = cz + fz * a + fx * b; };
  set(0, hl, 0); set(2, -hl, 0); set(4, hl, hw); set(6, hl, -hw); set(8, -hl, hw); set(10, -hl, -hw); set(12, 0, hw); set(14, 0, -hw);
}
let roadPeds = [];
const AHEAD = [0, .8, 1.6, 2.6], QUICK = [0, .7]; // how far ahead drivers guess where someone is going; nobody can read the player's mind
function findGap(c) {
  const P = c.path, s = c.s, look = Math.min(90, 24 + c.v * 4.5), hw = c.W / 2 + .3;
  const D = c.detour; let lo = Math.min(0, c.off), hi = Math.max(0, c.off); // mid lane change the car owns both lanes
  const wide = D ? Math.abs(D.side) : Math.max(hi, -lo), lane = q => { const a = offAt(D, q), b = offAt(D, q - c.L / 2); lo = Math.min(a, b); hi = Math.max(a, b); }; // going round something: only the way it will really take
  let best = 1e9, bv = 0, lead = null; c.soft = false;
  const ch = Math.cos(c.h), sh = Math.sin(c.h);
  for (const o of cars) {
    if (o === c) continue;
    const dx = o.cx - c.fx, dz = o.cz - c.fz, rr = look + o.L;
    if (dx * dx + dz * dz > rr * rr) continue;
    if (dx * ch + dz * sh < -o.L) continue;
    const half = o.L / 2 + 1.3, mid = P.project(o.cx, o.cz, s - half, s + look + half, prj); if (!mid && P.far) continue; if (mid && o.lcU === 1 && mid.d > half + hw + wide) continue; // nowhere near my path
    const p = o.pts;
    for (let j = 0; j < 16; j += 2) {
      const r = P.project(p[j], p[j + 1], s, s + look, prj); if (r && D) lane(r.s);
      if (r && (r.sd > lo - hw && r.sd < hi + hw || o.lcU < 1 && Math.abs(r.sd - o.off) < hw && Math.cos(o.h - c.h) > .9)) { /* also let in someone who is merging */ const g = r.s - s; if (g < best) { best = g; lead = o; bv = Math.max(0, o.v * Math.cos(o.h - P.hAt(r.s))); } }
    }
  }
  const pw = c.W / 2 + .7;
  for (const p of roadPeds) {
    const px = p.x - c.fx, pz = p.z - c.fz; if (px * px + pz * pz > 2500) continue;
    for (const t of p.quick ? QUICK : AHEAD) {
      const r = P.project(p.x + p.vx * t, p.z + p.vz * t, s, s + Math.min(look, 40), prj); if (r && D) lane(r.s);
      if (r && r.sd > lo - pw && r.sd < hi + pw) { const g = r.s - s - 1.0; if (t > 1.5 && !p.quick && c.v * c.v > 5.2 * g && (g + c.L + 1.5) / Math.max(c.v, 3) < t) continue; /* long gone before they get here */ if (g < best && !(p.soft && g < c.v * c.v / 4 + .5)) { best = Math.max(g, .01); bv = 0; lead = null; c.soft = !!p.quick; } }
    }
  }
  c.lead = lead;
  return [best, bv];
}
function lookAhead(c, dt) { // with nothing close by, a third of the looks is plenty: in between, keep the distance up to date
  const f = c.seen; if (f && f.n-- > 0 && !c.detour && c.lcU === 1 && f.path === c.path) { if (f.gap < 1e8) f.gap = Math.max(.01, f.gap - (c.v - f.vl) * dt); return [f.gap, f.vl]; }
  const [gap, vl] = findGap(c), easy = gap > 9 + c.v * 1.6 || c.v < .05 && vl < .05 && gap > .8 && !c.soft;
  c.seen = { gap, vl, n: easy ? 2 : 0, path: c.path }; return [gap, vl];
}
function leftClear(c) {
  const ok = (c.k + 2) % 4;
  for (const o of cars) {
    if (o.free) { // the player is coming the other way
      const [x, z] = rot(-c.k, o.cx, o.cz), v = rot(-c.k, Math.cos(o.h), Math.sin(o.h))[1] * o.v;
      if (x < 1 && x > -HALF && z < 12 && v > 1 && (6 - z) / v < 6) return false;
      continue;
    }
    if (o.k !== ok || o.route === 'L') continue;
    const P = o.path;
    if (o.s - o.L > P.boxS + 18) continue;
    const ld = o.lead;
    if (o.v < 1 && ld && ld.k === o.k && ld.route === 'L' && !ld.committed) continue; // stuck behind its own turner
    if (o.v < 1 && o.gap < o.s0 + 3 && o.s < P.stopS - .5) continue; // queued, not about to cross
    if (o.s > P.stopS - .5 && !(o.stopDec === 'stop' && o.v < .1 && o.s < P.stopS + .6)) return false;
    if (o.stopDec === 'stop' || o.stopDec === 'hold') continue;
    const d = P.stopS - o.s;
    if (d / Math.max(o.v, 1) < 6.5) return false;
  }
  return true;
}
function idm(c, gap, vl, v0 = c.v0) {
  const ss = c.s0 + Math.max(0, c.v * c.T / state.grip + c.v * (c.v - vl) / (2 * Math.sqrt(c.amax * c.b)));
  return c.amax * (1 - Math.pow(c.v / v0, 4) - Math.pow(ss / Math.max(gap, .05), 2));
}
export const stats = { laneChanges: 0, merges: 0, missed: 0, rightOnRed: 0 };
function scanLane(c, P, lane) { // nearest vehicles ahead / behind in the target lane, or null if someone is alongside
  let fg = 1e9, fv = 0, rg = 1e9, rear = null;
  for (const o of cars) {
    if (o === c) continue;
    const r = P.project(o.cx, o.cz, c.s - 60, c.s + 85, prj); if (!r) continue;
    const merging = o.lcU < 1 && o.k === c.k && o.lane === lane;
    if (!merging && r.d > (c.W + o.W) / 2 + .4) continue;
    const ahead = r.s - o.L / 2 - c.s, behind = c.s - c.L - (r.s + o.L / 2);
    if (ahead < 1 && behind < 1) return null;
    if (ahead >= 1) { if (ahead < fg) { fg = ahead; fv = o.v; } } else if (behind < rg) { rg = behind; rear = o; }
  }
  return { fg, fv, rg, rear };
}
function maybeChangeLane(c, gap, vl, dt) { // MOBIL-style: worth it for me, safe for the driver behind
  if (c.on || c.detour || c.back > 0 || c.lead && c.lead.stands && gap < 12 + c.v * 3.2 || (c.lcCool -= dt) > 0 || c.lcU < 1 || c.route !== 'S' || [RING, OUTER].some(r => Math.abs(Math.max(Math.abs(c.cx), Math.abs(c.cz)) - r) < 30)) return;
  c.lcCool = .4;
  const P0 = c.path, must = c.want !== 'S', before = c.s < P0.stopS - 26;
  if (must && !before) { c.want = 'S'; stats.missed++; return; } // missed the turn: carry on straight
  if (!(before && c.s > c.L + 12) && !(!must && c.s > P0.boxS + 45 && c.s < P0.len - 45)) return;
  if (c.v < (must ? 1.2 : 4) || (!must && (c.type === 'bus' || c.type === 'truck'))) return;
  const lane = 1 - c.lane, P = PATHS[c.k]['S' + lane], n = scanLane(c, P, lane); if (!n) return;
  const aNew = idm(c, n.fg, n.fv), aOld = idm(c, gap, vl), back = n.rear ? idm(n.rear, n.rg, c.v) : 0;
  if (gap < 4 + c.v * .5 || n.fg < c.s0 + c.v * .5 || n.rg < 3 + (n.rear ? n.rear.v * .4 : 0) || aNew < -2.5 || back < (must ? -2.6 : -1.6)) return;
  if (!must && aNew < aOld + .45 + .3 * Math.max(0, -back)) return;
  c.off0 = c.off = (c.lane - lane) * LW; c.lcU = 0; c.lane = lane; c.lcCool = rnd(7, 14); c.stopDec = null;
  c.path = must ? PATHS[c.k][c.want] : P; c.route = c.want;
  if (c.route === 'L') c.yieldS = yieldFor(c.path, c.W);
  stats[must ? 'merges' : 'laneChanges']++;
}
function redTurnClear(c, carsOnly) { // after a full stop: nobody on my crosswalk half, and a real gap in traffic from the left
  if (!carsOnly) for (const p of roadPeds) if (p.crossArm === c.k) { const lx = rot(-c.k, p.x, p.z)[0], lv = rot(-c.k, p.vx, p.vz)[0]; if (lx > 1 || (lv > 0 && lx > -5.5)) return false; }
  const from = (c.k + 3) % 4;
  if (vehSig(from % 2) === 'R' && untilChange(from % 2) < 6) return false; // cross traffic is about to get its green
  for (const o of cars) {
    if (o.k !== from || o.route === 'R' || o.s - o.L > o.path.boxS + 32) continue;
    if (o.route === 'L') { if (o.s > o.path.stopS) return false; continue; }
    if (o.s > o.path.stopS) return false;
    if (o.stopDec === 'stop' && o.v < 4) continue;
    if ((o.path.stopS - o.s + 12) / Math.max(o.v, 7) < 6.5) return false;
  }
  return true;
}
export function bodyMotion(c, dt, h0) { // sprung body: dives under braking, squats under power, leans out of corners
  let dh = c.h - h0; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
  c.yaw += (dh / dt - c.yaw) * Math.min(1, dt * 10);
  const heavy = c.L > 7, w = heavy ? 6 : 8.5, z = .32;
  const tp = clamp((c.v > 0 ? c.a : 0) * (heavy ? .005 : .0085), -.05, .03), tr = clamp(-c.v * c.yaw * (heavy ? .02 : .015), -.06, .06);
  c.pv += ((tp - c.pitch) * w * w - 2 * z * w * c.pv) * dt; c.pitch += c.pv * dt;
  c.rv += ((tr - c.roll) * w * w - 2 * z * w * c.rv) * dt; c.roll += c.rv * dt;
  const wx = VT[c.type].wx, base = wx[0] - wx[wx.length - 1];
  if (c.v > .4) c.steer += (clamp(Math.atan(base * c.yaw / c.v), -.6, .6) - c.steer) * Math.min(1, dt * 8);
  c.spin = (c.spin + c.v * dt / VT[c.type].R) % (PI * 2);
}
const RIGHT_ON_RED = false;
const boxOcc = [false, false];
export function stepCars(dt) {
  roadPeds = peds.filter(p => p.crossing);
  for (const p of peds) if (p.waiting && !p.crossing && p.wp[p.i].cross != null && walkOf(p.wp[p.i].cross) === 'walk') // about to step out: let them go if there is room to slow gently
    roadPeds.push({ x: p.x, z: p.z, vx: 1.3 * Math.cos(p.face), vz: 1.3 * Math.sin(p.face), soft: true, crossArm: -1 });
  for (const p of peds) if ((p.player && !p.down && !p.inShop || p.script) && roadDistance(p.x, p.z) < HALF + .6) roadPeds.push({ x: p.x, z: p.z, vx: p.vx, vz: p.vz, quick: p.player, crossArm: -1 });
    else if (p.down) roadPeds.push({ x: p.x, z: p.z, vx: 0, vz: 0, crossArm: -1 });
  lookAtJunctions();
  const siren = cars.find(c => c.siren);
  boxOcc[0] = boxOcc[1] = false;
  whoAsks();
  for (const c of cars) if (!c.rtor && !c.stands && (Math.abs(c.fx) < BOX + .5 && Math.abs(c.fz) < BOX + .5 || Math.abs(c.cx) < BOX + 1.5 && Math.abs(c.cz) < BOX + 1.5)) boxOcc[c.free ? +(Math.abs(Math.cos(c.h)) > .7) : c.k % 2] = true;
  for (const c of cars) {
    if (c.free) continue; // driven by the player, or an emergency vehicle
    if (siren || c.give) { // pull over to the right to let a siren through
      const near = siren && Math.hypot(siren.cx - c.cx, siren.cz - c.cz) < 60 && roadDistance(c.cx, c.cz) < HALF, to = near && !c.frozen ? (c.lane === 0 ? .7 : .3) : 0;
      c.give = (c.give || 0) + clamp(to - (c.give || 0), -.5 * dt, .5 * dt) * clamp(c.v / 2, near ? .35 : 0, 1); if (!to && c.give < .01) c.give = 0;
    }
    if (c.back > 0) continue; // reversing, see below
    if (!c.on && !c.detour) maybeTurnOff(c);
    const axis = c.on ? 0 : c.k % 2, sg = vehSig(axis);
    let [gap, vl] = lookAhead(c, dt);
    const behind = c.lead ? gap : -1;
    makeRoom(c, gap); planDetour(c, gap, dt); if (c.keep > 0) gap = Math.max(.01, gap - c.keep); { const g = holdBack(c, gap); if (g < gap) { gap = g; vl = 0; } } maybeChangeLane(c, gap, vl, dt); { const g = letIn(c, gap); if (g < gap) { gap = g; vl = 0; } }
    const P = c.path;
    const ml = c.lead;
    if (ml && ml.lead === c && c.v < .2 && ml.v < .2) {
      c.mutual = (c.mutual || 0) + dt;
      if (c.mutual > 4 && c.on) c.pass = 2.5;
      if (c.mutual > 4 && (c.on || ml.on ? c.id > ml.id : c.s - P.boxS > ml.s - ml.path.boxS)) { gap = 1e9; vl = 0; }
    } else c.mutual = 0;
    if (c.pass > 0) { c.pass -= dt; if (!ml || ml.lead === c || ml.v < .2) if (!ml || c.id > ml.id) { gap = Math.max(gap, 3); vl = 1; } }
    [gap, vl] = sideRules(c, gap, vl);
    if (c.on) { /* the lights there are handled above */ }
    else if (c.s < P.stopS + .3) {
      const dist = P.stopS - c.s;
      if (sg === 'G') c.stopDec = boxOcc[1 - axis] ? 'hold' : null;
      else if (sg === 'Y') { if (c.stopDec == null || c.stopDec === 'hold') { const need = c.v * c.v / (2 * Math.max(dist - .5, .1)); c.stopDec = need < 3.6 ? 'stop' : 'go'; } }
      else if (c.stopDec !== 'go') {
        c.stopDec = 'stop';
        if (RIGHT_ON_RED && c.route === 'R' && dist < 3 && c.v < .15) { c.still += dt; if (c.still > 1 + c.react && redTurnClear(c)) { c.stopDec = 'go'; c.rtor = true; stats.rightOnRed++; } } else c.still = 0;
      }
      const ld = c.lead, noRoom = ld && ld.v < (ld.route === 'S' ? 2 : 4) && c.s + gap < P.stopS + c.L + 5 && dist > -.5 && (c.v < 1.5 || c.v * c.v / (2 * Math.max(dist, .1)) < 2.2);
      let queue = false; // while a left-turner waits inside the junction, the next car stays behind the line, off the crosswalk
      if (c.lane === 0 && dist > -.3 && (c.v < 1 || c.v * c.v / (2 * Math.max(dist, .1)) < 3)) for (const o of cars)
        if (o !== c && o.k === c.k && o.route === 'L' && o.s > P.stopS + .3 && o.s - o.L < P.boxS + 5 && (!o.committed || o.v < 3)) { queue = true; break; }
      if (c.stopDec === 'stop' || c.stopDec === 'hold' || noRoom || queue) { const g = dist - .6 + c.s0; if (g < gap) { gap = g; vl = 0; } }
    } else { if (c.stopDec !== 'go') c.stopDec = null; /* too late to stop: a left-turner that kept waiting here blocked the junction for good */ if (!c.counted) { c.counted = true; state.thru++; } }
    if (!c.on) {
    if (c.route === 'S' && c.s < P.boxS) { // give way to an oncoming left-turner already crossing
      const ok = (c.k + 2) % 4;
      for (const o of cars) if (o.k === ok && o.route === 'L' && o.committed && o.s - o.L < o.yieldS + 11) {
        const g = (c.s < P.stopS + .3 ? P.stopS - c.s - .6 : P.boxS - c.s - .5) + c.s0;
        if (g < gap) { gap = g; vl = 0; } break;
      }
    }
    if (!c.rtor && c.s >= P.stopS + .3 && c.s < P.boxS - .3 && c.v < .6 && (sg === 'R' || boxOcc[1 - axis])) { gap = .01; vl = 0; } // stranded past the line: wait for the next green
    if (c.rtor && c.s > P.stopS && c.s < P.boxS + 1.2 && c.v * c.v < 8 * (P.boxS + 1.3 - c.s) && !redTurnClear(c, true)) { // held up at the crossing: look again before pulling out
      const g = P.boxS + 1 - c.s + c.s0; if (g < gap) { gap = g; vl = 0; }
    }
    if (c.route === 'L' && !c.committed) {
      if (c.s > P.stopS - 2 && c.stopDec !== 'stop' && c.stopDec !== 'hold' && leftClear(c)) c.committed = true;
      else { const g = c.yieldS - c.s + c.s0 - .2; if (g < gap) { gap = g; vl = 0; } }
    }
    }
    let v0 = c.v0 * (state.grip < 1 ? .86 : 1);
    if (!c.on && c.want !== c.route && c.s > P.stopS - 70 && c.s < P.stopS) v0 = Math.min(v0, 6.5); // easing off to find a gap
    if (c.detour) v0 = detourSpeed(c, v0);
    for (let d = 0; d <= 45; d += 3) { const i = Math.min(c.path.n - 1, Math.floor((c.s + d) / DS)); if (i < 0) continue; const vm = c.path.VM[i] * (state.grip < 1 ? .9 : 1), al = Math.sqrt(vm * vm + 3.2 * d); if (al < v0) v0 = al; }
    const v = c.v, free = Math.max(1 - Math.pow(v / v0, 4), -3 / c.amax);
    let a = c.amax * free;
    if (gap < 200) {
      const ss = c.s0 + Math.max(0, v * c.T / state.grip + v * (v - vl) / (2 * Math.sqrt(c.amax * c.b)));
      a -= c.amax * Math.pow(ss / Math.max(gap, .05), 2);
    }
    if (c.frozen) { gap = .01; vl = 0; c.soft = true; }
    const need = gap < 200 ? Math.max(0, v * v - vl * vl) / (2 * Math.max(gap - c.s0 * .5, .1)) : 0; // braking it really takes to stop in time
    a = clamp(a, -Math.min(9, Math.max(2.6, need * 1.4)), c.amax);
    if (c.v < .05 && gap === behind && gap < c.s0 + 1.4 && vl < 1) a = Math.min(a, 0); // in a queue, wait for a real gap instead of shuffling
    if (c.v < .15) { if (a > 0) { c.wait += dt; if (c.wait < c.react) a = 0; } else c.wait = 0; } else c.wait = 0;
    if (c.v < .12 && a <= .1) c.a = c.v = 0;                               // brakes hold: no endless creeping
    else if (a < -4) c.a = a;                                              // emergency: full brakes at once
    else if (a < c.a && need > 2.5) c.a = a;                               // running out of room: no lag
    else c.a += clamp(a - c.a, -14 * dt, (c.a < 0 ? 14 : 2.8) * dt);       // otherwise the pedal moves at a human rate
    c.gap = gap;
  }
  for (let i = cars.length - 1; i >= 0; i--) {
    const c = cars[i]; if (c.free) continue;
    if (c.back > 0) { reverse(c, dt, roadPeds); if (c.lcU < 1) c.latv = 0; }
    else {
      c.v = Math.max(0, c.v + c.a * dt);
      if (c.gap < .2 && c.v > 0 && !c.soft) c.v = Math.min(c.v, .3);
      c.s += c.v * dt;
    }
    if (c.detour) moveOver(c, dt);
    else if (c.lcU < 1 && !(c.back > 0)) { // ease across the line; slower cars take longer
      c.lcU = Math.min(1, c.lcU + dt / 3.8 * Math.min(1, c.v / 8));
      const u = c.lcU, e = 1 - u * u * u * (10 - 15 * u + 6 * u * u), o = c.off0 * e; c.latv = (o - c.off) / dt; c.off = o;
      if (u >= 1) c.off = c.latv = 0;
    }
    if (c.on) afterMove(c);
    const h0 = c.h; pose(c); bodyMotion(c, dt, h0);
    if (c.s - c.L > c.path.len) { visuals.removeCar(c); cars.splice(i, 1); }
  }
  for (const c of cars) lamps(c);
}
function lamps(c) { // what other road users can read from the lights
  if (c.detour || c.stuck > 2) { c.brk = c.v < .3 || c.a < -.7; const d = c.detour, out = d ? c.s - c.L / 2 < d.s2 - 4 ? d.side : -d.side : c.lane === 0 ? 1 : -1; c.blinker = Math.sign(out); return; }
  if (c.free) { c.brk = c.braking; c.blinker = c.sign; return; }
  c.brk = c.v < .3 || c.a < (c.brk ? -.25 : -.7);
  if (c.on) { c.blinker = c.on === 'link' && c.s - c.L < c.path.outS - 6 ? (c.route === 'L' ? -1 : 1) : 0; return; }
  const P = c.path, turning = c.want !== 'S' && (c.want !== c.route || c.s > P.stopS - 45) && c.s - c.L < P.boxS + 14;
  c.blinker = c.lcU < .7 && c.off0 ? -Math.sign(c.off0) : turning ? (c.want === 'L' ? -1 : 1) : 0;
}
