// Bugs that were reported once and must stay fixed: node tests/fixes.mjs
import { start, game, state, run, check, done, input } from './headless.mjs';
const { GARAGES } = await import('../src/shared/solids.js'), { visuals } = await import('../src/shared/visuals.js'), { toWorld } = await import('../src/shared/cabinSpots.js');
const { load } = await import('../src/gameplay/player/save.js'), { target, job, startJob } = await import('../src/gameplay/player/jobs.js'), { wantsGarage } = await import('../src/gameplay/player/garage.js'), { setSpeed } = await import('../src/gameplay/ui/speed.js'), { update } = await import('../src/gameplay/index.js');
const G = { x: -70, z: 25, nx: 0, nz: -1, name: 'Test Garage' }; GARAGES.push(G); start();
const use = () => input.test.press('use'), real = s => { for (let i = 0; i < s * 60; i++) update(1 / 60, () => {}); }, fresh = t => { if (state.player) game.quit(); localStorage.removeItem('crossroads-save'); return game.play(t || 'hatch', 0x8e1717); };
const park = P => Object.assign(P.car, { cx: G.x, cz: G.z, h: -Math.PI / 2, v: 0, vx: 0, vz: 0 }), item = (P, w) => P.menu.findIndex(m => m[0].startsWith(w)), sit = P => { [P.me.x, P.me.z] = toWorld(P.car, 0, -1.4); use(); real(9); return P.mode === 'drive'; };
// 1
setSpeed(0); let P = fresh(); P.me.x = 0; P.me.z = 40; input.test.hold(['up']); let x = P.me.x, z = P.me.z; real(1); check('1 can walk after pausing the city', Math.hypot(P.me.x - x, P.me.z - z) > .8); input.test.hold([]);
// 2
P = fresh(); check('2 in the car', sit(P)); park(P); real(.3); use(); check('2 the mechanic, from the car', !!P.shopping); game.buy(item(P, 'Get out')); real(6); check('2 out at the garage', P.mode === 'walk' && !P.busy, P.mode);
[P.me.x, P.me.z] = toWorld(P.car, 0, -1.4); real(.1); use(); real(9); check('2 and back in with E', P.mode === 'drive' && !P.shopping, P.mode);
use(); game.buy(item(P, 'Get out')); real(6); P.me.x = G.x; P.me.z = G.z - 4.4; use(); check('2 the mechanic, on foot', !!P.shopping); game.buy(item(P, 'Get in')); real(9); check('2 back in from the menu', P.mode === 'drive' && !P.shopping, P.mode);
// 3
Object.assign(P.car, { cx: 2, cz: 100, h: -Math.PI / 2, v: 0, vx: 0, vz: 0 }); visuals.mapOpen = () => true; input.test.hold(['up']); real(.1); input.test.hold(['up']); real(1); check('3 no gas with the map open', Math.abs(P.car.v) < .1, P.car.v); use(); check('3 E does nothing', P.mode === 'drive' && !P.busy);
P.car.vz = -12; real(4); check('3 a moving car stops', Math.abs(P.car.v) < .2, P.car.v.toFixed(2)); visuals.mapOpen = () => false; input.test.hold([]); P = fresh(); visuals.mapOpen = () => true; real(.1); input.test.hold(['up']); x = P.me.x; z = P.me.z; real(1); check('3 no walking either', Math.hypot(P.me.x - x, P.me.z - z) < .1); visuals.mapOpen = () => false; input.test.hold([]);
// 5, 6
P = fresh(); P.money = 100; P.car.hurt = 1; P.car.dents = [{ a: 2, b: .3, na: -1, nb: 0, deep: .4 }]; P.car.dentId = 1; input.test.press('tow'); check('5 towing is saved', P.money === 75 && load().money === 75, load().money);
P.car.hurt = .5; P.me.x = G.x; P.me.z = G.z - 4.4; use(); game.buy(item(P, 'New colour')); let s = load(); check('6 repainting keeps the damage', P.car.hurt === .5 && s.cars.hatch.hurt === .5 && s.cars.hatch.dents.length === 1 && s.cars.hatch.paint === P.car.paint && s.money === 60); use();
game.quit(); P = game.play('hatch', 0); check('6 and it comes back the same', P.car.hurt === .5 && P.car.dents[0].deep === .4 && P.car.paint === s.cars.hatch.paint);
// 7
P.mode = 'walk'; startJob(); check('7 job and garage are separate', job() && target() && target().name !== G.name && wantsGarage(P) === G); startJob(); check('7 no job: no job marker', !target() && wantsGarage(P) === G);
// 10
game.quit(); P = game.play('suv', 0); check('10 no free car from the menu', P.car.type === 'hatch'); P.money = 300; park(P); P.me.x = G.x; P.me.z = G.z - 4.4; use(); P.car.bumps = 1; game.buy(item(P, 'Buy: SUV')); check('10 bought', P.car.type === 'suv' && P.money === 190 && P.car.hurt !== .5);
game.buy(item(P, 'Your Hatchback')); check('10 the first car is still yours, still damaged', P.car.type === 'hatch' && P.car.hurt === .5 && P.money === 190 && P.car.bumps === 1); P.car.hurt = 1; P.money = 5; use(); use(); game.buy(item(P, 'Patch')); check('10 never stuck with a wreck', P.car.hurt === .7 && P.money === 0, P.car.hurt); use();
P.car.hurt = .9; real(1.2); check('10 damage is saved at once', load().cars.hatch.hurt === .9); game.quit();
const slotKey = 'crossroads-save-' + (await import('../src/gameplay/player/save.js')).activeSlot(); localStorage.setItem(slotKey, JSON.stringify({ money: 120, bag: [], type: 'suv', paint: 5, hurt: .3 })); s = load(); check('10 old saves still work', s.money === 120 && s.cars.suv.hurt === .3 && s.type === 'suv'); localStorage.setItem(slotKey, '{"money":null,"bag":[]}'); localStorage.removeItem(slotKey + '-spare'); check('10 broken saves are ignored', load() === null); done();
