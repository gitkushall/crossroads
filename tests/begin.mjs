// A game begins at the wheel on a busy street: node tests/begin.mjs
import { state, cars, peds, shops, start, game, run, check, done, seed, input } from './headless.mjs';
const { roadDistance } = await import('../src/shared/island.js'), S = await import('../src/gameplay/player/save.js'), { clear } = { clear: () => S.forget() };
start(); const near = (a, o, r) => Math.hypot((o.cx ?? o.x) - a.cx, (o.cz ?? o.z) - a.cz) < r; let spots = new Set(), busy = [], shopsBy = [], touch = 0, hit = 0, onRoad = 0, right = 0, N = 24;
for (let n = 0; n < N; n++) {
  seed(n + 1); clear(); run(7); const type = ['hatch', 'van', 'bike', 'vortex'][n % 4], P = game.play(type, 1, 'street'), c = P.car; spots.add(Math.round(c.cx) + ' ' + Math.round(c.cz));
  if (P.mode === 'drive' && state.rider === P.me && !peds.includes(P.me)) onRoad += roadDistance(c.cx, c.cz) < 0 || Math.min(Math.abs(c.cx), Math.abs(c.cz)) < 7 ? 1 : 0;
  const dx = Math.cos(c.h), dz = Math.sin(c.h), side = c.cx * -dz + c.cz * dx; if (side > 3 && side < 7) right++; // the right-hand lane, going towards the lights
  touch += cars.filter(o => o !== c && near(c, o, (c.L + o.L) / 2 + .5) && Math.abs((o.cx - c.cx) * -dz + (o.cz - c.cz) * dx) < 2).length; busy.push(cars.filter(o => o !== c && near(c, o, 70)).length + peds.filter(p => near(c, p, 50)).length); shopsBy.push(shops.filter(s => near(c, s, 45)).length);
  c.hurt = 0; run(12); if ((c.hurt || 0) > 0 || P.mode !== 'drive') hit++; game.quit();
}
check('at the wheel, on the road', onRoad === N, `${onRoad} of ${N}`); check('in the right-hand lane', right === N, `${right} of ${N}`); check('never on top of another car', !touch, touch + '');
check('people and traffic around', Math.min(...busy) > 8, 'between ' + Math.min(...busy) + ' and ' + Math.max(...busy)); check('shops beside you', Math.min(...shopsBy) >= 3, 'at least ' + Math.min(...shopsBy)); check('nobody drives into you while you look around', !hit, hit + '');
clear(); let P = game.play('hatch', 1, 'street'); input.test.hold(['up']); run(2); input.test.hold([]); check('the gas works at once', P.car.v > 2, P.car.v.toFixed(1) + ' m/s'); P.car.hurt = 1; P.save(); game.quit();
P = game.play('hatch', 1, 'street'); check('a wreck waits at home, and you stand beside it', P.mode === 'walk' && Math.hypot(P.car.cx - 16, P.car.cz - 70) < 1); P.car.hurt = 0; P.car.fuel = 0; P.save(); game.quit();
P = game.play('hatch', 1, 'street'); check('so does a car without fuel', P.mode === 'walk'); game.quit(); clear(); done();
