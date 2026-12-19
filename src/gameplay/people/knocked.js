// People hit by a car: they fall, slide, and get up again. After a hard knock the ambulance comes first.
import { HALF, SIDE } from '../../shared/layout.js';
import { roadDistance } from '../../shared/island.js';
import { peds } from '../../shared/state.js';
import { HIT } from '../player/settings.js';
import { thud } from '../sound/effects.js';
import { ouch } from '../traffic/loose.js';
import { say } from '../ui/talk.js';

export function pavement(x, z) { // the nearest bit of pavement
  for (let r = 0; r < 14; r += .6) for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, X = x + r * Math.cos(a), Z = z + r * Math.sin(a), d = roadDistance(X, Z); if (d > HALF + .9 && d < SIDE - .6) return { x: X, z: Z }; }
  return { x, z };
}
export function getUp(p) { p.helped = true; }
function lie(p, dt) {
  const D = p.knock; D.t += dt; const v = Math.hypot(p.vx, p.vz), s = v > 0 ? Math.max(0, v - 7.5 * dt) / v : 0; p.vx *= s; p.vz *= s; p.x += p.vx * dt; p.z += p.vz * dt; p.still = true; p.goX = p.goZ = 0;
  if (p.down) { p.fallen = Math.min(1, (p.fallen || 0) + dt * 3.2); if (p.helped || !D.wait && D.t > D.rest) { p.down = false; if (!p.helped) say(p, ouch(), 3); p.helped = false; D.to = p.crossing ? null : pavement(p.x, p.z); D.t = 0; } return; }
  p.fallen = Math.max(0, p.fallen - dt * 1.3); if (p.fallen > 0) return;
  if (D.to && D.t < 12) { // limp off the road first
    const x = D.to.x - p.x, z = D.to.z - p.z, d = Math.hypot(x, z); if (d > .35) { const k = Math.min(1, dt * 5); p.vx += (x / d * .9 - p.vx) * k; p.vz += (z / d * .9 - p.vz) * k; p.x += p.vx * dt; p.z += p.vz * dt; p.still = false; return; }
  }
  p.script = D.script; p.move = D.move; p.knock = null; p.speed *= .85;
}
// Returns the people a car has just hit: [person, speed of the blow]
export function runInto(c, hit) {
  const ch = Math.cos(c.h), sh = Math.sin(c.h), l = c.L / 2 + .2, w = c.W / 2 + .2;
  for (const p of peds) {
    const dx = p.x - c.cx, dz = p.z - c.cz; if (p.inShop || p.down && p.knock && p.knock.t < 1.5 || dx * dx + dz * dz > 60) continue;
    const a = dx * ch + dz * sh, b = -dx * sh + dz * ch, ea = l - Math.abs(a), eb = w - Math.abs(b); if (ea <= 0 || eb <= 0) continue;
    const end = ea < eb + .25, nx = end ? ch * Math.sign(a) : -sh * Math.sign(b || 1), nz = end ? sh * Math.sign(a) : ch * Math.sign(b || 1), speed = (c.vx - p.vx) * nx + (c.vz - p.vz) * nz;
    p.x += nx * (end ? ea : eb); p.z += nz * (end ? ea : eb);
    if (speed < HIT.knockdown || p.player || p.down) continue;
    const push = Math.min(speed, 14) * .95; p.vx = nx * push - sh * (b > 0 ? 1 : -1) * push * .18; p.vz = nz * push + ch * (b > 0 ? 1 : -1) * push * .18; thud(Math.min(1, .4 + speed / 16), p.x, p.z);
    if (!p.knock) { p.knock = { move: p.move, script: p.script }; } Object.assign(p.knock, { t: 0, rest: 2.5 + speed * .35, wait: false }); p.down = true; p.waiting = false; p.helped = false; p.move = dt => lie(p, dt); hit(p, speed, nx, nz);
  }
}
