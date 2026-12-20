// Do cars, bodies and the camera obey the rules of physics? node tests/physics.mjs
import { state, cars, peds, game, run, input, start, check, done, WALLS } from './headless.mjs';
import { update } from '../src/gameplay/index.js';
const { drive, freeCar } = await import('../src/gameplay/player/playerCar.js'), { DRIVE, CARS } = await import('../src/gameplay/player/settings.js'), T = input.test;
start(); let low = 0; for (let i = 0; i < 1440; i++) update(1 / 144, () => { for (const p of peds) if (!(p.phase >= 0 && p.phase < Math.PI * 2)) low++; }); check('walking steps stay in range when drawn in between', low === 0);
const P = game.play('hatch', 1); P.me.x = P.car.cx - .2; P.me.z = P.car.cz - 1.5; T.press('use'); run(9); const mine = P.car;
const alone = () => { for (let i = cars.length - 1; i >= 0; i--) if (cars[i] !== mine) cars.splice(i, 1); for (let i = peds.length - 1; i >= 0; i--) if (!peds[i].player) peds.splice(i, 1); }; alone();
const town = WALLS.splice(0), put = (c, o) => Object.assign(c, { cx: 100, cz: 100, h: 0, vx: 0, vz: 0, v: 0, twist: 0, wheel: 0, pull: 0, hurt: 0, dents: [], gasPedal: 0, brakePedal: 0, ax: 0, pitch: 0, roll: 0, pv: 0, rv: 0 }, o), grip = t => DRIVE.tyre * CARS[t].tyre, drift = c => Math.atan2(-c.vx * Math.sin(c.h) + c.vz * Math.cos(c.h), Math.abs(c.vx * Math.cos(c.h) + c.vz * Math.sin(c.h)));
const step = (c, secs, keys, each) => { T.hold(keys); for (let i = 0; i < secs * 60; i++) { const vx = c.vx, vz = c.vz; drive(c, 1 / 60, true); c.cx = c.cz = 100; if (each) each(i / 60, Math.hypot(c.vx - vx, c.vz - vz) * 60); } T.hold([]); };

