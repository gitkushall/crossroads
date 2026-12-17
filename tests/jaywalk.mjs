// Cross the road anywhere, without looking: node tests/jaywalk.mjs [times]
import { state, cars, check, done, start, game, emergency, run, talk } from './headless.mjs';
const input = (await import('../src/gameplay/player/input.js')).test, n = +(process.argv[2] || 60); start(); const P = game.play('hatch', 0x8e1717);
for (const pace of ['walk', 'run']) { let hit = 0, close = 0, over = 0, shouts = 0;
  for (let q = 0; q < n; q++) { const z = (q % 2 ? -1 : 1) * (32 + (q * 13) % 120); Object.assign(P.me, { x: 8.2, z, vx: 0, vz: 0, down: false }); input.hold([]); run(2 + q % 5); talk.shout.count = 0; Object.assign(P.me, { x: 8.2, z }); state.ride.look = Math.PI; input.hold(pace === 'run' ? ['up', 'run'] : ['up']); let near = 99;
    run(25, () => { for (const c of cars) if (!c.free && c.v > 2) near = Math.min(near, Math.hypot(c.fx - P.me.x, c.fz - P.me.z)); return !emergency.incident() && P.me.x > -8; });
    if (emergency.incident()) { hit++; emergency.clearIncident(); } else { over++; if (near < 4) close++; } if (talk.shout.count) shouts++; }
  console.log(`${pace}: crossed safely ${over} of ${n} (${close} close calls), hit ${hit}, shouted at ${shouts} times`); if (pace === 'walk') check('usually they stop for you', hit < n * .25); else check('running out is riskier but not hopeless', hit < n * .5); }
input.hold([]); done();
