// How each car drives, on an empty road: node tests/cars.mjs
import { state, cars, peds, check, done, start, game } from './headless.mjs';
const { drive, freeCar } = await import('../src/gameplay/player/playerCar.js'), input = (await import('../src/gameplay/player/input.js')).test; start(); cars.length = 0; peds.length = 0; const r = {};
for (const type of ['hatch', 'sedan', 'taxi', 'suv', 'pickup', 'van']) for (const grip of [1, .8]) {
  state.grip = grip; const c = freeCar(type, 0, 0, 0, 0), go = (keys, stop, max = 60) => { input.hold(keys); let t = 0; while (t < max && !stop()) { drive(c, 1 / 60, true); if (Math.abs(c.cx) > 100) c.cx -= 200 * Math.sign(c.cx); t += 1 / 60; } return t; };
  const t60 = go(['up'], () => c.v > 60 / 3.6); let d = 0; input.hold(['down']); while (c.v > .3) { drive(c, 1 / 60, true); d += c.v / 60; }
  Object.assign(c, { cx: 0, cz: 0, h: 0, v: 0, vx: 0, vz: 0, wheel: 0 }); go(['up'], () => c.v > 4); let lo = 1e9, hi = -1e9; const h0 = c.h; go(['right'], () => { lo = Math.min(lo, c.cz); hi = Math.max(hi, c.cz); if (c.v < 3) { c.vx *= 1.05; c.vz *= 1.05; } return c.h - h0 > 6.3; }, 40);
  r[type + grip] = { t60, d, turn: hi - lo }; console.log(type.padEnd(7), grip < 1 ? 'wet' : 'dry', `0-60 km/h ${t60.toFixed(1)} s, stops from 60 in ${d.toFixed(0)} m, turning circle ${(hi - lo).toFixed(1)} m`); cars.length = 0;
}
check('numbers are believable', Object.values(r).every(x => x.t60 > 3 && x.t60 < 9 && x.d > 12 && x.d < 35 && x.turn > 6 && x.turn < 14)); check('a van is slower than a saloon', r.van1.t60 > r.sedan1.t60 * 1.2); check('rain makes stopping longer', r['hatch0.8'].d > r.hatch1.d * 1.1); done();
