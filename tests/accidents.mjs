// Many accidents, no graphics needed: node tests/accidents.mjs [how many] [-v]
import { state, cars, peds, check, done, start, game, emergency, run, sig } from './headless.mjs';
const n = +(process.argv[2] || 30), verbose = process.argv.includes('-v'), f = x => +x.toFixed(1), { incident } = emergency;
start(); const P = game.play('hatch', 0x8e1717); let hits = 0, missed = 0, stuck = 0, late = 0, under = 0, times = [];
for (let q = 0; q < n; q++) {
  Object.assign(P.me, { x: 9, z: 130, vx: 0, vz: 0 }); run(10);
  let c; run(60, () => { c = cars.find(c => !c.free && c.v > 6 && Math.max(Math.abs(c.cx), Math.abs(c.cz)) < 170 && (q % 3 || Math.max(Math.abs(c.cx), Math.abs(c.cz)) < 24)); return !c; }); if (!c) continue;
  const w0 = Date.now(), d = c.L / 2 + 1.5 + c.v * .12; Object.assign(P.me, { x: c.cx + Math.cos(c.h) * d, z: c.cz + Math.sin(c.h) * d, vx: 0, vz: 0, inShop: null }); run(1.5, () => !incident());
  const I = incident(); if (!I) { missed++; continue; } hits++; let st = '', over = 0, log = [`${c.type} k${I.k} d${f(I.d)} dir${I.dir}`], helpAt = 0;
  const t = run(150, t => { if (!incident()) return false;
    if (I.stage !== st) { st = I.stage; if (st === 'help') helpAt = t; log.push(st + '@' + Math.round(t) + ' ' + I.ev.map(e => f(Math.abs(e.stop - e.d)) + (e.why ? '(' + e.why + ')' : ''))); }
    if (P.me.down) { const a = P.me.x - c.cx, b = P.me.z - c.cz, h = Math.cos(c.h), s = Math.sin(c.h); if (Math.abs(a * h + b * s) < c.L / 2 - .1 && Math.abs(-a * s + b * h) < c.W / 2) over++; } });
  times.push(t); log.push(`end@${t.toFixed(0)} cars ${cars.length} people ${peds.length} wall ${((Date.now() - w0) / 1000).toFixed(1)}s`); if (t >= 149) { stuck++; log.push('STUCK ' + I.stage + ' crew' + I.crew.length + ' ' + I.ev.map(e => f(e.d) + '/' + f(e.v) + e.why)); emergency.clearIncident(); } if (helpAt > 25) late++; if (over > 30) under++;
  if (verbose || t >= 149 || helpAt > 25) console.log(log.join(' | '));
}
times.sort((a, b) => a - b); console.log(`${hits} accidents, ${missed} drivers managed to stop, typical time ${f(times[times.length >> 1])} s, longest ${f(times.at(-1))} s`);
check('every accident gets resolved', !stuck, stuck + ' stuck'); check('help arrives quickly', late <= hits * .1, late + ' late'); check('nobody left under a car', !under, under + '');
check('streets go back to normal', !cars.some(c => c.frozen || c.siren) && !sig.hold && !peds.some(p => p.script)); done();
