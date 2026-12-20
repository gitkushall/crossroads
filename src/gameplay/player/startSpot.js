// Where a game begins: at the wheel, in the right-hand lane of the busiest shopping street, with the lights ahead.
import { LOCAL_SIDE, localDistance } from '../../shared/island.js';
import { LANES, rot } from '../../shared/layout.js';
import { cars, peds, shops } from '../../shared/state.js';
import { visuals } from '../../shared/visuals.js';

export function startSpot(L) { // L: the length of your car
  let best = null;
  for (let k = 0; k < 4; k++) for (let d = 46; d <= 98; d += 4) {
    const [x, z] = rot(k, LANES[1], d), [hx, hz] = rot(k, 0, -1); if (localDistance(...rot(k, 12, d)) < LOCAL_SIDE + 2) continue; // not across the mouth of a side street
    const near = (px, pz) => Math.hypot(px - x - hx * 22, pz - z - hz * 22) < 34, town = shops.filter(s => near(s.x, s.z)).length * 2 + peds.filter(p => near(p.x, p.z)).length;
    const inWay = cars.filter(c => { const a = (c.cx - x) * hx + (c.cz - z) * hz, same = Math.cos(c.h) * hx + Math.sin(c.h) * hz > 0; return Math.abs((c.cx - x) * -hz + (c.cz - z) * hx) < 2.4 && a < L / 2 + c.L / 2 + 5 && a > -(L / 2 + c.L / 2 + 4 + (same ? c.v * 2.2 : 0)); });
    const score = town - inWay.length * 12; if (!best || score > best.score) best = { x, z, h: Math.atan2(hz, hx), score, inWay };
  }
  for (const c of best.inWay) if (!c.free) { visuals.removeCar(c); cars.splice(cars.indexOf(c), 1); } // nobody is watching yet
  return best;
}
