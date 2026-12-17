// Many accidents at high speed: node tests/accidents.mjs [how many] [seed]
import { open } from './browser.mjs';
const { browser, page: p, errors } = await open({ seed: +(process.argv[3] || 5) });
await p.click('#play'); await p.waitForTimeout(400);
const r = await p.evaluate(n => {
  const { state, incident } = __game, S = __sim, P = state.player, out = [], f = x => +x.toFixed(1); state.speed = 0; state.player.me.x = 9; state.player.me.z = 100;
  for (let q = 0; q < n; q++) {
    Object.assign(P.me, { x: 9, z: 130, vx: 0, vz: 0 }); for (let i = 0; i < 60 * 12; i++) S.simStep(1 / 60);
    let c, i = 0; for (; i < 60 * 60 && !c; i++) { S.simStep(1 / 60); c = S.cars.find(c => !c.free && c.v > 7 && Math.max(Math.abs(c.cx), Math.abs(c.cz)) < 170 && (q % 3 || Math.max(Math.abs(c.cx), Math.abs(c.cz)) < 24)); } if (!c) continue;
    const d = c.L / 2 + 2; Object.assign(P.me, { x: c.cx + Math.cos(c.h) * d, z: c.cz + Math.sin(c.h) * d, vx: 0, vz: 0, inShop: null }); for (i = 0; i < 90 && !incident(); i++) S.simStep(1 / 60);
    const I = incident(); if (!I) { out.push('missed v' + f(c.v)); continue; } let st = 'hit', t = 0, over = 0, log = [`${c.type} k${I.k} d${f(I.d)} dir${I.dir}`];
    for (i = 0; i < 60 * 120 && incident(); i++) { S.simStep(1 / 60); t += 1 / 60; if (I.stage !== st) { log.push(I.stage + '@' + Math.round(t) + (I.stage === 'help' ? ' ev ' + I.ev.map(e => f(Math.abs(e.stop - e.d))) : '')); st = I.stage; }
      if (P.me.down) { const a = P.me.x - c.cx, b = P.me.z - c.cz, h = Math.cos(c.h), s = Math.sin(c.h); if (Math.abs(a * h + b * s) < c.L / 2 - .1 && Math.abs(-a * s + b * h) < c.W / 2) over++; }
      if (st === 'leave' && i % 900 === 0) log.push('crew ' + I.crew.length + ' ev ' + I.ev.map(e => f(e.d) + '/' + f(e.v))); }
    log.push('end@' + Math.round(t) + (incident() ? ' STUCK' : '') + ' under ' + f(over / 60)); out.push(log.join(' | '));
  } return out; }, +(process.argv[2] || 10));
console.log(r.join('\n')); console.log('errors', errors.length); await browser.close(); process.exit(r.some(x => /STUCK/.test(x)) || errors.length ? 1 : 0);
