import { cars, peds, shops } from '../state.js';
import { clamp, HALF, SIDE } from '../core/layout.js';
import { postsNear } from '../world/furniture.js';
import { WALLS, PARKED } from './solids.js';
import { EDGE } from './settings.js';

const out = { x: 0, z: 0, d: 0 };
function circleRect(x, z, r, x0, z0, x1, z1) { // how far, and which way, a circle must move to clear a box
  const nx = clamp(x, x0, x1), nz = clamp(z, z0, z1), dx = x - nx, dz = z - nz;
  if (dx || dz) { const d = Math.hypot(dx, dz); if (d >= r) return null; out.x = dx / d; out.z = dz / d; out.d = r - d; return out; }
  const gaps = [x - x0, x1 - x, z - z0, z1 - z], g = Math.min(...gaps), i = gaps.indexOf(g);
  out.x = i === 0 ? -1 : i === 1 ? 1 : 0; out.z = i === 2 ? -1 : i === 3 ? 1 : 0; out.d = g + r; return out;
}
function circleCar(x, z, r, c) {
  const dx = x - c.cx, dz = z - c.cz; if (dx * dx + dz * dz > 80) return null;
  const ch = Math.cos(c.h), sh = Math.sin(c.h), q = circleRect(dx * ch + dz * sh, -dx * sh + dz * ch, r, -c.L / 2, -c.W / 2, c.L / 2, c.W / 2);
  if (!q) return null; const a = q.x, b = q.z; q.x = a * ch - b * sh; q.z = a * sh + b * ch; return q;
}
function edge(x, z, r) { // the last street lights; the city carries on but the game does not
  if (Math.abs(x) > EDGE - r) { out.x = -Math.sign(x); out.z = 0; out.d = Math.abs(x) - EDGE + r; return out; }
  if (Math.abs(z) > EDGE - r) { out.x = 0; out.z = -Math.sign(z); out.d = Math.abs(z) - EDGE + r; return out; }
  const deep = Math.min(Math.abs(x), Math.abs(z)) - 170; if (deep + r <= 0) return null;
  if (Math.abs(x) < Math.abs(z)) { out.x = -Math.sign(x); out.z = 0; } else { out.x = 0; out.z = -Math.sign(z); }
  out.d = deep + r; return out;
}
// Calls hit(normalX, normalZ, depth, thing) for everything solid the circle touches.
export function touching(x, z, r, hit, self) {
  let q;
  if (Math.min(Math.abs(x), Math.abs(z)) > SIDE - r) for (const w of WALLS) if ((q = circleRect(x, z, r, w[0], w[1], w[2], w[3]))) hit(q.x, q.z, q.d, 'wall');
  for (const o of postsNear(x, z)) { const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz); if (d < o.rad + r && d > 1e-4) hit(dx / d, dz / d, o.rad + r - d, 'post'); }
  for (const c of PARKED) if ((q = circleCar(x, z, r, c))) hit(q.x, q.z, q.d, 'parked');
  for (const c of cars) if (c !== self && (q = circleCar(x, z, r, c))) hit(q.x, q.z, q.d, c);
  if ((q = edge(x, z, r))) hit(q.x, q.z, q.d, 'edge');
}
// Shops are holes in the buildings: a doorway, then a room as deep as the counter.
export const shopSide = (s, x, z) => [(x - s.x) * s.nx + (z - s.z) * s.nz, (x - s.x) * s.nz - (z - s.z) * s.nx];
export function indoors(p) {
  if (!p.inShop) for (const s of shops) { const [o, a] = shopSide(s, p.x, p.z); if (o < .34 && o > -.5 && Math.abs(a) < .62) { p.inShop = s; break; } }
  const s = p.inShop; if (!s) return false;
  let [o, a] = shopSide(s, p.x, p.z);
  if (o > .36) { p.inShop = null; p.doorDistance = 0; return false; }
  o = Math.max(o, -1.6);
  if (o > -.85) { if (Math.abs(a) > .75) o = -.85; else a = clamp(a, -.5, .5); } // doorway, between the window displays
  a = clamp(a, -s.half + .45, s.half - .45);
  p.x = s.x + s.nx * o + s.nz * a; p.z = s.z + s.nz * o - s.nx * a; p.doorDistance = Math.abs(s.x * s.nx + s.z * s.nz) - .05; return true;
}
export const ground = (x, z) => { // height of the street under a wheel
  const d = Math.min(Math.abs(x), Math.abs(z)); return d < HALF ? 0 : d <= SIDE ? .15 * Math.min(1, (d - HALF) / .25) : .03;
};
export const personAhead = (c, dir) => { // clear distance before the nearest person in the way
  const ch = Math.cos(c.h) * dir, sh = Math.sin(c.h) * dir; let best = 1e9;
  for (const p of peds) {
    if (p.down && p.player) continue;
    const dx = p.x + p.vx * .3 - c.cx, dz = p.z + p.vz * .3 - c.cz, a = dx * ch + dz * sh, b = Math.abs(-dx * sh + dz * ch);
    if (a > 0 && a < 40 && b < c.W / 2 + .5) best = Math.min(best, a - c.L / 2 - .55);
  }
  return best;
};
