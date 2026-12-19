// Shops, stepping into traffic, being hit, and blocking a lane: node tests/street.mjs [folder]
import { open } from './browser.mjs'; import fs from 'fs';
const dir = process.argv[2] || 'tests/out'; fs.mkdirSync(dir, { recursive: true });
const { browser, page: p, errors } = await open({ width: 1300, height: 800, seed: +(process.argv[3] || 12345) });
let bad = 0; const check = (n, ok, i = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', n, i); }, wait = ms => p.waitForTimeout(ms), shot = n => p.screenshot({ path: `${dir}/${n}.png` });
const put = (x, z, l) => p.evaluate(([x, z, l]) => { const { state } = __game; Object.assign(state.player.me, { x, z, vx: 0, vz: 0, inShop: null }); state.ride.look = l; }, [x, z, l]);
const hold = async (keys, ms) => { for (const k of keys) await p.keyboard.down(k); await wait(ms); for (const k of keys) await p.keyboard.up(k); };
await p.click('#enter-city'); await p.click('#roam'); await p.click('#slotList .slot .go'); await p.click('#play'); await wait(500);
// shop
const s = await p.evaluate(() => { const s = __game.shops.find(s => !s.reserved); return { x: s.x, z: s.z, nx: s.nx, nz: s.nz }; });
await put(s.x + s.nx * 1.4, s.z + s.nz * 1.4, Math.atan2(-s.nz, -s.nx)); await hold(['KeyW'], 2600); check('walks into a shop', await p.evaluate(() => !!__game.state.player.me.inShop), await p.textContent('#prompt')); await shot('shop');
await p.keyboard.press('KeyE'); await wait(300); await shot('shop-menu'); await p.keyboard.press('Digit1'); await wait(300); check('buys something', await p.evaluate(() => __game.state.player.bag.length === 1 && __game.state.player.money < 60), await p.textContent('#news')); await p.keyboard.press('KeyE');
await hold(['KeyS'], 2600); check('walks out again', await p.evaluate(() => !__game.state.player.me.inShop));
// step out with time to stop: they brake and shout
await p.evaluate(() => { __game.shout.count = 0; });
const near = (min, max, wantV) => p.evaluate(([min, max, wantV]) => new Promise(r => { let t = 0; const f = () => { const c = __sim.cars.find(c => !c.free && c.lcU === 1 && c.L < 7 && c.k === 0 && c.v > wantV && c.cz > 45 && c.cz < 170 && !__sim.cars.some(o => o !== c && o.k === 0 && o.cz < c.cz && c.cz - o.cz < max + 12 && Math.abs(o.cx - c.cx) < 2)); if (c) { const d = (min + max) / 2; Object.assign(__game.state.player.me, { x: c.cx, z: c.cz - c.L / 2 - d, vx: 0, vz: 0, inShop: null }); __game.state.ride.look = Math.PI / 2; window.__c = c; r(c.v); } else ++t < 3000 ? requestAnimationFrame(f) : r(null); }; f(); }), [min, max, wantV]);
let v = await near(22, 26, 8); await p.waitForFunction(() => { const m = __game.state.player.me, c = __c; return m.down || c.v < 1 || Math.abs(c.cx - m.x) > 1.6; }, null, { timeout: 6500 }).catch(() => {}); await shot('stopped'); const d1 = await p.evaluate(() => { const m = __game.state.player.me, c = __c; return { down: !!m.down, v: +c.v.toFixed(1), gap: +Math.hypot(c.fx - m.x, c.fz - m.z).toFixed(1), side: +Math.abs(c.cx - m.x).toFixed(1), changed: c.lane, past: c.cz < m.z }; }); check('a driver stops or goes round you', !d1.down && (d1.v < 1 || d1.side > 1.6), 'was doing ' + (v && v.toFixed(1)) + ' ' + JSON.stringify(d1)); await p.waitForFunction(() => __game.shout.count > 0 || __c.cz < __game.state.player.me.z, null, { timeout: 5000 }).catch(() => {}); check('and shouts, unless they went round', d1.past || d1.changed || await p.evaluate(() => __game.shout.count > 0), await p.evaluate(() => [...document.querySelectorAll('.say')].map(x => x.textContent).join(' | '))); await shot('shout');
// too close to stop
await put(9, 60, 0); await wait(4000); v = await near(2.4, 3, 9); await wait(900); check('hit when there is no time to stop', await p.evaluate(() => __game.state.player.me.down), 'was doing ' + (v && v.toFixed(1))); await shot('hit');
const stages = []; let last = '', t0 = Date.now(); while (Date.now() - t0 < 130000) { const st = await p.evaluate(() => { const i = __game.incident(); return i ? i.stage : 'done'; }); if (st !== last) { stages.push(st + '@' + Math.round((Date.now() - t0) / 1000)); last = st; await wait(st === 'coming' ? 4500 : st === 'help' ? 3500 : 700); await shot('inc-' + st); } if (st === 'done') break; await wait(250); }
check('police and ambulance sort it out', last === 'done', stages.join(' ')); check('back on your feet', await p.evaluate(() => !__game.state.player.me.down && !__sim.cars.some(c => c.frozen || c.siren) && !__sim.sig.hold));
// leave the car in a lane
await p.waitForFunction(() => !__sim.cars.some(c => !c.free && Math.hypot(c.cx - 5.25, c.cz - 90) < 9 + c.L / 2 + c.v * 1.5), null, { timeout: 120000 });
await p.evaluate(() => { const { state } = __game; Object.assign(state.player.car, { cx: 5.25, cz: 90, h: -Math.PI / 2, v: 0, vx: 0, vz: 0 }); Object.assign(state.player.me, { x: 9, z: 80 }); __game.shout.count = 0; });
let touch = false; for (let i = 0; i < 60; i++) { await wait(500); touch = touch || await p.evaluate(() => { const c = __game.state.player.car; return Math.hypot(c.cx - 5.25, c.cz - 90) > .05; }); }
check('traffic queues behind your parked car without hitting it', !touch, 'shouts ' + await p.evaluate(() => __game.shout.count)); await shot('blocked');
console.log('errors', errors.length); if (errors.length) bad++; await browser.close(); process.exit(bad ? 1 : 0);
