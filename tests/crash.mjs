// Crashing, running people over, towing and repairs: node tests/crash.mjs
import { start, game, state, cars, peds, run, check, done, input, emergency } from './headless.mjs';
import { GARAGES } from '../src/shared/solids.js';
import { nearestGarage } from '../src/gameplay/player/garage.js';
GARAGES.push({ x: -70, z: 25, nx: 0, nz: -1, name: 'Test Garage' }); start();
const P = game.play('hatch', 0x8e1717); P.me.x = P.car.cx - 1.4; P.me.z = P.car.cz; input.test.press('use'); run(9); check('in the car', P.mode === 'drive');
const put = (x, z, h, v) => Object.assign(P.car, { cx: x, cz: z, h, vx: Math.cos(h) * v, vz: Math.sin(h) * v, v, twist: 0, wheel: 0 }), E = () => { const i = emergency.incident(); return i && i.stage; };
for (const v of [1.5, 5, 10, 18]) { P.car.hurt = 0; P.car.dents = []; put(-8, 30, Math.PI, v); run(1.5); console.log(`     wall at ${v} m/s: ${Math.round(P.car.hurt * 100)}% damage, ${P.car.dents.length} dents`); }
check('an 18 m/s crash dents the car but leaves it driveable', P.car.hurt > .1 && P.car.hurt <= .18 && P.car.dents.length > 0);
// moving traffic
let rammed = 0, back = 0, towed = 0, lost = 0; P.car.hurt = 0;
for (let n = 0; n < 14; n++) {
  let o = null; run(60, () => { o = cars.find(c => !c.free && c.v > 5 && c.L < 7 && c.lcU === 1 && !c.on && Math.max(Math.abs(c.cx), Math.abs(c.cz)) > 30 && Math.max(Math.abs(c.cx), Math.abs(c.cz)) < 120 && !cars.some(q => q !== c && Math.hypot(q.cx - c.cx, q.cz - c.cz) < 14)); return !o; }); if (!o) continue;
  P.car.hurt = 0; const side = n % 2 ? 1 : -1, h = o.h + side * 1.2, t = .35; put(o.cx + Math.cos(o.h) * o.v * t - Math.cos(h) * (12 * t + 2.4), o.cz + Math.sin(o.h) * o.v * t - Math.sin(h) * (12 * t + 2.4), h, 12); run(1.5);
  if (!o.loose) continue; rammed++; put(16, 70, Math.PI, 0); run(90, () => o.loose != null && cars.includes(o)); if (!cars.includes(o)) towed++; else if (!o.loose) back++; else { lost++; console.log('     still loose', o.loose.stage, o.loose.t.toFixed(0), o.cx | 0, o.cz | 0, (o.hurt || 0).toFixed(2)); }
}
check('traffic is shoved aside when rammed', rammed > 6, rammed + ' of 14'); check('and drives on or is taken away', back + towed >= rammed - 1, `${back} drove on, ${towed} towed, ${lost} still there`); check('some can drive on', back > 0);
check('positions stay sane', cars.every(c => isFinite(c.cx + c.cz + c.h + c.v)));
// people
P.car.hurt = 0; P.money = 200; let hit = null;
for (let n = 0; n < 20 && !hit; n++) { const p = peds.find(p => !p.player && !p.move && !p.inShop && !p.wp[p.i].visit && p.sp > .5 && !p.knock); if (!p) { run(2); continue; } const h = Math.atan2(p.vz, p.vx) + Math.PI; put(p.x - Math.cos(h) * 4.5, p.z - Math.sin(h) * 4.5, h, 9); run(.8); if (p.down && emergency.incident()?.p === p) hit = p; }
check('a severe knock starts the emergency response', !!hit && E()==='hit'); let last = ''; const seen = []; P.car.vx = P.car.vz = 0;
run(120, t => { const s = E(); if (s !== last) { seen.push((s || 'over') + '@' + t.toFixed(0)); last = s; } return !(t > 5 && !s); }); check('help comes and it is settled', !E(), seen.join(' ')); check('they get up and walk on', hit && !hit.down && !hit.knock, hit && `${hit.down} ${hit.fallen}`); check('you pay a fine', P.money < 200, '$' + P.money);
// tow and repair
P.car.hurt = 1; P.money = 300; put(20, 60, Math.PI, 0); input.test.hold(['up']); run(3); check('a wreck does not drive', Math.abs(P.car.v) < .3); input.test.hold([]); input.test.press('tow'); run(1); const g = GARAGES[0]; check('towed to the garage', Math.hypot(P.car.cx - g.x, P.car.cz - g.z) < 1, '$' + P.money);
input.test.press('use'); check('the mechanic offers work', !!P.shopping && P.menu.length > 4, P.menu && P.menu.map(m => m[0] + ' $' + m[1]).join(', ')); game.buy(0); check('repaired', P.car.hurt === 0 && P.car.dents.length === 0, '$' + P.money);
const n = cars.length; game.buy(3); check('swap the car', P.car.type !== 'hatch' && cars.length === n, P.car.type + ' $' + P.money); game.buy(P.menu.length - 1); run(1); check('and get out', P.mode === 'walk' && !P.shopping, P.mode); done();
