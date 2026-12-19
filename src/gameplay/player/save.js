// Remembers money, belongings and your cars on this computer only.
import { clamp } from '../../shared/layout.js';
import { PRICES } from './settings.js';

const KEY = 'crossroads-save', num = v => typeof v === 'number' && isFinite(v);
const dentsOf = list => Array.isArray(list) ? list.filter(d => d && ['a', 'b', 'na', 'nb', 'deep'].every(k => num(d[k]))).slice(0, 12) : [];
export function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY)); if (!s || !num(s.money) || !Array.isArray(s.bag)) return null;
    const from = s.cars && typeof s.cars === 'object' ? s.cars : { [s.type]: { paint: s.paint, hurt: s.hurt } }, cars = {}; // older saves knew one car
    for (const t in PRICES) if (from[t]) cars[t] = { paint: num(from[t].paint) ? from[t].paint : 0x8e1717, hurt: num(from[t].hurt) ? clamp(from[t].hurt, 0, 1) : 0, pull: num(from[t].pull) ? from[t].pull : 0, ...(num(from[t].fuel) ? { fuel: Math.max(0, from[t].fuel) } : {}), dents: dentsOf(from[t].dents) };
    const type = cars[s.type] ? s.type : Object.keys(cars)[0]; const counts = o => o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).filter(([, n]) => num(n)).map(([k, n]) => [k, Math.max(0, Math.round(n))])) : {};
    return type ? { ...s, done: counts(s.done), medals: counts(s.medals), money: Math.max(0, Math.round(s.money)), type, cars } : null;
  } catch { return null; }
}
const short = v => +(v || 0).toFixed(2);
export const describe = c => ({ paint: c.paint, hurt: short(c.hurt), pull: short(c.pull), ...(c.fuel != null ? { fuel: short(c.fuel) } : {}), dents: (c.dents || []).map(d => ({ a: short(d.a), b: short(d.b), na: short(d.na), nb: short(d.nb), deep: short(d.deep) })) });
export function save(P) {
  P.cars[P.car.type] = describe(P.car);
  try { localStorage.setItem(KEY, JSON.stringify({ money: P.money, bag: P.bag.slice(-40), earned: P.earned || 0, jobs: P.jobs || 0, stars: P.stars || [], done: P.done || {}, medals: P.medals || {}, type: P.car.type, cars: P.cars })); } catch { /* private window: play on without saving */ }
}
let seen = '', wait = 0;
export function autosave(P, dt) { // so that closing the page never undoes a crash, a fine or a bill
  if ((wait += dt) < 1) return; wait = 0; const now = P.money + '|' + P.car.type + '|' + P.car.dentId + '|' + short(P.car.hurt) + '|' + Math.round((P.car.fuel || 0) * 4); if (now !== seen) { seen = now; save(P); }
}
export function forget() { try { localStorage.removeItem(KEY); } catch { /* nothing saved */ } }
