// Repair shops: mend the car, give it a new colour, or swap it for another one. Broken down? Have it towed there.
import { GARAGES } from '../../shared/solids.js';
import { PAINTS } from '../../shared/looks.js';
import { state } from '../../shared/state.js';
import { visuals } from '../../shared/visuals.js';
import { mend, repairCost } from './damage.js';
import { freeCar } from './playerCar.js';
import { gone } from './playerWalk.js';
import { DAMAGE, PRICES } from './settings.js';
import { news } from '../ui/notices.js';
import { fade } from '../ui/fade.js';
import { door, till } from '../sound/effects.js';

const NAMES = { hatch: 'Hatchback', sedan: 'Saloon', suv: 'SUV', pickup: 'Pickup', van: 'Van', taxi: 'Taxi' };
export const nearestGarage = (x, z) => GARAGES.reduce((b, g) => !b || Math.hypot(g.x - x, g.z - z) < Math.hypot(b.x - x, b.z - z) ? g : b, null);
export const garageAt = (x, z, r = 3.6) => GARAGES.find(g => Math.abs(g.x - x) < r && Math.abs(g.z - z) < r) || null;
export const wantsGarage = P => P && (P.car.hurt || 0) > .3 && !garageAt(P.car.cx, P.car.cz) ? nearestGarage(P.car.cx, P.car.cz) : null;
function pay(P, cost) { if (P.money < cost) { news(`That costs $${cost}. You have $${P.money}. Deliveries (J) earn money.`, 4); return false; } P.money -= cost; till(); return true; }
function swap(P, type, paint, look) { // a different car in the same place
  const old = P.car, c = freeCar(type, paint, old.cx, old.cz, old.h); gone(old); P.car = c; look(c); P.save();
}
export function garageMenu(P, look, done) { // [name, price, what it does]
  const c = P.car, cost = repairCost(c), list = [];
  if (cost) list.push([c.hurt >= 1 ? 'Rebuild the car' : `Repair the car (${Math.round(c.hurt * 100)}% damaged)`, cost, () => { const full = P.money >= cost, broke = !full && P.money < 20; if (!full && !broke) { pay(P, cost); return; } if (broke) { P.money = 0; } else if (!pay(P, cost)) return; mend(c); P.save(); news(broke ? 'The mechanic did it for what you had. Nice of them!' : 'Good as new!', 4); done(); }]);
  list.push(['New colour', 15, () => { if (!pay(P, 15)) return; const i = PAINTS.indexOf(c.paint), hurt = c.hurt, dents = c.dents, id = c.dentId; swap(P, c.type, PAINTS[(i + 1) % PAINTS.length], look); Object.assign(P.car, { hurt, dents, dentId: id }); done(); }]);
  for (const t in PRICES) if (t !== c.type && list.length < 7) list.push([`Swap for: ${NAMES[t]}`, PRICES[t], () => { if (!pay(P, PRICES[t])) return; swap(P, t, t === 'taxi' ? 0xf2c200 : c.type === 'taxi' ? PAINTS[0] : c.paint, look); news('Enjoy your ' + NAMES[t].toLowerCase() + '!', 4); done(); }]);
  return list;
}
export function tow(P) {
  const g = nearestGarage(P.car.cx, P.car.cz); if (!g || P.busy || P.paused) return; if ((P.car.hurt || 0) < .3) { news('Your car still drives. Tow trucks are for broken cars.', 3); return; }
  const cost = Math.min(DAMAGE.tow, P.money); P.busy = true; door(P.car.cx, P.car.cz);
  fade(() => { P.busy = false; if (state.player !== P) return; P.money -= cost; Object.assign(P.car, { cx: g.x, cz: g.z, h: Math.atan2(g.nz, g.nx), v: 0, vx: 0, vz: 0, wheel: 0, twist: 0 }); if (state.ride && state.ride.role === 'car') state.ride.h = P.car.h; else if (!P.me.inShop) { P.me.x = g.x + g.nx * 5.2 + g.nz * 1.6; P.me.z = g.z + g.nz * 5.2 - g.nx * 1.6; P.me.vx = P.me.vz = 0; } news(`Towed to ${g.name} for $${cost}. Ask the mechanic about repairs.`, 6); });
}
