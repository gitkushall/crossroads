// The whole island for a while: no crashes, nobody stuck, cars turn on and off the coast road, walkers keep to the pavement. node tests/island.mjs [minutes]
import { start, cars, peds, run, check, done, state, sig } from './headless.mjs';
import { roadDistance, junctions } from '../src/shared/island.js';
const mins = +(process.argv[2] || 8); start(); state.trafficMul = +(process.env.TRAFFIC || 1);
const hits = new Map(), was = new Map(), still = new Map(), flow = { on: 0, off: 0 }, side = [0, 0, 0, 0]; let stuck = 0, where = '', inRoad = 0, wait = 0, hard = 0, loop = 0, n = 0, jump = 0, lost = 0, pedStill = 0, pedWhere = '', hit = 0;
const corners = c => [4, 6, 10, 8].map(i => [c.pts[i], c.pts[i + 1]]);
function overlap(a, b) { if (Math.hypot(a.cx - b.cx, a.cz - b.cz) > (a.L + b.L) / 2 + 1) return false; for (const h of [a.h, a.h + Math.PI / 2, b.h, b.h + Math.PI / 2]) { const p = q => corners(q).map(([x, z]) => x * Math.cos(h) + z * Math.sin(h)), A = p(a), B = p(b); if (Math.max(...A) < Math.min(...B) + .05 || Math.max(...B) < Math.min(...A) + .05) return false; } return true; }
const t0 = performance.now(); let step = 0;
run(mins * 60, t => {
  step++;
  for (const c of cars) { if (c.free) continue;
    const o = was.get(c); if (o) { if (!o.on && c.on) flow.on++; if (o.on && !c.on) flow.off++; if (Math.hypot(c.cx - o.x, c.cz - o.z) > c.v / 60 + .12) { jump++; if (jump < 4) console.log('jump', c.type, o.on, c.on, Math.hypot(c.cx - o.x, c.cz - o.z).toFixed(2)); } if (c.a < -5 && o.a >= -5) { hard++; if (c.on) loop++; } }
    was.set(c, { on: c.on, x: c.cx, z: c.cz, a: c.a });
    const s = c.v < .1 ? (still.get(c) || 0) + 1 / 60 : 0; still.set(c, s); if (c.on) wait = Math.max(wait, s); if (s > stuck) { stuck = s; where = `${c.type} ${c.on || 'road'} ${c.route} ${c.cx | 0},${c.cz | 0} t${t | 0} commit${c.commit} lead ${c.lead && c.lead.type + (c.lead.on || 'road') + c.lead.route} gap${c.gap?.toFixed(1)}`; } }
  for (const p of peds) if (p.wp && !p.player) { const o = was.get(p); if (o && Math.hypot(p.x - o.x, p.z - o.z) > .13) jump++; was.set(p, { x: p.x, z: p.z }); const s = p.sp < .1 && !p.inShop ? (still.get(p) || 0) + 1 / 60 : 0; still.set(p, s); if (s > pedStill) { pedStill = s; const w = p.wp[p.i]; pedWhere = `${p.x.toFixed(1)},${p.z.toFixed(1)} to ${w.x.toFixed(1)},${w.z.toFixed(1)} cross${w.cross} visit${!!w.visit}`; } }
  if (step % 12) return;
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) if (overlap(cars[i], cars[j])) { const a = cars[i], b = cars[j], k = a.id + '-' + b.id; if (!hits.has(k)) hits.set(k, `t${t | 0} ${a.type}/${a.on || 'road'}/${a.route}/v${a.v.toFixed(1)} x ${b.type}/${b.on || 'road'}/${b.route}/v${b.v.toFixed(1)} at ${a.cx | 0},${a.cz | 0}`); }
  for (const p of peds) { if (p.player) continue; const d = roadDistance(p.x, p.z), c = junctions.some(([x, z]) => Math.abs(p.x - x) < 12 && Math.abs(p.z - z) < 12); if (!p.crossing && d < 6.8 && !c) inRoad++; if (d > 30 && !p.wp[p.i].open && !p.inShop) lost++; for (const c of cars) { const dx = p.x - c.cx, dz = p.z - c.cz, a = dx * Math.cos(c.h) + dz * Math.sin(c.h), b = -dx * Math.sin(c.h) + dz * Math.cos(c.h); if (Math.abs(a) < c.L / 2 && Math.abs(b) < c.W / 2 && c.v > .5) hit++; } }
});
console.log(`${cars.length} cars (${cars.filter(c => c.on).length} on the coast road), ${peds.length} people, ${((performance.now() - t0) / (mins * 3600)).toFixed(2)} ms a step; joined ${flow.on}, left ${flow.off}; hard braking ${hard} (${loop} on the loop); through the centre ${state.thru}`);
check('no cars overlap', !hits.size, [...hits.values()].slice(0, 6).join('\n     ')); check('no car waits over 100 s', stuck < 100, stuck.toFixed(0) + ' s, ' + where); check('loop cars wait under 70 s', wait < 70, wait.toFixed(0));
check('cars join and leave the loop', flow.on > mins && flow.off > mins); check('nothing jumps', jump < 3, jump); check('walkers stay off the road', inRoad < 3, inRoad); check('walkers stay on their routes', lost < 3, lost); check('nobody is driven over', !hit, hit); check('walkers keep moving', pedStill < 75, pedStill.toFixed(0) + ' s at ' + pedWhere); done();
