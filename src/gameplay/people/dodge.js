// People who see a car coming straight at them jump aside. They need a moment to notice, so a fast car can still hit them.
import { clamp, rnd } from '../../shared/layout.js';
import { postsNear, wallsNear } from '../../shared/solids.js';
import { cars, peds } from '../../shared/state.js';
import { ouch } from '../traffic/loose.js';
import { say } from '../ui/talk.js';

const solid = (x, z) => wallsNear(x, z).some(w => x > w[0] - .35 && x < w[2] + .35 && z > w[1] - .35 && z < w[3] + .35) || postsNear(x, z).some(o => Math.hypot(o.x - x, o.z - z) < o.rad + .3);
const open = (p, x, z) => { let d = 0; while (d < 2.4 && !solid(p.x + x * (d + .4), p.z + z * (d + .4))) d += .4; return d; }; // how far there is to jump
export function startle() {
  for (const c of cars) {
    if (!c.free || c.siren) continue; const v = Math.hypot(c.vx, c.vz); if (v < 3) continue;
    const ch = c.vx / v, sh = c.vz / v, far = c.L / 2 + Math.min(30, 2 + v * 1.9), wide = c.W / 2 + .75;
    for (const p of peds) {
      const dx = p.x - c.cx, dz = p.z - c.cz, a = dx * ch + dz * sh; if (a < 0 || a > far || p.move || p.scare || p.down || p.wp[p.i].visit && p.shop) continue;
      const b = -dx * sh + dz * ch, t = Math.max(0, a - c.L / 2) / v; if (Math.abs(b) > wide + .3 || Math.abs(b + (-p.vx * sh + p.vz * ch) * t) > wide && Math.abs(b) > wide) continue;
      let side = Math.sign(b) || 1; const near = open(p, -sh * side, ch * side); if (near < wide - Math.abs(b) && open(p, sh * side, -ch * side) > near) side = -side;
      p.scare = { t: p.alert > 0 ? 0 : -rnd(.12, .42), x: -sh * side, z: ch * side, v: 4.3 * (p.age === 'old' ? .72 : p.age === 'kid' ? .9 : 1), by: c };
    }
  }
}
export function dodging(p, dt) { // true while someone is jumping aside
  if (p.alert > 0) p.alert -= dt; const S = p.scare; if (!S || (S.t += dt) < 0) return false;
  const c = S.by, v = Math.hypot(c.vx, c.vz) || 1, dx = p.x - c.cx, dz = p.z - c.cz, b = Math.abs(-dx * c.vz + dz * c.vx) / v, past = dx * c.vx + dz * c.vz < -c.L / 2 * v;
  if (S.t > 1.1 || S.t > .25 && (past || b > c.W / 2 + 1.3) || v < 1.5) { p.scare = null; p.alert = 2; p.think = 0; p.waiting = false; if (Math.random() < .3) say(p, ouch(), 2.5); return false; }
  const k = Math.min(1, dt * 9), wall = solid(p.x + S.x * .25, p.z + S.z * .25); p.goX = wall ? 0 : S.x * S.v; p.goZ = wall ? 0 : S.z * S.v; p.vx += (p.goX - p.vx) * k; p.vz += (p.goZ - p.vz) * k; p.x += p.vx * dt; p.z += p.vz * dt; p.still = false; p.pushy = clamp(p.pushy || 0, 0, 1);
  return true;
}
