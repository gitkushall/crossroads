// Leave your car in the lane: traffic backs up if it must, goes round, and touches nothing. People jump aside for a car. node tests/detour.mjs
import { state, cars, peds, check, done, start, game, run, input, WALLS } from './headless.mjs';
const { rot } = await import('../src/shared/layout.js'), { freeCar } = await import('../src/gameplay/player/playerCar.js'); start(); const P = game.play('hatch', 1), car = P.car; state.trafficMul = 1.3; run(5);
const touch = () => { // cars inside each other
  for (let i = 0; i < cars.length; i++) for (let j = 0; j < cars.length; j++) { const A = cars[i], B = cars[j]; if (A === B || Math.abs(A.cx - car.cx) > 45 || Math.abs(A.cz - car.cz) > 45 || Math.abs(A.cx - B.cx) > 13 || Math.abs(A.cz - B.cz) > 13) continue; const ch = Math.cos(B.h), sh = Math.sin(B.h);
    for (let k = 0; k < 16; k += 2) { const x = A.pts[k] - B.cx, z = A.pts[k + 1] - B.cz; if (Math.abs(x * ch + z * sh) < B.L / 2 - .06 && Math.abs(-x * sh + z * ch) < B.W / 2 - .06) return `${A.type} ${A.on || 'k' + A.k} v${A.v.toFixed(1)} off${A.off.toFixed(1)} and ${B.type} ${B.on || 'k' + B.k} v${B.v.toFixed(1)} off${B.off.toFixed(1)} at ${A.cx.toFixed(0)},${A.cz.toFixed(0)}`; } }
  return null;
};
const spots = [['inner lane', 0, 1.75, 90], ['outer lane', 1, 5.25, 70], ['near the lights', 2, 5.25, 44], ['further out', 3, 1.75, 215], ['coast road, outside', 0, 153.25, -60, 1], ['coast road, inside', 1, 146.25, 40, -1], ['two in a row', 2, 5.25, 80], ['right behind you', 0, 5.25, 110]];
let skipped = 0; for (const [name, k, a, b, ring] of spots) {
  const [x, z] = ring ? rot(k, -b, a) : rot(k, a, b), [hx, hz] = ring ? rot(k, ring, 0) : rot(k, 0, -1), sudden = name === 'right behind you'; Object.assign(P.me, { x: 30, z: 130, inShop: null });
  let next = null; const waited = run(400, () => { // a gap to put the car in; or just in front of somebody
    const near = cars.filter(o => o !== car && Math.hypot(o.cx - x, o.cz - z) < 45 && Math.cos(o.h) * hx + Math.sin(o.h) * hz > .9); if (!sudden) return near.some(o => Math.hypot(o.cx - x, o.cz - z) < 9 + o.L / 2 + o.v * 2.2);
    next = near.some(o => Math.hypot(o.cx - x, o.cz - z) < 5 + o.L / 2) ? null : near.find(o => !o.free && o.lcU === 1 && !o.detour && o.L < 7 && o.v > 2 && o.v < 12 && Math.abs((o.cx - x) * -hz + (o.cz - z) * hx) < .5 && (x - o.cx) * hx + (z - o.cz) * hz > 6 + o.v * o.v / 12); return !next; });
  if (waited >= 400) { console.log(`     ${name}: never a gap to leave the car in`); skipped++; continue; }
  Object.assign(car, { cx: x, cz: z, h: Math.atan2(hz, hx), vx: 0, vz: 0, v: 0, twist: 0 }); const second = name === 'two in a row' ? freeCar('van', 0, x + hx * 11, z + hz * 11, Math.atan2(hz, hx)) : null; if (second) second.stands = true; const came = new Set(), past = new Set(); let hit = null, backed = 0, wait = 0; const still = new Map(); let n = 0;
  run(170, t => { if (t > 120 && [...came].every(c => past.has(c) || !cars.includes(c))) return false; /* who is still on the way past gets a little longer */ for (const c of cars) { if (c.free) continue; const al = (c.cx - x) * hx + (c.cz - z) * hz - (second ? 11 : 0), ac = Math.abs((c.cx - x) * -hz + (c.cz - z) * hx), same = Math.cos(c.h) * hx + Math.sin(c.h) * hz > .8;
    if (same && c.lead === car && al < 0) { if (t < 75 || came.has(c)) came.add(c); if (c.back > 0) backed++; } if (came.has(c) && al > 1) past.add(c); if (c.lead === car) { const s = (still.get(c) || 0) + 1 / 60; still.set(c, s); wait = Math.max(wait, s); } } if (n++ % 4 === 0) hit ||= touch(); if (Math.hypot(car.cx - x, car.cz - z) > .05) hit ||= 'your car was pushed'; });
  check(`${name}: traffic goes round`, !came.size || past.size >= Math.max(1, came.size * .4), `${past.size} of ${came.size} got past, longest behind it ${wait.toFixed(0)} s${backed ? ', some backed up first' : ''}`); check('     without touching anything', !hit, hit || '');
  if (second) cars.splice(cars.indexOf(second), 1); Object.assign(car, { cx: 16, cz: 70 }); run(6);
}
check('most places could be tried', skipped < 3, skipped + ' skipped');
// people on the pavement
state.trafficMul = .2; const town = WALLS.splice(0); for (const v of [6, 12, 20]) { let hit = 0, n = 0;
  for (let q = 0; q < 24; q++) { const list = peds.filter(p => !p.player && !p.crossing && !p.down && !p.waiting && !p.scare && !p.wp[p.i].visit && Math.hypot(p.vx, p.vz) > .8), p = list[q * 7 % list.length]; if (!p) continue; n++; const h = Math.atan2(p.vz, p.vx) + (q % 2 ? Math.PI : 0);
    Object.assign(car, { cx: p.x - Math.cos(h) * v * 2.2 + p.vx * 2.2, cz: p.z - Math.sin(h) * v * 2.2 + p.vz * 2.2, h }); run(2.8, () => { Object.assign(car, { vx: v * Math.cos(h), vz: v * Math.sin(h), h, twist: 0, hurt: 0 }); return !p.down; }); if (p.down) hit++; Object.assign(car, { cx: 16, cz: 70, vx: 0, vz: 0 }); run(.3); }
  check(`people jump aside for a car at ${Math.round(v * 3.6)} km/h`, hit <= n * (v > 15 ? .4 : .15), `${hit} of ${n} hit`); }
WALLS.push(...town); done();
