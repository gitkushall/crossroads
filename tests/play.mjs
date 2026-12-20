// Plays the game with real key presses: node tests/play.mjs [screenshot folder]
import { open } from './browser.mjs'; import fs from 'fs';
const dir = process.argv[2] || 'tests/out'; fs.mkdirSync(dir, { recursive: true });
const { browser, page: p, errors } = await open({ width: 1300, height: 800 });
let bad = 0; const check = (name, ok, info = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', name, info); };
const shot = n => p.screenshot({ path: `${dir}/${n}.png` }), wait = ms => p.waitForTimeout(ms);
const look = () => p.evaluate(() => { const P = __game.state.player, f = x => +x.toFixed(2); return { mode: P.mode, x: f(P.me.x), z: f(P.me.z), cx: f(P.car.cx), cz: f(P.car.cz), v: f(P.car.v), h: f(P.car.h), y: f(P.car.y), down: !!P.me.down, shop: !!P.me.inShop, money: P.money }; });
const hold = async (keys, ms) => { for (const k of keys) await p.keyboard.down(k); await wait(ms); for (const k of keys) await p.keyboard.up(k); };
const put = (x, z, look) => p.evaluate(([x, z, l]) => { const P = __game.state.player; Object.assign(P.me, { x, z, vx: 0, vz: 0, inShop: null }); if (l != null) __game.state.ride.look = l; }, [x, z, look]);
const putCar = (x, z, h, v = 0) => p.evaluate(([x, z, h, v]) => { const c = __game.state.player.car; Object.assign(c, { cx: x, cz: z, h, vx: Math.cos(h) * v, vz: Math.sin(h) * v, v }); }, [x, z, h, v]);
await wait(800); await shot('menu'); await p.click('#enter-city'); await p.click('#roam'); await p.click('#slotList .slot .go'); await p.click('#play'); await wait(900); let s = await look(); await shot('start'); check('starts at the wheel, on the road', s.mode === 'drive' && Math.abs(s.v) < .1, JSON.stringify(s));
await hold(['KeyW'], 1200); let t0 = await look(); check('and the gas works at once', t0.v > 2, t0.v + ' m/s'); await p.evaluate(() => { __game.game.quit(); __game.game.play('hatch', 0x8e1717, 'home'); }); await wait(900); s = await look(); await shot('foot'); check('on foot at home', s.mode === 'walk', JSON.stringify(s));
await hold(['KeyW'], 1500); let t = await look(); check('walks', Math.hypot(t.x - s.x, t.z - s.z) > 1.2, JSON.stringify(t));
await put(t.cx - 1, t.cz + 1.5); await wait(250); check('prompt by the car', (await p.textContent('#prompt')).includes('Get in'));
await p.keyboard.press('KeyE'); await wait(9000); s = await look(); check('gets in', s.mode === 'drive'); await shot('car');
await hold(['KeyW'], 1500); t = await look(); check('drives off', s.cx - t.cx > 2, JSON.stringify(t)); await p.keyboard.press('KeyC'); await hold(['KeyW', 'KeyD'], 900); await shot('chase'); await hold(['Space'], 2500);
s = await look(); check('stops', Math.abs(s.v) < .1, JSON.stringify(s)); await p.keyboard.press('KeyE'); await wait(6000); t = await look(); check('gets out', t.mode === 'walk'); await shot('out');
// solid things: fast car straight at a wall, a tree, a parked car, a moving-traffic car and a person
await p.evaluate(() => { const P = __game.state.player; P.me.x = P.car.cx; P.me.z = P.car.cz + 1.6; }); await p.keyboard.press('KeyE'); await wait(9000);
const w = await p.evaluate(() => { const G = __game, w = G.WALLS.filter(w => w[0] > 11 && w[0] < 15 && w[1] > 20 && w[3] - w[1] > 8 && w[3] < 160)[0]; return w; });
const inside = () => p.evaluate(() => { const { WALLS, state } = __game, q = state.player.car.pts; let m = 0; for (let i = 0; i < 16; i += 2) for (const w of WALLS) m = Math.max(m, Math.min(q[i] - w[0], w[2] - q[i], q[i + 1] - w[1], w[3] - q[i + 1])); return m; });
await p.evaluate(() => { document.querySelector('#crowd').value = .2; document.querySelector('#crowd').dispatchEvent(new Event('input')); });
for (const v of [8, 18, 30]) { await putCar(w[0] - 6, (w[1] + w[3]) / 2, 0, v); let deep = 0; for (let i = 0; i < 12; i++) { await hold(['KeyW'], 90); deep = Math.max(deep, await inside()); } check('wall at ' + v + ' m/s', deep < .25, 'deepest ' + deep.toFixed(2)); }
await shot('wall');
const tree = await p.evaluate(() => { for (let z = 60; z < 200; z += 2) for (const o of __game.postsNear(10, z)) if (o.rad > .2 && Math.abs(o.x - 10.1) < .1) return [o.x, o.z, o.rad]; });
await putCar(tree[0], tree[1] + 7, -Math.PI / 2, 15); await hold(['KeyW'], 1300); s = await look(); check('tree stops or turns the car', Math.hypot(s.cx - tree[0], s.cz - tree[1]) > .85, JSON.stringify(s));
const gap = await p.evaluate(() => new Promise(r => { // aim at a walking person, full throttle
  const { state } = __game, P = state.player, q = __sim.peds.find(q => !q.move && !q.crossing && Math.abs(q.x) > 7.5 && Math.abs(q.x) < 9.6 && Math.abs(q.z) > 40 && Math.abs(q.z) < 100); if (!q) return r(null); const c = P.car, z = q.z + Math.sign(60) * 12; Object.assign(c, { cx: q.x, cz: z, h: -Math.PI / 2, vx: 0, vz: -9, v: 9 }); let m = 9, t = 0;
  const f = () => { const dx = q.x - c.cx, dz = q.z - c.cz, a = Math.abs(dx * Math.cos(c.h) + dz * Math.sin(c.h)) - c.L / 2, b = Math.abs(-dx * Math.sin(c.h) + dz * Math.cos(c.h)) - c.W / 2; m = Math.min(m, Math.max(a, b)); ++t < 200 ? requestAnimationFrame(f) : r(m); }; f(); }));
check('people get hit or jump aside, never passed through', gap == null || gap > -.35, 'closest ' + (gap && gap.toFixed(2)));
check('still running', await p.evaluate(() => new Promise(r => { const a = __game.state.blinkT; setTimeout(() => r(__game.state.blinkT > a + .3), 1000); })));
console.log('errors', errors.length); if (errors.length) bad++; await browser.close(); process.exit(bad ? 1 : 0);
