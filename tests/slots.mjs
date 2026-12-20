// Save slots, backup files and settings, no graphics needed: node tests/slots.mjs
import { start, game, state, run, check, done } from './headless.mjs';
const S = await import('../src/gameplay/player/save.js'), { prefs, setPref, DENSITY } = await import('../src/gameplay/player/prefs.js'), { START_MONEY } = await import('../src/gameplay/player/settings.js');

// the one save from before slots becomes slot 1
const old = JSON.stringify({ money: 321, bag: [], type: 'sedan', cars: { sedan: { paint: 1, hurt: 0 } } });
localStorage.removeItem('crossroads-save-1'); localStorage.setItem('crossroads-save', old); await import('../src/gameplay/player/save.js?again'); // a fresh copy of the module, as on a new visit
check('an old save moves into slot 1', S.load(1) && S.load(1).money === 321 && !localStorage.getItem('crossroads-save'));

// slots keep apart
start(); S.forget(1); S.forget(2); S.forget(3); S.useSlot(1);
let P = game.play('hatch', 0x8e1717); P.money = 111; P.save(); game.quit();
S.useSlot(2); P = game.play('van', 0x8e1717); check('an empty slot starts a new game', P.money === START_MONEY && P.car.type === 'van'); P.money = 222; run(3, () => game.drawGame(1 / 60)); P.save(); game.quit();
check('each slot keeps its own game', S.load(1).money === 111 && S.load(2).money === 222 && S.load(1).type === 'hatch' && S.load(2).type === 'van');
check('time played is counted', S.load(2).played >= 2, S.load(2).played + ' s');
check('and when it was saved', Date.now() - S.load(2).at < 60000);
S.useSlot(1); P = game.play('van', 0x8e1717); check('continuing a slot brings back its car and money', P.money === 111 && P.car.type === 'hatch'); game.quit();
S.forget(2); check('deleting a slot leaves the others', !S.load(2) && S.load(1).money === 111);
S.useSlot(9); check('a slot that does not exist is ignored', S.activeSlot() === 1);

// backup files
S.useSlot(3); P = game.play('suv', 0x8e1717); P.money = 333; P.save(); game.quit();
const file = S.backup(); S.forget(1); S.forget(3); check('the backup holds every slot', JSON.parse(file).slots[1] && JSON.parse(file).slots[3] && !JSON.parse(file).slots[2]);
check('loading the backup brings them back', S.restoreBackup(file) === 2 && S.load(1).money === 111 && S.load(3).money === 333);
check('a file that is not a backup is refused', S.restoreBackup('{"hello":1}') === 0 && S.restoreBackup('not json') === 0);
const half = JSON.parse(file); half.slots[3] = { money: 'lots' }; S.forget(3); check('a broken slot in a backup is skipped', S.restoreBackup(JSON.stringify(half)) === 1 && !S.load(3));

// a save that got damaged
S.useSlot(1); P = game.play('hatch', 0x8e1717); P.money = 444; run(1); P.save(); S.keepSpare(); game.quit(); localStorage.setItem('crossroads-save-1', '{"money":44');
check('a damaged save is brought back from the spare copy', S.load(1) && S.load(1).money === 444); check('the backup file uses it too', JSON.parse(S.backup()).slots[1].money === 444);
P = game.play('hatch', 0x8e1717); check('and you play on with it', P.money === 444); game.quit(); S.forget(1); check('deleting a slot deletes the spare too', !S.load(1));

// settings
setPref('look', 9); check('look speed is kept within limits', prefs.look === 2.5); setPref('look', 1.4); check('look speed is remembered', JSON.parse(localStorage.getItem('crossroads-settings')).look === 1.4);
setPref('quality', 'low'); check('low graphics: fewer cars and people', state.quality === 'low' && state.trafficMul === DENSITY.low && state.crowdMul === DENSITY.low);
setPref('quality', 'ultra'); check('an unknown setting is ignored', prefs.quality === 'low');
setPref('quality', 'high'); check('high graphics: everyone', state.quality === 'high' && state.trafficMul === 1);
setPref('invert', true); setPref('volume', 0); check('volume and invert are remembered', prefs.invert === true && prefs.volume === 1);
done();
