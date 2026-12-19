// Fuel: your car burns it as it drives. Gas stations fill the tank at one price everywhere; an empty tank calls for roadside help.
import { STATIONS } from '../../shared/solids.js';
import { state } from '../../shared/state.js';
import { FUEL } from './settings.js';
import { news } from '../ui/notices.js';
import { fade } from '../ui/fade.js';
import { door, till } from '../sound/effects.js';

export const tankOf = c => FUEL.tank[c.type] || 10;
export const fuelOf = c => c.fuel == null ? tankOf(c) : c.fuel;
export const share = c => fuelOf(c) / tankOf(c);
export const dry = c => fuelOf(c) <= 0;
export const gallons = g => (Math.round(g * 10) / 10).toFixed(1) + (Math.abs(g - 1) < .05 ? ' gallon' : ' gallons');

export function burn(c, dt, gas) { // gas: the pedal is down
  const left = fuelOf(c), perMetre = tankOf(c) / ((FUEL.range[c.type] || 9) * 1000);
  c.fuel = Math.max(0, left - Math.abs(c.v) * dt * perMetre * (gas ? FUEL.hard : FUEL.coast) - (Math.abs(c.v) < .3 ? FUEL.idle * dt / 60 : 0));
}

export const nearestStation = (x, z) => STATIONS.reduce((b, s) => !b || Math.hypot(s.x - x, s.z - z) < Math.hypot(b.x - x, b.z - z) ? s : b, null);
export function pumpAt(x, z, r = 2.6) { for (const s of STATIONS) for (const p of s.pumps) if (Math.hypot(p.x - x, p.z - z) < r) return s; return null; }
export const wantsFuel = P => P && share(P.car) < FUEL.low && !pumpAt(P.car.cx, P.car.cz) ? nearestStation(P.car.cx, P.car.cz) : null;

function fill(P, g) {
  const cost = Math.round(g * FUEL.price); if (P.money < cost || g <= 0) return false;
  P.money -= cost; P.car.fuel = Math.min(tankOf(P.car), fuelOf(P.car) + g); till(); P.save();
  news(`Filled up: ${gallons(g)} for $${cost}.`, 4); return true;
}
export function fuelMenu(P, done) { // [name, price, what it does]
  const c = P.car, room = tankOf(c) - fuelOf(c), list = [], full = Math.round(room * FUEL.price);
  if (room < .05) list.push(['The tank is full', '', done]);
  else if (P.money >= full) list.push([`Fill the tank (${gallons(room)})`, full, () => { fill(P, room); done(); }]);
  else if (P.money >= FUEL.price) { const g = Math.floor(P.money / FUEL.price * 10) / 10; list.push([`All you can afford (${gallons(g)})`, Math.round(g * FUEL.price), () => { fill(P, g); done(); }]); }
  else list.push([`Not enough money: $${FUEL.price} a gallon. Jobs (J) pay.`, '', done]);
  for (const d of [10, 20]) { const g = d / FUEL.price; if (g < room - .05 && P.money >= d && d < full) list.push([`$${d} of fuel (${gallons(g)})`, d, () => { if (P.money < d) return; P.money -= d; c.fuel = fuelOf(c) + g; till(); P.save(); news(`${gallons(g)} for $${d}.`, 3.5); done(); }]); }
  return list;
}

export function rescue(P) { // the tank is empty: someone brings a can, for what you can pay
  if (P.busy || P.paused || !dry(P.car)) return false;
  const cost = Math.min(FUEL.rescue, P.money); P.busy = true; door(P.car.cx, P.car.cz);
  fade(() => { P.busy = false; if (state.player !== P) return; P.money -= cost; P.car.fuel = FUEL.rescueGallons; P.save(); news(cost ? `Roadside help brought ${gallons(FUEL.rescueGallons)} for $${cost}. Head to a gas station.` : `Roadside help brought ${gallons(FUEL.rescueGallons)}, free this time. Head to a gas station.`, 6); });
  return true;
}
