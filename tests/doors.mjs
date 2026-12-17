// Getting in and out through the driver's door: every car, both sides, blocked doors, stopping halfway.
import { game, input, run, state, cars, peds } from './headless.mjs';
const { toCar, toWorld } = await import('../src/shared/cabinSpots.js'), { update } = await import('../src/gameplay/index.js'); let bad = 0; const check = (n, ok, m = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', n, m); };
const use = () => input.test.press('use'), count = P => peds.filter(p => p === P.me).length;
const until = (f, s = 14) => { let t = 0; while (!f() && t < s) { run(1 / 60, () => game.drawGame(1 / 60)); t += 1 / 60; } return t; };
for (const type of ['hatch', 'sedan', 'suv', 'pickup', 'van', 'taxi']) for (const side of [-1, 1]) {
  localStorage.removeItem('crossroads-save'); const P = game.play(type, 0x8e1717), c = P.car; [P.me.x, P.me.z] = toWorld(c, 0, side * (c.W / 2 + .5)); run(.2);
  let inside = 0, open = 0; use(); const t = until(() => { open = Math.max(open, c.door || 0); if (P.me.seat && !P.me.seat.u) { const [a, b] = toCar(c, P.me.x, P.me.z); if (Math.abs(a) < c.L / 2 + .1 && Math.abs(b) < c.W / 2 + .1) inside++; } return P.mode === 'drive' && !P.busy; });
  const got = P.mode === 'drive' && open > .99 && !inside && !c.door && count(P) === 0 && state.rider === P.me;
  open = 0; use(); const t2 = until(() => { open = Math.max(open, c.door || 0); return P.mode === 'walk' && !P.busy; });
  check(`${type}, ${side < 0 ? 'driver' : 'passenger'} side`, got && P.mode === 'walk' && open > .99 && !c.door && count(P) === 1 && !state.rider && !P.me.seat, `in ${t.toFixed(1)} s, out ${t2.toFixed(1)} s`); game.quit();
}
{ const P = game.play('hatch', 0x8e1717), c = P.car; [P.me.x, P.me.z] = toWorld(c, 0, -1.4); use(); run(1.5); game.quit(); check('quit halfway', !state.player && !state.rider && !peds.some(p => p.seat) && !cars.includes(c)); }
{ const P = game.play('hatch', 0x8e1717), c = P.car; [P.me.x, P.me.z] = toWorld(c, 0, -1.4); use(); run(1); game.pause(); const d = c.door; for (let i = 0; i < 60; i++) update(1 / 60, () => {}); check('waits while paused', c.door === d, d); game.meHome(); game.resume(true); check('back to the car halfway', P.mode === 'drive' && !P.busy); game.quit(); }
{ const P = game.play('hatch', 0x8e1717), c = P.car; [P.me.x, P.me.z] = toWorld(c, 0, -1.4); use(); run(.2); use(); const t = until(() => !P.busy); check('E again hurries', t < 2.2, t.toFixed(1) + ' s'); game.quit(); }
{ const P = game.play('hatch', 0x8e1717), c = P.car, { PARKED } = await import('../src/shared/solids.js'), [x, z] = toWorld(c, 0, -2.3); const q = { x, z, cx: x, cz: z, h: c.h, L: 4, W: 1.7, l: 4, w: 1.7 }; PARKED.push(q); [P.me.x, P.me.z] = toWorld(c, 0, 1.4); use(); run(1); check('no room for the door: still gets in', P.mode === 'drive' && !c.door); PARKED.pop(); game.quit(); }
console.log(bad ? bad + ' failed' : 'all good'); process.exit(bad ? 1 : 0);
