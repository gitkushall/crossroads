// Things that used to lock up the city: node tests/stuck.mjs
import { start, game, run, cars, emergency, check, done } from './headless.mjs';
const { HALF } = await import('../src/shared/layout.js'), { RING, roadDistance } = await import('../src/shared/island.js');
start(); const P = game.play('hatch', 1), me = P.me, step = () => game.drawGame(1 / 60);
// a left-turner that rolled past the line as the light changed must still get out of the junction
let c = null; run(200, () => { c = cars.find(c => !c.free && !c.on && c.route === 'L' && !c.committed && c.s > c.path.boxS && c.s < c.path.boxS + 8); return !c; });
check('a left-turner waits in the junction', !!c); if (c) { Object.assign(c, { stopDec: 'stop', v: 0, a: 0 }); const t = run(120, () => cars.includes(c) && c.k >= 0 && c.s < c.path.boxS + 30); check('and gets out of it again', t < 119, t.toFixed(0) + ' s'); }
// knocked down where two roads meet: the ambulance leaves you on the pavement, not on the other road
for (const [x, z] of [[5.3, RING - 5], [5.3, RING + 2], [-5.3, -RING + 4], [RING - 4, 5.3]]) {
  Object.assign(me, { x, z, vx: 0, vz: 0 }); emergency.knockedDown(me, cars.find(c => !c.free), 8, 0, 0); run(1, step); emergency.resolve(); check(`hit at ${x}, ${z}: back on the pavement`, !me.down && roadDistance(me.x, me.z) > HALF, `${me.x.toFixed(1)}, ${me.z.toFixed(1)}`); emergency.clearIncident();
}
done();
