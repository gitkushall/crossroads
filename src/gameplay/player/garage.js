// Repair shops: mend the car, give it a new colour, or swap it for another one. Broken down? Have it towed there.
import { GARAGES } from '../../shared/solids.js';
import { PAINTS } from '../../shared/looks.js';
import { state } from '../../shared/state.js';
import { visuals } from '../../shared/visuals.js';
import { changedCar, teleported } from './jobs.js';
import { mend, repairCost, restore } from './damage.js';
import { freeCar } from './playerCar.js';
import { gone } from './playerWalk.js';
import { describe } from './save.js';
import { DAMAGE, PRICES } from './settings.js';
import { news } from '../ui/notices.js';
import { fade } from '../ui/fade.js';
import { door, till } from '../sound/effects.js';

const NAMES = { kestrel: 'Kestrel', vortex: 'Vortex', bike: 'Motorbike', hatch: 'Hatchback', sedan: 'Saloon', suv: 'SUV', pickup: 'Pickup', van: 'Van', taxi: 'Taxi' };
export const nearestGarage = (x, z) => GARAGES.reduce((b, g) => !b || Math.hypot(g.x - x, g.z - z) < Math.hypot(b.x - x, b.z - z) ? g : b, null);
export const garageAt = (x, z, r = 3.6) => GARAGES.find(g => Math.abs(g.x - x) < r && Math.abs(g.z - z) < r) || null;
export const wantsGarage = P => P && (P.car.hurt || 0) > .3 && !garageAt(P.car.cx, P.car.cz) ? nearestGarage(P.car.cx, P.car.cz) : null;
function pay(P, cost) { if (P.money < cost) { news(`That costs $${cost}. You have $${P.money}. Deliveries (J) earn money.`, 4); return false; } P.money -= cost; till(); return true; }
function swap(P, type, was, look) { // another car in the same place; was: its paint, damage and dents
  const old = P.car; P.cars[old.type] = describe(old); const c = freeCar(type, was.paint, old.cx, old.cz, old.h); restore(c, was);
  c.bumps = old.bumps || 0; c.reds = old.reds || 0; c.cockpit = true; gone(old); P.car = c; changedCar(old, c); look(c); P.save();
}
export function garageMenu(P, look, done) { // [name, price, what it does]
  const c = P.car, it = c.type === 'bike' ? 'bike' : 'car', cost = repairCost(c), list = [], harm = h => h > .02 ? ` (${Math.round(h * 100)}% damaged)` : '';
  if (c.hurt >= 1 && P.money < cost) { const all = Math.min(20, P.money); list.push(['Patch it up so it drives', all, () => { if (!pay(P, all)) return; c.hurt = .7; c.dentId = (c.dentId || 0) + 1; P.save(); news('It drives again, but it needs a proper repair.', 5); done(); }]); } // never stuck with a wreck
  else if (cost) list.push([c.hurt >= 1 ? `Rebuild the ${it}` : `Repair the ${it} (${Math.round(c.hurt * 100)}% damaged)`, cost, () => { if (!pay(P, cost)) return; mend(c); P.save(); news('Good as new!', 4); done(); }]);
  if (c.type !== 'taxi') list.push(['New colour', 15, () => { if (!pay(P, 15)) return; const i = PAINTS.indexOf(c.paint); swap(P, c.type, { ...describe(c), paint: PAINTS[(i + 1) % PAINTS.length] }, look); done(); }]);
  for (const t in PRICES) if (t !== c.type) {
    const mine = P.cars[t]; if (mine) list.push([`Your ${NAMES[t]}${harm(mine.hurt)}`, 0, () => { swap(P, t, mine, look); news('Your ' + NAMES[t].toLowerCase() + ' is ready.', 4); done(); }]);
    else list.push([`Buy: ${NAMES[t]}`, PRICES[t], () => { if (!pay(P, PRICES[t])) return; swap(P, t, { paint: t === 'taxi' ? 0xf2c200 : c.type === 'taxi' ? PAINTS[0] : c.paint, hurt: 0 }, look); news('Enjoy your ' + NAMES[t].toLowerCase() + '! You keep your other cars: swap at any garage.', 6); done(); }]);
  }
  return list;
}
export function tow(P) {
  const g = nearestGarage(P.car.cx, P.car.cz); if (!g || P.busy || P.paused) return; if ((P.car.hurt || 0) < .3) { news(`Your ${P.car.type === 'bike' ? 'bike still rides' : 'car still drives'}. Tow trucks are for wrecks.`, 3); return; }
  const cost = Math.min(DAMAGE.tow, P.money); P.busy = true; door(P.car.cx, P.car.cz);
  fade(() => { P.busy = false; if (state.player !== P) return; P.money -= cost; teleported(P.car); Object.assign(P.car, { cx: g.x, cz: g.z, h: Math.atan2(g.nz, g.nx), v: 0, vx: 0, vz: 0, wheel: 0, twist: 0, fell: false }); if (state.ride && state.ride.role === 'car') state.ride.h = P.car.h; else if (!P.me.inShop) { P.me.x = g.x + g.nx * 5.2 + g.nz * 1.6; P.me.z = g.z + g.nz * 5.2 - g.nx * 1.6; P.me.vx = P.me.vz = 0; } news(`Towed to ${g.name} for $${cost}. Ask the mechanic about repairs.`, 6); P.save(); });
}
