// Plays on a phone-sized touch screen with real finger touches: node tests/phone.mjs [screenshot folder]
import { begin, open } from './browser.mjs'; import fs from 'fs';
const dir = process.argv[2] || 'tests/out-phone'; fs.mkdirSync(dir, { recursive: true });
const { browser, page: p, errors } = await open({ width: 844, height: 390, scale: 2, phone: true });
const cdp = await p.context().newCDPSession(p); let bad = 0;
const check = (name, ok, info = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', name, info); }, wait = ms => p.waitForTimeout(ms), shot = n => p.screenshot({ path: `${dir}/${n}.png` });
const fingers = new Map(); // id -> [x, y]
const send = type => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...fingers].map(([id, [x, y]]) => ({ x, y, id })) });
const down = async (id, x, y) => { fingers.set(id, [x, y]); await send('touchStart'); }, move = async (id, x, y) => { fingers.set(id, [x, y]); await send('touchMove'); };
const up = async id => { fingers.delete(id); await cdp.send('Input.dispatchTouchEvent', { type: fingers.size ? 'touchEnd' : 'touchEnd', touchPoints: [...fingers].map(([id, [x, y]]) => ({ x, y, id })) }); };
const tapAt = async (x, y) => { await down(9, x, y); await wait(60); await up(9); };
const centre = sel => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel);
const press = async (sel, ms, id = 5) => { const [x, y] = await centre(sel); await down(id, x, y); await wait(ms); await up(id); };
const me = () => p.evaluate(() => { const P = __game.state.player, f = x => +x.toFixed(2); return { mode: P.mode, x: f(P.me.x), z: f(P.me.z), sp: f(Math.hypot(P.me.vx, P.me.vz)), v: f(P.car.v), h: f(P.car.h), look: f(__game.state.ride.look ?? __game.state.ride.yaw) }; });

await wait(800); check('a touch screen gets touch controls', await p.evaluate(() => document.body.classList.contains('touch')));
check('fewer cars and people on a phone', await p.evaluate(() => __game.state.trafficMul < 1 && __game.state.crowdMul < 1), await p.evaluate(() => `${__sim.cars.length} cars, ${__sim.peds.length} people`));
await shot('title'); await tapAt(...await centre('#enter-city')); await wait(400); await shot('modes'); await tapAt(...await centre('#roam')); await wait(400); await shot('garage'); await tapAt(...await centre('#play')); await wait(1200);
check('starts at the wheel with the pedals showing', await p.evaluate(() => getComputedStyle(document.querySelector('#pad')).display === 'block' && document.querySelector('#pad').dataset.mode === 'drive')); await shot('start'); await begin(p); await wait(1200);
check('on foot, the stick and buttons show', await p.evaluate(() => getComputedStyle(document.querySelector('#pad')).display === 'block' && document.querySelector('#pad').dataset.mode === 'walk')); await shot('walk');
// walk with the stick: a little push walks, a full push runs
let a = await me(); await down(1, 110, 300); await move(1, 110, 282); await wait(1400); const slow = (await me()).sp; await move(1, 110, 230); await wait(1400); const fast = (await me()).sp; await up(1); let b = await me();
check('the stick walks, and runs when pushed all the way', Math.hypot(b.x - a.x, b.z - a.z) > 2 && slow > .3 && slow < 1.4 && fast > 3, `${slow} then ${fast} m/s`);
a = await me(); await down(2, 560, 170); for (let i = 1; i <= 8; i++) { await move(2, 560 + i * 14, 170); await wait(16); } await up(2); b = await me(); check('dragging the screen looks round', Math.abs(b.look - a.look) > .3, `${a.look} to ${b.look}`);
// to the car, tap the hint, drive with the pedals and the stick
await p.evaluate(() => { const P = __game.state.player; Object.assign(P.me, { x: P.car.cx - 1, z: P.car.cz + 1.5, vx: 0, vz: 0 }); }); await wait(400);
check('the hint by the car can be tapped', await p.evaluate(() => !document.querySelector('#prompt').hidden && document.querySelector('#prompt').textContent.includes('Get in'))); await tapAt(...await centre('#prompt')); await wait(9000);
check('gets in', (await me()).mode === 'drive'); await shot('car');
await p.evaluate(() => { __game.state.player.car.fuel = 0; }); await wait(500); await shot('dry'); check('out of fuel: the hint offers help', (await p.textContent('#prompt')).includes('roadside help')); await tapAt(...await centre('#prompt')); await wait(2500);
check('tapping it brings fuel, and you stay in the car', await p.evaluate(() => __game.state.player.car.fuel > 1.5 && __game.state.player.mode === 'drive')); await p.evaluate(() => { __game.state.player.car.fuel = 8; });
await press('#pad [data-k=up]', 2200); a = await me(); check('the gas pedal drives', Math.abs(a.v) > 3, a.v + ' m/s');
const [gx, gy] = await centre('#pad [data-k=up]'); await down(3, gx, gy); await down(1, 110, 300); await move(1, 166, 300); let wheel = 0; for (let i = 0; i < 13; i++) { await wait(100); wheel = Math.max(wheel, await p.evaluate(() => Math.abs(__game.state.player.car.wheel || 0))); } await shot('steer'); await up(1); await up(3); b = await me();
check('the stick steers', Math.abs(b.h - a.h) > .3 || wheel > .2, `${a.h} to ${b.h}, wheel ${wheel.toFixed(2)}`); // the wheel itself: on a slow computer the car can reach a shopfront first and stop turning
const [bx, by] = await centre('#pad [data-k=down]'); await down(4, bx, by); for (let i = 0; i < 60 && Math.abs((await me()).v) > .25; i++) await wait(50); await up(4); await wait(300); a = await me(); // held after stopping, it reverses, like S check('the brake stops it', Math.abs(a.v) < .2, a.v + ' m/s'); await press('#pad .exit', 80); await wait(6000); check('Exit gets out', (await me()).mode === 'walk');
await press('#pad [data-k=job]', 80); await wait(400); const board = await p.evaluate(() => !document.querySelector('#shop').hidden); await shot('board'); await tapAt(...await centre('#shopClose')); await wait(300); check('the job board opens, and its cross closes it', board && await p.evaluate(() => document.querySelector('#shop').hidden));
await press('#pad [data-k=pause]', 80); await wait(300); check('the pause button pauses', await p.evaluate(() => __game.state.player.paused)); await tapAt(...await centre('#resume')); await wait(300); check('and Keep playing goes on', await p.evaluate(() => !__game.state.player.paused));
await p.setViewportSize({ width: 390, height: 844 }); await wait(400); check('held upright, it asks to be turned', await p.evaluate(() => getComputedStyle(document.querySelector('#turn')).display === 'flex')); await shot('upright'); await p.setViewportSize({ width: 844, height: 390 });
console.log('errors', errors.length); if (errors.length) bad++; await browser.close(); console.log(bad ? bad + ' failed' : 'all good'); process.exit(bad ? 1 : 0);
