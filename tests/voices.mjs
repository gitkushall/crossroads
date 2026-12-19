// Voices and drivers who lean out to shout, no graphics or sound needed: node tests/voices.mjs
import { start, game, state, cars, run, check, done } from './headless.mjs';
const { LINES, VOICES, slug, moodOf, MOODS } = await import('../src/gameplay/sound/lines.js'), { voiceOf } = await import('../src/gameplay/sound/voices.js');
const { SHOUTS, shout, drawTalk } = await import('../src/gameplay/ui/talk.js'), { OUCH } = await import('../src/gameplay/traffic/loose.js'), sh = await import('../src/gameplay/people/shouters.js');
import fs from 'fs';

// every line has a recording slot, a feeling, and a file name of its own
const texts = LINES.map(l => l[0]), known = new Set(texts);
check('every line has a known feeling', LINES.every(([, m]) => MOODS[m]));
check('no two lines share a file name', new Set(texts.map(slug)).size === texts.length);
const missing = [...Object.values(SHOUTS).flat(), ...OUCH].filter(t => !known.has(t)); check('every shout and cry is in the recording list', !missing.length, missing.join(' | '));
const src = ['player/jobs.js', 'player/footJobs.js', 'player/emergency.js'].map(f => fs.readFileSync(new URL('../src/gameplay/' + f, import.meta.url), 'utf8')).join('\n');
const said = [...src.matchAll(/say\([^;]*?\)/g)].flatMap(m => [...m[0].matchAll(/'((?:[^'\\]|\\.)*)'/g)].map(q => q[1].replace(/\\'/g, "'"))).filter(t => t.length > 3 && /[A-Z]/.test(t[0]));
const unsaid = said.filter(t => !known.has(t)); check('every fixed line in the jobs and emergencies is in the list', !unsaid.length, unsaid.join(' | '));
check('angry lines are louder than calm ones', moodOf('Are you crazy?!').loud > moodOf('Stay still, we\'ve got you.').loud);

// voices fit the speaker and stay the same
const v = p => voiceOf(p), find = id => VOICES.find(x => x.id === id);
const woman = { fem: true, age: 'adult', seed: 3 }, man = { fem: false, age: 'adult', seed: 4 }, gran = { fem: true, age: 'old', seed: 5 }, kid = { fem: false, age: 'kid', seed: 6 };
check('a woman gets a woman\'s voice', find(v(woman).id).fem && find(v(woman).id).age === 'adult');
check('a man gets a man\'s voice', !find(v(man).id).fem);
check('an old woman gets an old voice', find(v(gran).id).age === 'old' && find(v(gran).id).fem);
check('a child gets a lighter, quicker voice', find(v(kid).id).fem && v(kid).rate > 1.1);
start(); run(5); const c = cars.find(o => !o.free && ['hatch', 'sedan', 'suv', 'taxi'].includes(o.type) && !o.service);
const once = v(c).id; delete c.voice; check('a driver always has the same voice', v(c).id === once && find(once).fem === sh.driverOf(c).fem);

// leaning out of the window
c.m = {}; // a model, as the graphics would give it
check('a driver leans out to shout', sh.leanOut(c, 2) && state.shouters.length === 1 && state.shouters[0].seat.car === c);
const p = state.shouters[0]; drawTalk(.2); const half = sh.leaning(p); drawTalk(.5); check('they lean out over a moment', half > 0 && half < 1 && sh.leaning(p) === 1, half.toFixed(2));
sh.leanOut(c, 1); check('a second shout keeps the same person', state.shouters.length === 1);
for (let i = 0; i < 40; i++) drawTalk(.1); check('then sit back and are gone', !state.shouters.length);
const bus = cars.find(o => o.type === 'bus'); if (bus) { bus.m = {}; check('bus drivers only use the horn', !sh.leanOut(bus)); }
sh.leanOut(c, 5); cars.splice(cars.indexOf(c), 1); drawTalk(.1); check('a driver leaves with their car', !state.shouters.length);
cars.push(c); c.calm = 0; shout.calm = 0; shout(c, 'walk'); check('an angry shout makes them lean out', state.shouters.length === 1); done();
