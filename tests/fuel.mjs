// Fuel: burning it, running dry, roadside help, filling up at a station, and keeping it in the save: node tests/fuel.mjs
import { start, game, run, check, done, input } from './headless.mjs';
import { STATIONS } from '../src/shared/solids.js';
const fuel = await import('../src/gameplay/player/fuel.js'), { load } = await import('../src/gameplay/player/save.js'), { FUEL } = await import('../src/gameplay/player/settings.js');
const S = { x: -70, z: 30, nx: 1, nz: 0, name: 'Test Gas', pumps: [{ x: -71, z: 25 }, { x: -71, z: 35 }] }; STATIONS.push(S); start();
const P = game.play('hatch', 0x8e1717); P.money = 200; P.me.x = P.car.cx - 1.4; P.me.z = P.car.cz; input.test.press('use'); run(9); check('in the car', P.mode === 'drive');
const c = P.car, put = (x, z, h, v = 0) => Object.assign(c, { cx: x, cz: z, h, vx: Math.cos(h) * v, vz: Math.sin(h) * v, v, twist: 0, wheel: 0 });
check('a new car has a full tank', fuel.share(c) > .99, fuel.gallons(fuel.fuelOf(c)));
check('every price is $3 a gallon', FUEL.price === 3);

// driving burns it, faster with the pedal down
put(16, 200, -Math.PI / 2); const full = fuel.fuelOf(c); let gone = 0, x0 = c.cz;
input.test.hold(['up']); run(6); input.test.hold([]); const pedal = full - fuel.fuelOf(c), metres = Math.abs(c.cz - x0); gone = pedal;
check('driving burns fuel', pedal > 0, `${pedal.toFixed(3)} gal over ${metres.toFixed(0)} m`);
const km = metres / 1000 / pedal * fuel.tankOf(c); check('a full tank lasts several km', km > 5 && km < 15, km.toFixed(1) + ' km at full throttle');
const before = fuel.fuelOf(c); run(3); check('coasting burns less than the pedal', before - fuel.fuelOf(c) < gone / 2);

// low fuel: a marker to the nearest station
c.fuel = fuel.tankOf(c) * .1; check('low fuel points to a station', fuel.wantsFuel(P) === S);

// empty: no power, then roadside help
c.fuel = 0; put(16, 200, -Math.PI / 2); input.test.hold(['up']); run(3); input.test.hold([]); check('an empty tank does not drive', Math.abs(c.v) < .3, c.v.toFixed(2) + ' m/s');
let m = P.money; input.test.press('tow'); run(1); check('T brings fuel when the tank is empty', Math.abs(fuel.fuelOf(c) - FUEL.rescueGallons) < .01 && P.money === m - FUEL.rescue, `$${m} to $${P.money}`);
c.fuel = 0; P.money = 0; input.test.press('tow'); run(1); check('roadside help even with no money', fuel.fuelOf(c) > 0 && P.money === 0); P.money = 200;
input.test.hold(['up']); run(3); input.test.hold([]); check('and the car drives again', Math.abs(c.v) > 3);

// filling up
c.fuel = 2; put(S.pumps[0].x, S.pumps[0].z, Math.PI); run(.5);
check('stopped at a pump: fill up', fuel.pumpAt(c.cx, c.cz) === S); m = P.money; input.test.press('use'); run(.1);
check('the pump menu opens', P.shopping && P.menu && P.menu[0][0].startsWith('Fill the tank'), P.menu && P.menu.map(i => i[0] + ' ' + i[1]).join(' | '));
const want = Math.round((fuel.tankOf(c) - c.fuel) * 3); game.buy(0); check('a full tank at $3 a gallon', fuel.share(c) === 1 && P.money === m - want, `paid $${m - P.money}, expected $${want}`);
check('the menu closes after filling', !P.shopping);
c.fuel = 0; P.money = 7; input.test.press('use'); run(.1); check('short of money: as much as you can afford', P.menu[0][0].startsWith('All you can afford')); game.buy(0); check('2.3 gallons for $7', Math.abs(c.fuel - 2.3) < .01 && P.money === 0, `${c.fuel.toFixed(2)} gal, $${P.money} left`);
P.money = 200; c.fuel = 1; input.test.press('use'); run(.1); const ten = P.menu.findIndex(i => i[0].startsWith('$10')); check('$10 of fuel is offered', ten > 0); m = P.money; game.buy(ten); check('$10 buys 3.3 gallons', P.money === m - 10 && Math.abs(c.fuel - 1 - 10 / 3) < .01);
put(S.pumps[0].x + 9, S.pumps[0].z, 0); run(.2); input.test.press('use'); run(9); check('away from the pump E just gets out', P.mode === 'walk' && !P.shopping);

// saved with the car
c.fuel = 3.25; P.save(); const s = load(); check('the tank is saved with the car', s.cars.hatch.fuel === 3.25, JSON.stringify(s.cars.hatch.fuel)); done();
