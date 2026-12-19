// The beginner's guide, step by step, and help for phones: node tests/lessons.mjs
import { start, game, run, check, done, input } from './headless.mjs';
const { LESSONS, learning, skipLessons } = await import('../src/gameplay/ui/lessons.js'), jobs = await import('../src/gameplay/player/jobs.js'), { pay } = await import('../src/gameplay/player/work.js'), S = await import('../src/gameplay/player/save.js');
start(); S.forget(); let P = game.play('hatch', 0x8e1717); const go = (s, keys = []) => { input.test.hold(keys); run(s, () => game.drawGame(1 / 60)); input.test.hold([]); };
check('a new game starts with the guide', P.lesson === 0 && learning(P)); go(1); check('standing still does not tick it off', P.lesson === 0);
go(5, ['up']); check('walking does', P.lesson === 1, 'step ' + P.lesson);
Object.assign(P.me, { x: P.car.cx - 1.4, z: P.car.cz, vx: 0, vz: 0 }); input.test.press('use'); go(9); check('getting in the car', P.mode === 'drive' && P.lesson === 2, P.mode + ' ' + P.lesson);
const z0 = 200; for (let i = 0; i < 3 && P.lesson === 2; i++) { Object.assign(P.car, { cx: 16, cz: z0, h: -Math.PI / 2, v: 0, vx: 0, vz: 0, twist: 0, wheel: 0, hurt: 0 }); go(5, ['up']); console.log('     drove', Math.round(z0 - P.car.cz), 'm, mode', P.mode, 'speed', P.car.v.toFixed(1), 'hurt', (P.car.hurt || 0).toFixed(2)); } // the same clear stretch again: the far end has a building
check('driving', P.lesson === 3, 'step ' + P.lesson);
go(20); check('then the fuel bar, then work', P.lesson === 4, 'step ' + P.lesson);
jobs.startJob('courier'); go(.2); check('taking a job', P.lesson === 5); jobs.endJob(); go(.2); check('giving it up asks for another', P.lesson === 4);
jobs.startJob('courier'); go(.2); check('the step is saved', S.load().lesson === 5); pay(10, 'Paid', 'courier'); go(.2); check('finishing it', P.lesson === 6); go(20); check('and the guide is over', P.lesson === LESSONS && !learning(P));
game.quit(); P = game.play('hatch', 0); check('it does not come back', !learning(P)); game.quit();
S.forget(); P = game.play('hatch', 0); skipLessons(P); check('it can be skipped', !learning(P) && S.load().lesson === LESSONS); game.quit();
const k = 'crossroads-save-' + S.activeSlot(), old = JSON.parse(localStorage.getItem(k)); delete old.lesson; localStorage.setItem(k, JSON.stringify(old)); P = game.play('hatch', 0); check('games from before the guide never see it', !learning(P)); done();
