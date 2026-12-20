// Jobs, saving and red lights, no graphics needed: node tests/jobs.mjs
import { state, cars, peds, check, done, start, game, run, sig } from './headless.mjs';
const jobs = await import('../src/gameplay/player/jobs.js'), { load } = await import('../src/gameplay/player/save.js');
start(); const P = game.play('hatch', 0x8e1717), park = (x, z) => Object.assign(P.car, { cx: x, cz: z, v: 0, vx: 0, vz: 0 });
jobs.startJob(); let J = jobs.job(); check('a delivery starts', J && J.kind === 'parcel'); const from = J.from, end = J.end;
check('only the right shop answers', !jobs.atCounter(end) && !!jobs.atCounter(from)); jobs.useCounter(from); check('parcel picked up', J.stage === 'carry'); run(5); jobs.useCounter(end); check('paid for the delivery', P.money > 60 && !jobs.job(), '$' + P.money); check('saved', load().money === P.money);
const clear = a => run(150, () => cars.some(o => !o.free && Math.hypot(o.cx - a.rx, o.cz - a.rz) < 14)); // don't drop the car onto someone
let paid = 0, rides = 0, stuck = 0; const i = peds.indexOf(P.me); peds.splice(i, 1); P.mode = 'drive'; state.ride = { role: 'car', who: P.car, inside: true, yaw: 0, pitch: 0, idle: 0, fov: 66, h: 0 };
for (let n = 0; n < 25; n++) { const before = P.money; jobs.startJob(); J = jobs.job(); if (!J) continue; rides++; run(2); clear(J.at); park(J.at.rx, J.at.rz); const t = run(15, () => jobs.job().stage !== 'drive'); if (t >= 15) { stuck++; jobs.endJob(); continue; } park(16, 70); run(3); clear(J.at); park(J.at.rx, J.at.rz); run(3); if (P.money > before) paid++; park(16, 70); run(4); }
check('passengers get in, out and pay', paid === rides, `${paid} of ${rides}, ${stuck} never got in`); check('marks out of five', P.stars.every(s => s >= 1 && s <= 5), P.stars.join(' '));
run(100); check('passengers leave the game afterwards', !peds.some(p => p.script), peds.filter(p => p.script).length + '');
sig.ph = 3; sig.t = 0; const c = P.car; c.line = 18; Object.assign(c, { cx: 1.75, cz: 17 + c.L / 2, h: -Math.PI / 2 }); check('notices a red light', jobs.watchLights(c)); done();