// grip is shared between braking and turning, for every car, dry and wet
for (const wet of [1, .8]) for (const type in CARS) {
  state.grip = wet; const c = freeCar(type, 0, 0, 0, 0); let most = 0, spin = 0; const limit = grip(type) * wet;
  for (const keys of [['right'], ['right', 'down'], ['left', 'up'], ['down']]) for (const v of [8, 14, 22, 30]) { put(c, { vx: v, v }); step(c, 1.2, keys, (t, a) => { if (Math.hypot(c.vx, c.vz) > .5) most = Math.max(most, a); /* below that it is parking, which snaps the last 0.1 m/s */ if (Math.hypot(c.vx, c.vz) > 5) spin = Math.max(spin, Math.abs(drift(c))); }); }
  check(`${type} ${wet < 1 ? 'wet' : 'dry'}: never more grip than the tyres have`, most < limit * 1.04 + .9, /* plus air and rolling drag */ `${most.toFixed(1)} of ${limit.toFixed(1)} m/s²`); check('     and stays in hand without the handbrake', spin < .5, `drifts ${(spin * 57.3).toFixed(0)}° at most`); cars.splice(cars.indexOf(c), 1);
}
state.grip = 1;
for (const type of ['hatch', 'van', 'bike']) { // at speed a short tap on the key is a small correction, and the car takes a moment to follow
  const c = freeCar(type, 0, 0, 0, 0); put(c, { vx: 25, v: 25 }); step(c, .15, ['right']); step(c, 2, []); const tap = c.h * 57.3; put(c, { vx: 25, v: 25 }); let t = 0; step(c, 1, ['right'], now => { if (!t && c.twist > .22) t = now; });
  check(`${type}: calm steering at 90 km/h`, tap > .4 && tap < 3.4 && t > .07, `a tap turns it ${tap.toFixed(1)}°, answers in ${t.toFixed(2)} s`); cars.splice(cars.indexOf(c), 1);
}
let c = mine; put(c, { vx: 13, v: 13 }); let wide = 0; step(c, 1.1, ['right', 'space'], () => { if (Math.hypot(c.vx, c.vz) > 4) wide = Math.max(wide, Math.abs(drift(c))); }); check('the handbrake makes it slide', wide > .5, (wide * 57.3).toFixed(0) + '°');
put(c, { vx: 20, v: 20 }); let dive = 0, level = 0; step(c, .6, ['down'], () => { dive = Math.min(dive, c.pitch); }); put(c, { vx: 14, v: 14 }); step(c, 1, ['right'], () => { level = Math.min(level, c.roll); }); check('it dives when braking and leans in corners', dive < -.02 && level < -.04, `${(-dive * 57.3).toFixed(1)}° and ${(-level * 57.3).toFixed(1)}°`);
put(c, {}); step(c, 3, []); check('parked means parked', c.v === 0 && Math.abs(c.pitch) < .002 && c.cx === 100);
put(c, { vx: 25, v: 25 }); step(c, 8, ['space']); check('the handbrake stops it and holds', Math.abs(c.v) < .01);
for (const hz of [60, 90, 144]) { // the picture moves evenly on any screen
  put(c, { vx: 12, v: 12 }); T.hold(['up', 'right']); for (let i = 0; i < hz; i++) update(1 / hz, () => {}); const turns = []; let before = null; for (let i = 0; i < hz; i++) update(1 / hz, () => { if (before !== null) turns.push(Math.atan2(Math.sin(c.h - before), Math.cos(c.h - before))); before = c.h; });
  const mean = turns.reduce((a, b) => a + b) / turns.length, off = Math.max(...turns.map(t => Math.abs(t / mean - 1))); check(`turning is drawn evenly at ${hz} pictures a second`, off < .2, `worst ${(off * 100).toFixed(0)}% off`); T.hold([]);
}
// crashes: no energy from nowhere, a flat hit does not spin you, a corner hit does, the light one gives way
const energy = o => .5 * (o.vx ** 2 + o.vz ** 2) + .5 * (o.L ** 2 + o.W ** 2) / 12 * (o.twist || 0) ** 2; WALLS.push([110, 60, 130, 140]);
for (const v of [4, 12, 25, 36]) { put(c, { cx: 107.4, vx: v, v }); const e0 = energy(c); let e = 0, deep = -1e9, spun = 0; for (let i = 0; i < 90; i++) { drive(c, 1 / 60); if (i > 20) e = Math.max(e, energy(c)); deep = Math.max(deep, c.fx - 110); spun = Math.max(spun, Math.abs(c.twist)); } check(`flat into a wall at ${Math.round(v * 3.6)} km/h`, e < e0 * .2 && deep < .6 && c.cx < 110 && spun < .3, `keeps ${(100 * e / e0).toFixed(0)}% of the energy, spins ${spun.toFixed(2)}`); }
WALLS.length = 0; WALLS.push([110, 100.5, 130, 140]); put(c, { cx: 104, vx: 12, v: 12 }); let turned = 0; for (let i = 0; i < 60; i++) { drive(c, 1 / 60); turned = Math.max(turned, Math.abs(c.twist)); } check('clipping a corner spins you round', turned > .8, turned.toFixed(1) + ' rad/s'); WALLS.length = 0;
const van = freeCar('van', 0, 109, 100, 0); put(c, { vx: 12, v: 12 }); const push0 = 1.1 * 12; let ours = 0, theirs = 0; for (let i = 0; i < 40 && !theirs; i++) { drive(c, 1 / 60); ours = c.vx; theirs = van.vx; } const m = 1.1 * ours + 2.3 * theirs; check('a hatchback into a van: momentum is passed on', theirs > 2 && Math.abs(m - push0) < push0 * .2, `${ours.toFixed(1)} and ${theirs.toFixed(1)} m/s, ${(100 * m / push0).toFixed(0)}% of the push left`); cars.splice(cars.indexOf(van), 1);
// on foot
WALLS.push(...town); put(c, { cx: 16, cz: 70 }); T.press('use'); run(9); const me = P.me; check('back on foot', P.mode === 'walk'); Object.assign(me, { x: 5, z: 60, vx: 0, vz: 0 }); state.ride.look = 1.57;
const speed = () => Math.hypot(me.vx, me.vz); alone(); T.hold(['up', 'run']); let t = run(2, () => speed() < 3.4); check('a run takes a moment to build up', t > .25 && t < 1, t.toFixed(2) + ' s'); T.hold([]); t = run(2, () => speed() > .2); check('and to stop', t > .12 && t < .7, t.toFixed(2) + ' s');
state.ride.inside = true; T.hold(['down']); run(1); const slow = speed(); T.hold(['up']); run(1); check('walking backwards is slower', slow < speed() * .75, `${slow.toFixed(1)} and ${speed().toFixed(1)} m/s`); T.hold([]); done();
