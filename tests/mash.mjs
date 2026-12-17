// Ten minutes of random keys: node tests/mash.mjs [minutes] [seed]. Nothing may break, get stuck in a wall or leave the map.
import { state, cars, peds, WALLS, check, done, start, game, run, emergency, shops } from './headless.mjs';
const input = await import('../src/gameplay/player/input.js'), jobs = await import('../src/gameplay/player/jobs.js'), S = await import('../src/gameplay/player/settings.js'), mins = +(process.argv[2] || 10);
const { hold, press, turn } = input.test; start(); const P = game.play('suv', 0x2a5aa8), seen = {}; let worst = 0, out = 0, nan = 0, near = 9, overRun = 0, still = 0, maxStill = 0; const was = { x: 0, z: 0 };
const pickKey = a => a[Math.floor(Math.random() * a.length)], count = k => { seen[k] = (seen[k] || 0) + 1; };
for (let i = 0; i < mins * 60 * 2; i++) {
  hold(['up', 'up', 'up', 'left', 'right', 'down', 'space', 'run'].filter(() => Math.random() < .4)); if (Math.random() < .5) turn((Math.random() - .5) * 1.5, 0);
  if (Math.random() < .2) press(pickKey(['use', 'use', 'view', 'horn', 'signL', 'signR', 'job', 'one', 'pause', 'pause'])); if (P.paused && Math.random() < .8) game.resume(true);
  if (Math.random() < .03 && P.mode === 'walk' && !P.me.down) game.meHome(); if (Math.random() < .01) game.carHome();
  if (!P.paused) run(.5, () => { game.drawGame(1 / 60); const c = P.car, x = P.mode === 'drive' ? c.cx : P.me.x, z = P.mode === 'drive' ? c.cz : P.me.z;
    if (!isFinite(c.cx + c.cz + c.h + P.me.x + P.me.z + P.money)) nan++; if (Math.max(Math.abs(x), Math.abs(z)) > S.EDGE + 1) out++;
    for (const w of WALLS) { if (!P.me.inShop && P.mode === 'walk') worst = Math.max(worst, Math.min(x - w[0], w[2] - x, z - w[1], w[3] - z)); for (let j = 0; j < 16; j += 2) worst = Math.max(worst, Math.min(c.pts[j] - w[0], w[2] - c.pts[j], c.pts[j + 1] - w[1], w[3] - c.pts[j + 1])); }
    if (Math.abs(c.v) > 1) for (const p of peds) if (!p.player) { const dx = p.x - c.cx, dz = p.z - c.cz, h = Math.cos(c.h), s = Math.sin(c.h); if (Math.abs(dx * h + dz * s) < c.L / 2 - .15 && Math.abs(-dx * s + dz * h) < c.W / 2 - .15) overRun++; } });
  count(P.paused ? 'paused' : P.me.down ? 'down' : P.shopping ? 'shopping' : P.me.inShop ? 'in shop' : P.mode); if (jobs.job()) count('on a job');
}
console.log(JSON.stringify(seen), '$' + P.money, (P.jobs || 0) + ' jobs'); check('no broken numbers', !nan); check('stays on the map', !out, out + ''); check('never inside a wall', worst < .5, 'deepest ' + worst.toFixed(2) + ' m'); check('never drives over a person', !overRun, overRun + ' steps'); done();
