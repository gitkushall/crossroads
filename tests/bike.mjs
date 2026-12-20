// The motorbike in the city, no graphics needed: node tests/bike.mjs
import { start, game, state, run, input, cars, peds, check, done } from './headless.mjs';
const { toCar, toWorld } = await import('../src/shared/cabinSpots.js'), { load, forget, useSlot } = await import('../src/gameplay/player/save.js'), { garageMenu } = await import('../src/gameplay/player/garage.js'), { startJob } = await import('../src/gameplay/player/jobs.js'), { WALLS } = await import('../src/shared/solids.js');
const T = input.test, use = () => T.press('use'), until = (f, s = 14) => { let t = 0; while (!f() && t < s) { run(1 / 60, () => game.drawGame(1 / 60)); t += 1 / 60; } return t; };
start(); useSlot(1); forget(1);
let P = game.play('bike', 0x2a5aa8), c = P.car; check('a new game can start on the bike', c.type === 'bike' && c.paint === 0x2a5aa8);
for (const side of [-1, 1]) { // on from either side, always ending up in the saddle; off on the left
  [P.me.x, P.me.z] = toWorld(c, -.3, side * 1.2); run(.2); let through = 0; use();
  const t = until(() => { if (P.me.seat && !P.me.seat.u) { const [a, b] = toCar(c, P.me.x, P.me.z); if (Math.abs(a) < c.L / 2 && Math.abs(b) < c.W / 2) through++; } return P.mode === 'drive' && !P.busy; });
  check(`getting on from the ${side < 0 ? 'left' : 'right'}`, P.mode === 'drive' && !through && state.rider === P.me && !peds.includes(P.me), t.toFixed(1) + ' s'); run(.5);
  check('     a foot on the ground while it stands', c.foot === 1 && c.roll < -.03 && c.roll > -.2); use(); const t2 = until(() => P.mode === 'walk' && !P.busy);
  check('     and off again on the left', P.mode === 'walk' && !P.me.seat && !state.rider && toCar(c, P.me.x, P.me.z)[1] < -c.W / 2, t2.toFixed(1) + ' s');
}
[P.me.x, P.me.z] = toWorld(c, -.3, -1.2); use(); run(.3); use(); check('E again hurries', until(() => P.mode === 'drive' && !P.busy) < 1.6);
{ const { jobBoard } = await import('../src/gameplay/player/jobs.js'), b = jobBoard(() => {}); check('on the bike the board starts with what you can do', b.length === 9 && b[0][1].startsWith('bike') && b.slice(-3).every(r => r[1].startsWith('needs a car')), b.map(r => r[0].split('\n')[0]).join(', ')); }
startJob('ride'); check('no passengers on the bike', !state.player.me.down && !(await import('../src/gameplay/player/jobs.js')).job());
// riding
const town = WALLS.splice(0), put = v => Object.assign(c, { cx: 100, cz: 100, h: 0, vx: v, vz: 0, v, twist: 0, wheel: 0, bank: 0, roll: 0, hurt: 0, pull: 0, ax: 0, fuel: 4 }), { drive } = await import('../src/gameplay/player/playerCar.js'), go = (s, keys) => { T.hold(keys); for (let i = 0; i < s * 60; i++) { drive(c, 1 / 60, true); c.cx = c.cz = 100; } T.hold([]); };
put(0); go(4, ['up']); check('quick off the line', c.v > 17, (c.v * 3.6).toFixed(0) + ' km/h after 4 s'); check('both feet up when rolling', c.foot === 0);
put(16); go(1, ['right']); const right = c.roll; put(16); go(1, ['left']); check('it leans into the bend', right > .3 && c.roll < -.3, `${(right * 57.3).toFixed(0)}° right, ${(-c.roll * 57.3).toFixed(0)}° left`);
put(20); go(2.2, []); check('and stands up again on the straight', Math.abs(c.roll) < .03); put(15); go(4, ['space']); check('it stops and stays', Math.abs(c.v) < .01); WALLS.push(...town);
// falling off: a hard crash throws you, a small bump does not
const crash = v => { put(v); WALLS.push([110, 90, 114, 110]); const t = until(() => P.mode === 'walk', 2.5); WALLS.pop(); return t; };
crash(5); check('a small bump keeps you in the saddle', P.mode === 'drive' && !P.me.down);
crash(17); check('a hard crash throws you off', P.mode === 'walk' && P.me.down && peds.includes(P.me) && !state.rider && c.fell); check('     you land clear of the wall', P.me.x < 110); check('     and get up by yourself', until(() => !P.me.down, 5) < 3.5 && !state.ride.inside);
[P.me.x, P.me.z] = toWorld(c, -.3, -1.2); run(.2); use(); until(() => P.mode === 'drive' && !P.busy); check('     then ride on', P.mode === 'drive' && !c.fell);
// garage, money and saves
Object.assign(c, { v: 0, vx: 0, vz: 0, hurt: .4, dents: [] }); P.money = 200; let menu = garageMenu(P, () => {}, () => {}); check('the garage speaks of a bike', menu.some(m => m[0].startsWith('Repair the bike')));
menu.find(m => m[0] === 'Buy: Hatchback')[2](); check('a car can be bought with the bike kept', P.car.type === 'hatch' && P.cars.bike && P.cars.bike.hurt === .4); P.save(); game.quit();
P = game.play('hatch', 1); menu = garageMenu(P, () => {}, () => {}); const own = menu.find(m => m[0].startsWith('Your Motorbike')); check('swapping back to the bike is free', own && own[1] === 0); own[2](); check('     and it is the same bike', P.car.type === 'bike' && P.car.paint === 0x2a5aa8); game.quit();
localStorage.setItem('crossroads-save-2', JSON.stringify({ money: 10, bag: [], type: 'van', cars: { van: { paint: 1, hurt: 0 } } })); const old = load(2); check('an older save gets a bike too, and keeps its van', old.type === 'van' && old.cars.bike && old.cars.bike.hurt === 0);
useSlot(2); P = game.play('bike', 1); check('and can ride it straight away', P.car.type === 'bike' && P.money === 10); game.quit(); check('nothing left behind', !cars.some(q => q.type === 'bike') && !state.rider); forget(2); useSlot(1); done();
