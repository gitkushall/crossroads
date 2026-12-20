// Remembers money, belongings and your cars on this computer: three save slots, and a backup file to keep them safe or move them.
import { clamp } from '../../shared/layout.js';
import { BIKE_PAINT, PRICES } from './settings.js';

export const SLOTS = 3;
const OLD = 'crossroads-save', SLOT = 'crossroads-slot', keyOf = n => `crossroads-save-${n}`, spareOf = n => keyOf(n) + '-spare', num = v => typeof v === 'number' && isFinite(v);
const get = k => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } }, drop = k => { try { localStorage.removeItem(k); } catch { /* nothing saved */ } };
if (get(OLD) && !get(keyOf(1))) { put(keyOf(1), get(OLD)); drop(OLD); } // before slots there was one save: it becomes slot 1
export const activeSlot = () => { const n = +get(SLOT); return n >= 1 && n <= SLOTS ? n : 1; };
export const useSlot = n => { if (n >= 1 && n <= SLOTS) put(SLOT, String(n)); };
const dentsOf = list => Array.isArray(list) ? list.filter(d => d && ['a', 'b', 'na', 'nb', 'deep'].every(k => num(d[k]))).slice(0, 12) : [];
export function load(n = activeSlot()) { return parse(get(keyOf(n))) || parse(get(spareOf(n))); } // a damaged save falls back on the spare copy
function parse(text) { // a save as written, checked: null when it is missing or broken
  try {
    const s = typeof text === 'string' ? JSON.parse(text) : text; if (!s || !num(s.money) || !Array.isArray(s.bag)) return null;
    const from = s.cars && typeof s.cars === 'object' ? s.cars : { [s.type]: { paint: s.paint, hurt: s.hurt } }, cars = {}; // older saves knew one car
    for (const t in PRICES) if (from[t]) cars[t] = { paint: num(from[t].paint) ? from[t].paint : 0x8e1717, hurt: num(from[t].hurt) ? clamp(from[t].hurt, 0, 1) : 0, pull: num(from[t].pull) ? from[t].pull : 0, ...(num(from[t].fuel) ? { fuel: Math.max(0, from[t].fuel) } : {}), dents: dentsOf(from[t].dents) };
    const type = cars[s.type] ? s.type : Object.keys(cars)[0]; if (type) cars.bike ||= { paint: BIKE_PAINT, hurt: 0, pull: 0, dents: [] }; const counts = o => o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).filter(([, n]) => num(n)).map(([k, n]) => [k, Math.max(0, Math.round(n))])) : {};
    return type ? { ...s, done: counts(s.done), medals: counts(s.medals), money: Math.max(0, Math.round(s.money)), played: num(s.played) ? Math.max(0, s.played) : 0, at: num(s.at) ? s.at : 0, lesson: num(s.lesson) ? s.lesson : 99, type, cars } : null;
  } catch { return null; }
}
const short = v => +(v || 0).toFixed(2);
export const describe = c => ({ paint: c.paint, hurt: short(c.hurt), pull: short(c.pull), ...(c.fuel != null ? { fuel: short(c.fuel) } : {}), dents: (c.dents || []).map(d => ({ a: short(d.a), b: short(d.b), na: short(d.na), nb: short(d.nb), deep: short(d.deep) })) });
export function save(P) {
  P.cars[P.car.type] = describe(P.car);
  put(keyOf(activeSlot()), JSON.stringify({ money: P.money, bag: P.bag.slice(-40), earned: P.earned || 0, jobs: P.jobs || 0, stars: P.stars || [], done: P.done || {}, medals: P.medals || {}, type: P.car.type, cars: P.cars, played: Math.round(P.played || 0), lesson: P.lesson, at: Date.now() })); // a private window may refuse: play on without saving
}
let seen = '', wait = 0, spare = 0;
export function autosave(P, dt) { // so that closing the page never undoes a crash, a fine or a bill
  P.played = (P.played || 0) + dt; if ((wait += dt) < 1) return; if ((spare += wait) > 240) { spare = 0; keepSpare(); } wait = 0; const now = P.money + '|' + P.car.type + '|' + P.car.dentId + '|' + short(P.car.hurt) + '|' + Math.round((P.car.fuel || 0) * 4); if (now !== seen) { seen = now; save(P); }
}
export function forget(n = activeSlot()) { drop(keyOf(n)); drop(spareOf(n)); }
export function keepSpare(n = activeSlot()) { const s = get(keyOf(n)); if (parse(s)) put(spareOf(n), s); } // the last good save, set aside when a game starts and every few minutes
export function backup() { // every slot, as the text of a file
  const slots = {}; for (let n = 1; n <= SLOTS; n++) { const s = [get(keyOf(n)), get(spareOf(n))].find(parse); if (s) slots[n] = JSON.parse(s); }
  return JSON.stringify({ game: 'crossroads', version: 1, made: new Date().toISOString(), slots }, null, 1);
}
export function restoreBackup(text) { // puts back the slots a backup file holds; gives how many, or 0 when the file is not a Crossroads backup
  let b; try { b = JSON.parse(text); } catch { return 0; } if (!b || b.game !== 'crossroads' || !b.slots || typeof b.slots !== 'object') return 0;
  let n = 0; for (let i = 1; i <= SLOTS; i++) if (b.slots[i] && parse(b.slots[i]) && put(keyOf(i), JSON.stringify(b.slots[i]))) n++;
  return n;
}
