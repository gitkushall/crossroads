// What a crash does to a car. Graphics bends the body from c.dents; this file decides how hard, and how the car drives afterwards.
// c.hurt: 0 as new .. 1 wrecked. c.dents: [{ a, b, na, nb, deep }] in car space (a forward, b right), na/nb = the way the metal was pushed.
import { clamp, rnd } from '../../shared/layout.js';
import { DAMAGE } from './settings.js';

export const MASS = { bike: .27, hatch: 1.1, sedan: 1.4, taxi: 1.5, suv: 1.9, pickup: 2, van: 2.3, truck: 8, bus: 11 }; // tonnes
export function dent(c, px, pz, nx, nz, speed) { // px, pz: where, from the middle of the car; nx, nz: the way it was pushed; speed of the blow in m/s
  if (speed < DAMAGE.from || c.service) return 0;
  const ch = Math.cos(c.h), sh = Math.sin(c.h), tough = MASS[c.type] > 5 ? .3 : 1, hard = Math.pow(Math.min(1, (speed - DAMAGE.from) / DAMAGE.range), 1.15) * tough;
  const a = px * ch + pz * sh, b = -px * sh + pz * ch, na = nx * ch + nz * sh, nb = -nx * sh + nz * ch;
  c.hurt = Math.min(1, (c.hurt || 0) + hard * .75); c.pull = clamp((c.pull || 0) + Math.sign(b || 1) * hard * .05, -.07, .07); // bent wheels pull to one side
  const same = (c.dents ||= []).find(d => Math.hypot(d.a - a, d.b - b) < .5), deep = clamp(.05 + hard * .62, .05, .55) * (c.type === 'bike' ? .3 : 1); // a bike is too thin to fold like a car
  if (same) same.deep = Math.min(.6, Math.max(deep, same.deep + deep * .4)); else if (c.dents.length < 12) c.dents.push({ a, b, na, nb, deep });
  c.dentId = (c.dentId || 0) + 1; return hard;
}
export const power = c => c.hurt >= 1 ? 0 : 1 - .6 * clamp(((c.hurt || 0) - .25) / .75, 0, 1); // what is left of the engine
export const repairCost = c => c.hurt ? Math.ceil(4 + c.hurt * DAMAGE.repair) : 0;
export function mend(c) { c.fell = false; c.hurt = 0; c.pull = 0; c.dents = []; c.dentId = (c.dentId || 0) + 1; }
export function restore(c, was) { // exactly the car that was put away
  if (!was) return; if (was.fuel != null) c.fuel = Math.min(was.fuel, 30); if (was.dents && was.dents.length) Object.assign(c, { hurt: was.hurt, pull: was.pull || 0, dents: was.dents.map(d => ({ ...d })), dentId: 1 }); else battered(c, was.hurt);
}
export function battered(c, hurt) { // a saved car comes back as you left it
  if (!(hurt > 0)) return; const { L, W } = c; c.hurt = Math.min(1, hurt); c.dents = [{ a: L / 2, b: rnd(-.5, .5), na: -1, nb: 0, deep: .1 + .35 * hurt }]; if (hurt > .4) c.dents.push({ a: rnd(-1, 1), b: W / 2, na: 0, nb: -1, deep: .25 * hurt }); c.dentId = 1;
}
