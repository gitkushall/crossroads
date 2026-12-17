// Cars against walls, poles and each other: solid bodies with weight that push, spin and scrape.
import { clamp } from '../../shared/layout.js';
import { cars, state } from '../../shared/state.js';
import { touching } from './collide.js';
import { inertia } from './carPhysics.js';
import { MASS, dent } from './damage.js';
import { thud } from '../sound/effects.js';
import { knockLoose } from '../traffic/loose.js';
import { place } from '../traffic/sim.js';
import { shout } from '../ui/talk.js';

const SCRAPE = .35; // metal on brick or metal: how much of the blow also acts along the surface
// small circles round the outline stand in for the body
const outline = c => { const r = .42, a = c.L / 2 - r, b = c.W / 2 - r, o = []; for (let i = 0; i < 7; i++) for (const s of [-1, 1]) o.push([a - i * a / 3, s * b, r]); o.push([a, 0, r], [-a, 0, r]); return o; };

function contact(c, near) { // the deepest touch, averaged over everything touching equally: a flat hit must not spin the car
  const ch = Math.cos(c.h), sh = Math.sin(c.h), all = [];
  for (const [a, b, r] of c.shape) { const ox = ch * a - sh * b, oz = sh * a + ch * b; touching(c.cx + ox, c.cz + oz, r, (x, z, d, what) => { all.push({ x, z, d, what, px: ox - x * r, pz: oz - z * r }); }, c, near); }
  if (!all.length) return null;
  let top = all[0]; for (const q of all) if (q.d > top.d) top = q;
  let px = 0, pz = 0, n = 0; for (const q of all) if (q.what === top.what && q.d > top.d - .015 && q.x * top.x + q.z * top.z > .98) { px += q.px; pz += q.pz; n++; }
  top.px = px / n; top.pz = pz / n; return top;
}
export function solve(c) {
  c.shape = c.shape || outline(c); const near = cars.filter(o => o !== c && Math.abs(o.cx - c.cx) < 12 && Math.abs(o.cz - c.cz) < 12);
  for (let n = 0; n < 4; n++) {
    const q = contact(c, near); if (!q) break;
    const { x: nx, z: nz, d: deep, px, pz, what } = q, other = what.pts ? what : null, m1 = MASS[c.type];
    const ox = other ? c.cx + px - other.cx : 0, oz = other ? c.cz + pz - other.cz : 0; // the same point, seen from the other car
    const speedOf = () => { // how fast the two surfaces meet
      let vx = c.vx - (c.twist || 0) * pz, vz = c.vz + (c.twist || 0) * px;
      if (other) { if (other.free) { vx -= other.vx - (other.twist || 0) * oz; vz -= other.vz + (other.twist || 0) * ox; } else { vx -= Math.cos(other.h) * other.v; vz -= Math.sin(other.h) * other.v; } }
      return [vx, vz];
    };
    let [vx, vz] = speedOf(); const into = vx * nx + vz * nz, heavy = other && (MASS[other.type] > 5 || other.service);
    if (other && !other.free && !heavy && into < -2.2) { knockLoose(other); [vx, vz] = speedOf(); } // shoved out of its lane
    const body = other && other.free && !other.service, m2 = body ? MASS[other.type] : Infinity, share = body ? m2 / (m1 + m2) : 1; // the lighter one gives way
    c.cx += nx * deep * share; c.cz += nz * deep * share; if (body) { other.cx -= nx * deep * (1 - share); other.cz -= nz * deep * (1 - share); place(other); }
    if (into >= 0) continue;
    const i1 = m1 * inertia(c), i2 = body ? m2 * inertia(other) : Infinity;
    const give = (x, z) => 1 / m1 + (px * z - pz * x) ** 2 / i1 + (body ? 1 / m2 + (ox * z - oz * x) ** 2 / i2 : 0); // how easily this point moves in that direction
    const hit = (x, z, j) => {
      c.vx += x * j / m1; c.vz += z * j / m1; c.twist = clamp((c.twist || 0) + (px * z - pz * x) * j / i1, -5, 5);
      if (body) { other.vx -= x * j / m2; other.vz -= z * j / m2; other.twist = clamp((other.twist || 0) - (ox * z - oz * x) * j / i2, -5, 5); }
    };
    const bounce = into > -1 ? 0 : .22 - .12 * Math.min(1, -into / 12), j = -(1 + bounce) * into / give(nx, nz); // crumpling metal hardly bounces
    hit(nx, nz, j);
    const tx = -nz, tz = nx, along = vx * tx + vz * tz; hit(tx, tz, clamp(-along / give(tx, tz), -SCRAPE * j, SCRAPE * j));
    if (body) dent(other, ox, oz, -nx, -nz, -into * (1 - share) * 1.6); else if (other) dent(other, ox, oz, -nx, -nz, -into);
    const hard = dent(c, px, pz, nx, nz, -into * (body ? share * 1.6 : 1)); if (hard) c.jolt = Math.min(1, Math.max(c.jolt || 0, hard * 1.6 + .15));
    if (-into > 2.2) state.impacts.push({ t: state.blinkT, x: c.cx + px, z: c.cz + pz, nx, nz, k: Math.min(1, -into / 16) });
    if (into < -1) { c.bumps = (c.bumps || 0) + 1; thud(Math.min(1, -into / 9), c.cx, c.cz); if (other && !other.free) { other.v *= heavy ? .8 : .4; shout(other, 'bump'); } }
  }
}
