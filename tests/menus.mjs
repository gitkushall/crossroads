// The save slots and the pause menu, clicked through in a real browser: node tests/menus.mjs [screenshot folder]
import { open } from './browser.mjs'; import fs from 'fs';
const dir = process.argv[2] || 'tests/out-menus'; fs.mkdirSync(dir, { recursive: true });
const { browser, page: p, errors } = await open({ width: 1100, height: 720 }); let bad = 0;
const check = (name, ok, info = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', name, info); }, wait = ms => p.waitForTimeout(ms), shot = n => p.screenshot({ path: `${dir}/${n}.png` });
const shown = sel => p.evaluate(s => { const e = document.querySelector(s); return !!e && !e.closest('[hidden]') && e.getClientRects().length > 0; }, sel);
const click = async sel => { await p.click(sel); await wait(250); };
await p.evaluate(() => { for (let n = 1; n <= 3; n++) localStorage.removeItem('crossroads-save-' + n); localStorage.removeItem('crossroads-settings'); }); await wait(800);

await click('#enter-city'); check('Play asks for a mode', await shown('#modes')); await click('#roam'); check('a new player goes straight to choosing a vehicle', await shown('#garage-menu') && await p.evaluate(() => localStorage.getItem('crossroads-slot') === '1')); await shot('first-garage');
await click('.home-back >> visible=true'); check('and Back goes to Play, not to three empty saves', await shown('#modes')); await click('#roam');
await click('#play'); await wait(1200); check('in the game, in save 1', await p.evaluate(() => !!__game.state.player && localStorage.getItem('crossroads-slot') === '1'));
await p.evaluate(() => { __game.state.player.money = 99; __game.state.player.save(); });

await p.keyboard.press('Escape'); await wait(400); check('Esc pauses', await shown('#pauseMain')); check('the pause menu names the save', (await p.textContent('#sofar')).startsWith('Save 1'));
await click('#openSettings'); check('Settings opens', await shown('#settings')); await shot('settings');
await click('#setQuality [data-q=low]'); await wait(600);
check('Low graphics: fewer cars and people, and the panel says so', await p.evaluate(() => __game.state.quality === 'low' && __game.state.trafficMul < .6 && document.getElementById('trafV').textContent === '55%'));
await p.fill('#setLook', '2'); await p.dispatchEvent('#setLook', 'input'); check('look speed changes and is remembered', await p.evaluate(() => JSON.parse(localStorage.getItem('crossroads-settings')).look === 2) && (await p.textContent('#setLookV')) === '2.0×');
const before = await p.evaluate(() => document.getElementById('sound').getAttribute('aria-pressed')); await click('#setSound');
check('the sound switch works', await p.evaluate(b => document.getElementById('sound').getAttribute('aria-pressed') !== b && JSON.parse(localStorage.getItem('crossroads-settings')).sound === (b !== 'true'), before));
await click('#settings .back'); check('Back returns to the pause menu', await shown('#pauseMain'));

await click('#openRestart'); check('Restart says what it will do', (await p.textContent('#restartWhat')).includes('Save 1')); await shot('restart');
await click('#switchSave'); await wait(500); check('Switch save goes to the slots', await shown('#slots-menu') && !(await p.evaluate(() => !!__game.state.player)));
check('save 1 is a card with its vehicle and money', (await p.textContent('#slotList .slot:nth-child(1)')).includes('$99') && await p.evaluate(() => document.querySelector('#slotList .slot.last img').complete && document.querySelector('#slotList .slot.last img').naturalWidth > 0)); check('the other two offer a new game', await p.evaluate(() => [2, 3].every(n => document.querySelector(`#slotList .slot:nth-child(${n}) .go`).textContent === 'New game'))); await shot('slots-one');
await click('#slotList .slot:nth-child(2) .go'); check('an empty card leads to choosing a car', await shown('#garage-menu')); await click('.home-back >> visible=true'); check('and Back returns to the save cards', await shown('#slots-menu'));
await click('#slotList .slot:nth-child(1) .go'); await click('#play'); await wait(1200); check('Continue brings save 1 back', await p.evaluate(() => __game.state.player && __game.state.player.money === 99));
await p.keyboard.press('KeyJ'); await wait(300); check('J opens the job board', await shown('#shop')); await p.keyboard.press('KeyJ'); await wait(300); check('and J closes it', !(await shown('#shop')));
await p.keyboard.press('KeyJ'); await wait(300); await p.keyboard.press('Digit1'); await wait(300); check('a job shows a notice', await shown('#news')); await p.evaluate(() => __game.game.quit()); check('leaving clears it', !(await shown('#news'))); await p.evaluate(() => __game.game.play('hatch', 1)); await wait(600);
await p.evaluate(() => { const G = __game.GARAGES[0]; Object.assign(__game.state.player.car, { cx: G.x, cz: G.z, h: Math.atan2(G.nz, G.nx), v: 0, vx: 0, vz: 0, hurt: .4 }); }); await wait(600); await p.keyboard.press('KeyE'); await wait(400); await shot('mechanic');
check('the mechanic\'s long list keeps its Close hint in view', await p.evaluate(() => { const a = document.querySelector('#shop').getBoundingClientRect(), b = document.querySelector('#shop p').getBoundingClientRect(); return document.querySelectorAll('#goods button').length > 9 && b.height > 0 && b.bottom <= a.bottom && a.bottom <= innerHeight; }));
await p.keyboard.press('Digit0'); check('0 picks the last line: get out', await p.waitForFunction(() => __game.state.player.mode === 'walk' && !__game.state.player.busy, null, { timeout: 15000 }).then(() => true, () => false));
await p.keyboard.press('Escape'); await wait(400); await click('#openRestart'); await click('#restartSave'); check('starting over asks first', (await p.textContent('#restartSave')).startsWith('Sure'));
await click('#restartSave'); await wait(500); check('then erases the save and offers a first car', await shown('#garage-menu') && await p.evaluate(() => !localStorage.getItem('crossroads-save-1')));
await p.reload(); await p.waitForFunction(() => window.__sim, null, { timeout: 60000 }); await wait(800);
check('settings are kept after reloading', await p.evaluate(() => __game.state.quality === 'low'));
await click('#watch'); check('Watch city opens over the crossroads', await p.evaluate(() => document.querySelector('#views [data-v=aerial]').classList.contains('on') && Math.hypot(__sim.cam.tx, __sim.cam.tz) < 10 && !__game.state.player)); await wait(900); await shot('watch');
console.log('errors', errors.length, errors.slice(0, 3)); await browser.close(); console.log(bad || errors.length ? `${bad} failed` : 'all good'); process.exit(bad || errors.length ? 1 : 0);
