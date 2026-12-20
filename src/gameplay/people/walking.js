import { ARC, CURB_R, CW_IN, CW_OUT, HALF, SIDE, clamp, pick, rnd, rot } from '../../shared/layout.js';
import { EYES } from '../../shared/looks.js';
import { walkOf } from '../../shared/signals.js';
import { junctions, roadDistance } from '../../shared/island.js';
import { postsNear } from '../../shared/solids.js';
import { cars, peds, state } from '../../shared/state.js';
import { visuals } from '../../shared/visuals.js';
import { dodging, startle } from './dodge.js';
import { movePose, walkingStyle } from './gait.js';
import { crossingFrame, farAway, onward, outOfSight, pedRoute, planVisit, purchase } from './routes.js';

const roomAt = (x, z) => !peds.some(o => Math.hypot(o.x - x, o.z - z) < .95) && !postsNear(x, z).some(o => Math.hypot(o.x - x, o.z - z) < o.rad + .4);
export function spawnPed(init) {
  const { wps: wp, node } = pedRoute(init); if (wp.length < 2) return null;
  const r = Math.random(), age = r < .07 ? 'kid' : r < .2 ? 'old' : 'adult', fem = Math.random() < .5;
  const p = { wp, node, i: 1, x: wp[0].x, z: wp[0].z, vx: 0, vz: 0, h: 0, crossing: false, crossArm: -1, react: rnd(.3, 1.8), phase: rnd(0, 6),
    age, fem, eye: pick(EYES), seed: rnd(0, 100),
    size: age === 'kid' ? rnd(.6, .76) : (fem ? rnd(.9, 1.0) : rnd(.97, 1.08)) * (age === 'old' ? .97 : 1),
    speed: age === 'old' ? rnd(.85, 1.15) : age === 'kid' ? rnd(1.0, 1.4) : rnd(1.1, 1.6), lean: age === 'old' ? rnd(.08, .2) : rnd(0, .04) };
  if (init) {
    const segs = []; for (let i = 1; i < wp.length; i++) if (!wp[i].endCross) segs.push(i);
    for (let n = 0; n < 12; n++) {
      const i = pick(segs), f = Math.random();
      p.i = i; p.x = wp[i - 1].x + (wp[i].x - wp[i - 1].x) * f; p.z = wp[i - 1].z + (wp[i].z - wp[i - 1].z) * f;
      if (roomAt(p.x, p.z)) break;
    }
  }
  if (!roomAt(p.x, p.z)) return null;
  visuals.addPerson(p); walkingStyle(p); planVisit(p,init);
  const w = wp[p.i]; p.h = Math.atan2(w.z - p.z, w.x - p.x);
  peds.push(p); return p;
}
let loose = []; // the cars that are not in traffic: yours, the police, wrecks
function keepClear(p, dt, list) { // people step around a vehicle body instead of walking through it
  for (const c of list) {
    const dx = p.x - c.cx, dz = p.z - c.cz;
    if (dx * dx + dz * dz > 64) continue;
    const ch = Math.cos(c.h), sh = Math.sin(c.h), a = dx * ch + dz * sh, b = -dx * sh + dz * ch;
    const ea = c.L / 2 + .3 - Math.abs(a), eb = c.W / 2 + .3 - Math.abs(b);
    if (ea <= 0 || eb <= 0) continue;
    if (ea < eb) { const na = Math.sign(a) || 1; p.x += ch * na * ea; p.z += sh * na * ea; }
    else { const nb = Math.sign(b) || 1; const e = (a > 0 && c.v < .5 ? 1 : -1) * 1.3 * dt; p.x += -sh * nb * eb + ch * e; p.z += ch * nb * eb + sh * e; } // round the nearer end of a stopped car, behind a moving one
  }
}
const bodyR = p => .27 * p.size;
function intoRoad(x, z) { // metres past the kerb line (negative = on the pavement)
  for (const [cx, cz] of junctions) { const ax = Math.abs(x - cx), az = Math.abs(z - cz); if (ax < ARC && az < ARC) return Math.hypot(ARC - ax, ARC - az) - CURB_R; }
  return HALF - roadDistance(x, z);
}
function offRoad(x, z) { // the direction that leads away from the traffic
  const e = .05, a = intoRoad(x - e, z) - intoRoad(x + e, z), b = intoRoad(x, z - e) - intoRoad(x, z + e), d = Math.hypot(a, b); return d > 1e-6 ? [a / d, b / d] : [1, 0];
}
function timeToTouch(rx, rz, vx, vz, R) { // r: from me to them, v: my speed relative to them
  const c = rx * rx + rz * rz - R * R, b = rx * vx + rz * vz;
  if (c <= 0) return b > 0 ? 0 : 1e9;
  const a = vx * vx + vz * vz, q = b * b - a * c;
  return b <= 0 || q <= 0 ? 1e9 : (b - Math.sqrt(q)) / a;
}
const TURNS = [0, .22, -.22, .48, -.48, .82, -.82, 1.3, -1.3, 1.9, -1.9], PACES = [1, .62, .28];
// Look a few seconds ahead, try a fan of directions and speeds, and take the cheapest one.
function steer(p, tx, tz) {
  const bold = 1 / (1 + 2.5 * (p.pushy || 0)), want = Math.hypot(tx, tz), dir = Math.atan2(tz, tx), near = [];
  const mine = state.ride && state.ride.inside && state.ride.who === p;
  for (const o of peds) if (o !== p) {
    const x = o.x - p.x, z = o.z - p.z; if (x * x + z * z > 20) continue;
    const roomy = mine || state.ride && state.ride.inside && state.ride.who === o;
    near.push([x, z, o.vx, o.vz, bodyR(p) + bodyR(o) + (roomy ? .4 : .1), o.still ? 1 : 2, bold * (p.crossing && !o.crossing ? .5 : 1)]); // a walker will do half the dodging
  }
  for (const o of postsNear(p.x, p.z)) near.push([o.x - p.x, o.z - p.z, 0, 0, o.rad + bodyR(p) + .08, 1, 1]);
  const boxes = p.crossing || state.player ? (p.crossing ? cars : loose).filter(c => Math.abs(c.cx - p.x) < 7 && Math.abs(c.cz - p.z) < 7).map(c => [c.cx, c.cz, Math.cos(c.h), Math.sin(c.h), c.L / 2 + .35, c.W / 2 + .35, c.v]) : [];
  let best = 1e9, bx = 0, bz = 0;
  const test = (vx, vz, extra) => {
    let cost = extra + Math.hypot(vx - tx, vz - tz) + .3 * Math.hypot(vx - p.vx, vz - p.vz);
    for (const [x, z, ox, oz, R, share, w] of near) {
      const ux = share === 2 ? 2 * vx - p.vx - ox : vx - ox, uz = share === 2 ? 2 * vz - p.vz - oz : vz - oz;
      const s = timeToTouch(x, z, ux, uz, R);
      if (s < 3) cost += w * (s <= 0 ? 4 + 3 * (vx * x + vz * z) / (Math.hypot(x, z) || 1) : Math.min(7, 1.5 * (1 / s - 1 / 3)));
      if (cost >= best) return;
    }
    const nx = p.x + vx * .7, nz = p.z + vz * .7;
    for (const [cx, cz, ch, sh, hl, hw, cv] of boxes) for (const s of [.35, .9, 1.6]) {
      const x = p.x + vx * s - cx - ch * cv * s, z = p.z + vz * s - cz - sh * cv * s;
      if (Math.abs(x * ch + z * sh) < hl && Math.abs(z * ch - x * sh) < hw) { cost += 3.2 - s; break; }
    }
    if (p.crossing) { const l = crossingFrame(p.crossArm, nx, nz)[1]; cost += 5 * Math.max(0, CW_IN + .2 - l, l - CW_OUT - .05); }
    else cost += 6 * Math.max(0, intoRoad(nx, nz) + .35) + (p.wp[p.i].visit || p.wp[p.i].open ? 0 : 4 * Math.max(0, roadDistance(nx, nz) - SIDE - .4));
    if (cost < best) { best = cost; bx = vx; bz = vz; }
  };
  for (const a of TURNS) for (const k of PACES) test(Math.cos(dir + a) * want * k, Math.sin(dir + a) * want * k, a < 0 ? .07 : 0); // on a tie, pass on the right
  test(0, 0, .15);
  p.goX = bx; p.goZ = bz;
}
const claim = p => p.down ? 9 : p.still ? .3 : (p.crossing ? 2.5 : 1) + 2 * (p.pushy || 0); // who gives way: people waiting make room for people coming through
function push(p, x, z, deep, cap, share = 1) { // x,z: unit vector away from the thing touched
  const m = Math.min(deep, cap); p.x += x * m; p.z += z * m;
  const into = p.vx * x + p.vz * z; if (into < 0) { p.vx -= x * into * share; p.vz -= z * into * share; }
}
function keepApart(dt) { // bodies are solid: whatever the steering did, nobody overlaps
  for (let i = 0; i < peds.length; i++) { const a = peds[i];
    for (let j = i + 1; j < peds.length; j++) { const b = peds[j], x = b.x - a.x, z = b.z - a.z; if (x > .7 || x < -.7 || z > .7 || z < -.7) continue; const R = bodyR(a) + bodyR(b); // nobody is wider than that
      if (x > R || x < -R || z > R || z < -R) continue;
      const d = Math.hypot(x, z); if (d >= R) continue;
      const ux = d > 1e-4 ? x / d : 1, uz = d > 1e-4 ? z / d : 0, fa = claim(b) / (claim(a) + claim(b));
      push(a, -ux, -uz, (R - d) * fa, 2 * dt, fa); push(b, ux, uz, (R - d) * (1 - fa), 2 * dt, 1 - fa);
    }
  }
  for (const p of peds) {
    for (const o of postsNear(p.x, p.z)) { const x = p.x - o.x, z = p.z - o.z, R = o.rad + bodyR(p), d = Math.hypot(x, z); if (d < R && d > 1e-4) push(p, x / d, z / d, R - d, (p.scare ? 6 : 2.5) * dt); }
    const over = p.crossing || p.move || p.scare ? 0 : intoRoad(p.x, p.z) + .2; // a crowd at the kerb never shoves anyone into the road
    if (over > 0) push(p, ...offRoad(p.x, p.z), over, 1.5 * dt);
  }
}
const spot = { x: 0, z: 0, h: 0 };
function carsClear(p, arm, ahead) { // look before stepping out: is a car still rolling through my side of the crossing?
  const me = crossingFrame(arm, p.x, p.z)[0];
  for (const c of cars) {
    if (c.v < .6 || Math.abs(c.cx - p.x) > 34 || Math.abs(c.cz - p.z) > 34) continue;
    const ch = Math.cos(c.h), sh = Math.sin(c.h), turning = !c.free && c.route !== 'S' && c.stopDec !== 'stop', far = turning ? Math.max(ahead, 1) * 1.5 : ahead; // a turning car shows where it goes
    for (const along of [-.5, 0, .5]) for (const s of [0, far / 2, far]) {
      const q = along * c.L + c.v * s; if (turning) c.path.at(c.s - c.L / 2 + q, spot); else { spot.x = c.cx + ch * q; spot.z = c.cz + sh * q; } const [x, z] = crossingFrame(arm, spot.x, spot.z);
      if (z > CW_IN - .6 && z < CW_OUT + .6 && Math.abs(x - me) < 5.5) return false;
    }
  }
  return true;
}
export function stepPeds(dt) {
  startle(); loose = cars.filter(c => c.free);
  for (let i = peds.length - 1; i >= 0; i--) {
    const p = peds[i], w = p.wp[p.i];
    if (p.move) { p.move(dt); continue; } // the player, police and medics
    if (farAway(p) && !p.crossing && !w.visit) { visuals.removePerson(p); peds.splice(i, 1); continue; }
    if (dodging(p, dt)) continue;
    const dx = w.x - p.x, dz = w.z - p.z, d = Math.hypot(dx, dz);
    let want = p.speed * (p.crossing && walkOf(p.crossArm) !== 'walk' ? 1.3 : 1), stop = false;
    if(w.visit && d<(w.tol||.24)) {
      if(!w.tol) { stop=true; p.face=p.h; }
      if(w.checkout) {
        p.face=Math.atan2(-w.checkout.nz,-w.checkout.nx);
        w.checkout.customer=p;
        w.delay-=dt;
        if(w.delay<=0) purchase(p,w.checkout);
      }
      if(!w.checkout || w.delay<=0) p.i++;
    } else if(w.visit) {
      if(!w.tol) want=Math.min(want,2*d);
    } else if (w.cross != null && !p.crossing) {
      if (d < .75 || p.waiting && d < 3.2 || p.held > .5 && d < 2.8) { // at the kerb, or behind the people already there
        stop = p.waiting = true; const nx = p.wp[p.i + 1]; p.face = Math.atan2(nx.z - p.z, nx.x - p.x);
        if (walkOf(w.cross) === 'walk') { p.react -= dt; if (p.react <= 0 && carsClear(p, w.cross, p.react > -2.5 ? 1.5 : .6)) { p.crossing = true; p.crossArm = w.cross; p.waiting = false; p.i++; } }
        else p.react = rnd(.3, 1.8);
      } else want = Math.min(want, d * .9 + .25);
    } else {
      const last = p.wp[p.i - 1], gone = last && d < 1.8 && (w.x - last.x) * dx + (w.z - last.z) * dz < 0; // stepped round someone and passed it
      if (w.endCross ? intoRoad(p.x, p.z) < -.4 && (d < 1.8 || p.held > .5 && d < 4) : d < .7 || gone || p.held > 1.2 && d < 2) {
        if (w.endCross) p.crossing = false;
        p.i++;
        if (p.i >= p.wp.length) {
          if (outOfSight(p) || !p.node) { visuals.removePerson(p); peds.splice(i, 1); continue; }
          p.wp = [p.wp[p.i - 1]]; p.node = onward(p.node, p.wp, 2); p.i = 1; planVisit(p); // somebody is watching: keep walking
        }
      }
    }
    let tx = stop ? 0 : dx / (d || 1) * want, tz = stop ? 0 : dz / (d || 1) * want;
    if (!stop && !p.crossing && !w.visit && p.pushy > 1.2 && roadDistance(p.x, p.z) < 9) { // wedged against a pole or a crowd: sidestep away from the kerb
      const [ox, oz] = offRoad(p.x, p.z); tx += ox * want; tz += oz * want;
    }
    const h = w.visit && p.shop, indoors = h && (p.x - h.x) * h.nx + (p.z - h.z) * h.nz < 1;
    if (stop || indoors) { p.goX = tx; p.goZ = tz; p.think = 0; }
    else if ((p.think = (p.think || 0) - dt) <= 0) { steer(p, tx, tz); p.think = rnd(.07, .12); }
    p.still = stop;
    const f = Math.min(1, dt * 6); p.vx += (p.goX - p.vx) * f; p.vz += (p.goZ - p.vz) * f;
    p.x += p.vx * dt; p.z += p.vz * dt;
  }
  keepApart(dt);
  for (const p of peds) {
    const stop = p.still; if (p.crossing || p.script) keepClear(p, dt, cars); else if (state.player && !p.player) keepClear(p, dt, loose);
    const sp = Math.hypot(p.vx, p.vz);
    p.held = !stop && sp < .25 ? (p.held || 0) + dt : 0;
    p.pushy = clamp((p.pushy || 0) + (!stop && sp < .45 * p.speed ? dt : -dt * .6), 0, 3); // the longer someone is stuck, the more they squeeze through
    const th = stop && sp<.45 ? p.face : sp>.22 ? Math.atan2(p.vz,p.vx) : p.h;
    let dh = th - p.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); p.h += dh * Math.min(1, dt * 7);
    movePose(p,dt,sp,dh,stop);
  }
}
