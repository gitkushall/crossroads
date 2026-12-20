// Runs the gameplay in plain Node: no browser, no graphics. Gives back its modules and a way to pass time.
const el = () => new Proxy(function () {}, { get: (t, k) => k in t ? t[k] : k === 'classList' ? { add() {}, remove() {}, toggle() {}, contains: () => false } : k === 'style' ? (t.style = {}) : k === 'children' ? (t.kids ||= [el(), el(), el()]) : k === Symbol.iterator ? undefined : k === 'valueAsNumber' ? 72 : k === 'getAttribute' ? () => 'false' : k === 'getContext' ? () => el() : k === 'querySelectorAll' ? () => [] : () => el(), set: (t, k, v) => (t[k] = v, true) });
const els = {}; const doc = { querySelector: s => els[s] ||= el(), getElementById: s => els['#' + s] ||= el(), querySelectorAll: () => [], createElement: el, addEventListener() {}, dispatchEvent() {}, body: el(), hidden: false, pointerLockElement: null };
const store = {};
globalThis.setTimeout = f => { f(); return 0; }; globalThis.clearTimeout = () => {}; // fades happen at once
Object.assign(globalThis, { document: doc, window: globalThis, addEventListener() {}, innerWidth: 1300, innerHeight: 800, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } } });
export function seed(s) { Math.random = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
seed(+(process.env.SEED || 5));
const at = p => import('../src/' + p), solids = await at('shared/solids.js'), shared = await at('shared/state.js');
// a small stand-in city: four corner blocks with shops, trees along the kerb, a car park
for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
  const x = [sx * 11.3, sx * 60], z = [sz * 11.3, sz * 50]; solids.WALLS.push([Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z)]);
  for (let i = 0; i < 4; i++) shared.shops.push({ x: sx * 11.3, z: sz * (20 + i * 7), nx: -sx, nz: 0, half: 2.8, trade: i, paint: 0x225544, accent: 0xeecc88 }, { x: sx * (20 + i * 7), z: sz * 11.3, nx: 0, nz: -sz, half: 2.8, trade: (i + 3) % 6, paint: 0x225544, accent: 0xeecc88 });
  for (let d = 30; d < 220; d += 16) { if (!(sx > 0 && sz > 0 && Math.abs(d - 70) < 5)) solids.post(sx * 10.1, sz * d, .22); solids.post(sx * d, sz * 10.1, .22); }
}
solids.HOME.x = 16; solids.HOME.z = 70;
export const { state, cars, peds, shops, sky3 } = shared, { WALLS, HOME, PARKED, postsNear } = solids;
export const { start } = await at('gameplay/index.js'), { simStep } = await at('gameplay/population.js'), { sig, walkOf, vehSig } = await at('shared/signals.js');
const player = await at('gameplay/player/player.js'); export const game = { ...player, play: (type, paint, from = 'home') => player.play(type, paint, from) }; // checks start on foot, at home
export const emergency = await at('gameplay/player/emergency.js'), talk = await at('gameplay/ui/talk.js'), input = await at('gameplay/player/input.js');
export const run = (secs, each) => { for (let i = 0; i < secs * 60; i++) { simStep(1 / 60); if (each && each(i / 60) === false) return i / 60; } return secs; };
let bad = 0; export const check = (name, ok, info = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', name, info); }; export const done = () => { console.log(bad ? bad + ' failed' : 'all good'); process.exit(bad ? 1 : 0); };
