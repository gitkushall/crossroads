// Leave your car in the road, over and over: traffic must queue or go round, never push it. node tests/blocked.mjs [times]
import { state, cars, peds, check, done, start, game, run } from './headless.mjs';
const { rot } = await import('../src/shared/layout.js'), n = +(process.argv[2] || 12); start(); const P = game.play('hatch', 0x8e1717); let q0 = 0, moved = 0, passed = 0; P.me.z = 130;
for (let q = 0; q < n; q++) {
  const k = q % 4, lane = q % 3 ? 5.25 : 1.75, d = [30, 60, 90, 14, 130][q % 5], [x, z] = rot(k, lane, d), c = P.car, [hx, hz] = rot(k, 0, -1);
  Object.assign(c, { cx: 16, cz: 70, vx: 0, vz: 0 }); run(8); if (run(90, () => cars.some(o => !o.free && Math.hypot(o.cx - x, o.cz - z) < 9 + o.L / 2 + o.v * 1.5)) >= 90) { q0++; continue; } // never clear here
  Object.assign(c, { cx: x, cz: z, h: Math.atan2(hz, hx) + (q % 4 === 3 ? .5 : 0), v: 0, vx: 0, vz: 0 }); const ids = new Set(); let hit = null;
  run(60, t => { if (!hit && Math.hypot(c.cx - x, c.cz - z) > .05) { const o = cars.filter(o => o !== c).sort((a, b) => Math.hypot(a.cx - c.cx, a.cz - c.cz) - Math.hypot(b.cx - c.cx, b.cz - c.cz))[0]; hit = `at ${t.toFixed(0)} s by ${o.type} ${o.route} s${o.s.toFixed(0)} v${o.v.toFixed(1)} lane change ${o.lcU.toFixed(2)} gap ${o.gap.toFixed(1)}`; } for (const o of cars) if (!o.free && o.k === k && o.s > 260 - d + 10 && o.v > 2) ids.add(o.id); });
  passed += ids.size; if (hit) { moved++; console.log(`k${k} lane ${lane} d${d}:`, hit); }
}
check('your car is left alone', !moved, `${moved} of ${n - q0} pushed, ${passed} cars got past`); done();
