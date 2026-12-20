// No new shaders while playing, because building one makes the game stand still: node tests/smooth.mjs
import { begin, open } from './browser.mjs';
const { browser, page: p, errors } = await open({ width: 1100, height: 720 }); let bad = 0; const check = (name, ok, info = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', name, info); }, wait = ms => p.waitForTimeout(ms);
await p.waitForFunction(() => !document.querySelector('#load:not(.ready)'), null, { timeout: 90000 }); check('nothing is left of the spare car', await p.evaluate(() => !__sim.cars.some(c => c.free) && !__game.state.ride));
await p.waitForFunction(() => performance.getEntriesByName('built in the background').length === 3, null, { timeout: 120000 }); check('night and rain are built while in the menu', true);
await p.evaluate(() => { window.built = 0; const G = WebGL2RenderingContext.prototype, f = G.linkProgram; G.linkProgram = function (x) { window.built++; return f.call(this, x); }; });
const step = async (name, act, ms, want) => { await p.evaluate(() => { window.built = 0; }); await act(); await wait(ms); const n = await p.evaluate(() => window.built), ok = !want || await p.evaluate(m => __game.state.player.mode === m, want); check(name, n === 0 && ok, n + ' new shaders' + (ok ? '' : ', but not in mode ' + want)); };
const key = k => () => p.keyboard.press(k), toCar = () => p.evaluate(() => { const P = __game.state.player; Object.assign(P.me, { x: P.car.cx - 1, z: P.car.cz + 1.5, vx: 0, vz: 0 }); });
await step('the menu, up to the cars', async () => { await p.click('#enter-city'); await p.click('#roam'); await p.click('#slotList .slot .go'); }, 1500);
await step('starting to play, at the wheel', () => p.click('#play'), 2500, 'drive'); await step('starting on foot', () => begin(p), 2000, 'walk');
for (const [sky, hour, rain] of [['day', 13, 0], ['night', 22.5, 0], ['rain', 13, 1]]) {
  await p.evaluate(([h, r]) => { __sim.sky3.hour = h; __sim.sky3.rain = __sim.sky3.wantRain = r; }, [hour, rain]); await wait(2500);
  await step(sky + ': first person on foot', key('c'), 600); await step(sky + ': and back', key('c'), 600);
  await toCar(); await wait(600); await step(sky + ': getting in', key('e'), 7000, 'drive'); await step(sky + ': outside the car', key('c'), 600); await step(sky + ': inside again', key('c'), 600); await step(sky + ': getting out', key('e'), 6000, 'walk');
  if (sky === 'day') { await step('a driver leans out and shouts', () => p.evaluate(() => { const s = __game.state, me = s.player.me, c = __sim.cars.filter(c => !c.free && c.L < 5.2 && c.type !== 'bus' && c.type !== 'truck').sort((a, b) => Math.hypot(a.cx - me.x, a.cz - me.z) - Math.hypot(b.cx - me.x, b.cz - me.z))[0]; __game.shout(c, 'block'); window.leaned = s.shouters.length; }), 1500); check('somebody did lean out', await p.evaluate(() => window.leaned === 1)); await wait(2500);
    await step('a crash: dents, smoke and sparks', () => p.evaluate(() => { const s = __game.state, c = s.player.car; c.dents = [{ a: 1.8, b: 0, na: -1, nb: 0, deep: .4 }]; c.dentId = 1; c.hurt = .95; s.impacts.push({ t: s.blinkT, x: c.cx, z: c.cz, nx: 1, nz: 0, k: 1 }); }), 1500); await toCar(); await wait(600); await step('getting into the dented car', key('e'), 7000, 'drive'); await step('outside it', key('c'), 600); await key('c')(); await wait(400); await key('e')(); await wait(6000); }
}
await p.evaluate(() => { Object.assign(__sim.sky3, { hour: 13, rain: 0, wantRain: 0 }); }); await begin(p, 'bike', 0xff421f); await wait(2500);
check('the bike is there', await p.evaluate(() => __game.state.player.car.type === 'bike')); await toCar(); await wait(600);
await step('getting on the bike', key('e'), 5000, 'drive'); await step('seen from outside', key('c'), 600); await step('through the rider\'s eyes', key('c'), 600); await step('getting off', key('e'), 4000, 'walk');
await step('a crash on the bike', () => p.evaluate(() => { const s = __game.state, c = s.player.car; c.dents = [{ a: .8, b: 0, na: -1, nb: 0, deep: .3 }]; c.dentId = 1; c.hurt = .95; s.impacts.push({ t: s.blinkT, x: c.cx, z: c.cz, nx: 1, nz: 0, k: 1 }); }), 1500);
console.log('errors', errors.length, errors.slice(0, 3)); await browser.close(); console.log(bad || errors.length ? bad + ' failed' : 'all good'); process.exit(bad || errors.length ? 1 : 0);
