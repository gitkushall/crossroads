// Every job on the job board, from start to payment, no graphics needed: node tests/work.mjs
import { state, cars, peds, check, done, start, game, run } from './headless.mjs';
const jobs = await import('../src/gameplay/player/jobs.js'), { load } = await import('../src/gameplay/player/save.js'), { WALK } = await import('../src/gameplay/player/settings.js');
start(); const P = game.play('hatch', 0x8e1717); P.money = 200; const me = P.me, J = () => jobs.job();
const goTo = (p, x, z) => Object.assign(p, { x, z, vx: 0, vz: 0, inShop: null });
check('running is a proper run', WALK.run >= 5);
const board = jobs.jobBoard(() => {}); check('the job board offers nine kinds of work, car jobs first', board.length === 9 && board.map(b => b[1].startsWith('car')).join() === [1, 1, 1, 1, 1, 0, 0, 0, 0].map(Boolean).join(), board.map(b => b[0].split('\n')[0]).join(', '));
jobs.startJob('race'); check('car work is refused on foot', !J());

// errands
let before = P.money; jobs.startJob('errand'); let j = J(); check('errand: a shopping list', j && j.list.length >= 2, j && j.list.map(l => l.item).join(', '));
check('errand: the right counters answer', j.list.every(l => jobs.atCounter(l.shop).startsWith('Buy')));
for (const l of j.list) jobs.useCounter(l.shop); check('errand: all bought', j.stage === 'bring' && P.money === before - j.spent, '$' + j.spent);
goTo(me, j.who.x + 1, j.who.z); check('errand: hand it over', jobs.jobHere(P).startsWith('Give')); jobs.useJob(P); check('errand: paid back and more', !J() && P.money > before, `$${before} to $${P.money}`);

// tourist guide: walk at a fair pace and they keep up
jobs.startJob('guide'); j = J(); check('guide: a tourist waits', j && j.stage === 'meet'); goTo(me, j.who.x + 1.5, j.who.z); check('guide: talk to them', jobs.jobHere(P) === 'Talk to the tourist'); jobs.useJob(P);
const tourist = j.who, on = Math.abs(tourist.x) < Math.abs(tourist.z); j.dest = j.to = { x: tourist.x + (on ? 0 : -Math.sign(tourist.x) * 70), z: tourist.z + (on ? -Math.sign(tourist.z) * 70 : 0), name: 'down the street' }; /* straight along the pavement */ const dest = j.dest; before = P.money; let worst = 0;
run(200, () => { const d = Math.hypot(dest.x - me.x, dest.z - me.z); if (d > .5) { const s = Math.min(d, 2.2 / 60); me.x += (dest.x - me.x) / d * s; me.z += (dest.z - me.z) / d * s; me.vx = me.vz = 0; } worst = Math.max(worst, Math.hypot(tourist.x - me.x, tourist.z - me.z)); return !!J(); });
check('guide: the tourist keeps up and you get paid', !J() && P.money > before, `furthest behind ${worst.toFixed(1)} m, $${P.money - before}`);
jobs.startJob('guide'); j = J(); goTo(me, j.who.x + 1.5, j.who.z); jobs.useJob(P); goTo(me, me.x + 200 * Math.sign(-me.x || 1), me.z); run(40); check('guide: run off and you lose them', !J());

// photo tour
before = P.money; jobs.startJob('photo'); j = J(); check('photos: three places', j && j.list.length === 3); let shots = 0;
for (let i = 0; i < 3 && J(); i++) { goTo(me, j.to.x, j.to.z); if (jobs.jobHere(P).startsWith('Take a photo')) { jobs.useJob(P); shots++; } run(.2); }
check('photos: snapped and sold', shots === 3 && !J() && P.money > before, `$${P.money - before}`);

// at the wheel
peds.splice(peds.indexOf(me), 1); P.mode = 'drive'; state.ride = { role: 'car', who: P.car, inside: true, yaw: 0, pitch: 0, idle: 0, fov: 66, h: 0 }; const c = P.car;
const park = (x, z) => Object.assign(c, { cx: x, cz: z, v: 0, vx: 0, vz: 0, twist: 0 }); const clearOf = (x, z) => run(60, () => cars.some(o => o !== c && Math.hypot(o.cx - x, o.cz - z) < 12));
jobs.startJob('errand'); check('foot work is refused in the car', !J());
before = P.money; jobs.startJob('courier'); j = J(); check('courier: three stops', j && j.stops.length === 3);
for (const s of j.stops.slice()) { clearOf(s.rx, s.rz); park(s.rx, s.rz); run(2); } check('courier: delivered and paid', !J() && P.money > before, `$${P.money - before}`);
before = P.money; jobs.startJob('race'); j = J(); check('race: five checkpoints on the roads', j && j.cps.length === 5); run(4);
for (const p of j.cps.slice()) { park(p.x, p.z); run(.3); } check('race: a fast run wins gold', !J() && P.medals && P.medals.gold === 1, `$${P.money - before}`);
jobs.startJob('race'); j = J(); run(4); for (const p of j.cps.slice()) { run(60); park(p.x, p.z); run(.3); } check('race: a slow run wins nothing', !J() && P.medals.gold === 1 && !P.medals.silver && !P.medals.bronze);
// the clock on each parcel, and double pay when all three are on time
const round = slow => { before = P.money; park(16, 70); jobs.startJob('courier'); j = J(); const fee = j.fee; for (const s of j.stops.slice()) { clearOf(s.rx, s.rz); if (slow) j.left = -1; else j.left = 30; park(s.rx, s.rz); run(2); } return (P.money - before) / fee; };
check('courier: all on time pays double, all late pays no tips', Math.abs(round(false) - 2) < .05 && Math.abs(round(true) - 1) < .05);

// a passenger in a hurry
const rushed = late => { before = P.money; jobs.startJob('rush'); j = J(); if (!j) return null; clearOf(j.at.rx, j.at.rz); park(j.at.rx, j.at.rz); run(15, () => J() && J().stage !== 'drive'); if (!J() || J().stage !== 'drive') return null; const { fee, par, at } = J(); park(16, 70); clearOf(at.rx, at.rz); J().t = late ? par + 5 : 1; park(at.rx, at.rz); run(1); return { fee, par, got: P.money - before, over: !J() }; };
const soon = rushed(false), late = rushed(true); check('rush: on time pays a big tip', soon && soon.over && soon.got >= soon.fee * 1.8, JSON.stringify(soon)); check('rush: too late pays half', late && late.over && Math.abs(late.got - late.fee / 2) <= 1, JSON.stringify(late));

// fragile cargo
const carry = () => { before = P.money; for (let n = 0; n < 5 && !J(); n++) jobs.startJob('fragile'); j = J(); clearOf(j.at.rx, j.at.rz); park(j.at.rx, j.at.rz); run(2); check('fragile: loaded', j.stage === 'carry' && j.whole === 1, j.item); park(16, 70); run(.1); j.whole = 1; }, arrive = () => { clearOf(j.end.rx, j.end.rz); const w = j.whole; park(j.end.rx, j.end.rz); run(.1); j.whole = w; run(2); };
carry(); arrive(); check('fragile: unharmed, full pay and a tip', !J() && Math.abs(P.money - before - j.fee * 1.6) <= 1, `$${P.money - before} for $${j.fee}`);
carry(); j.vx = 5; j.vz = 0; Object.assign(c, { vx: 0, vz: 0, v: 0 }); jobs.stepJob(1 / 60); const hurtBy = j.whole; check('fragile: a knock at 5 m/s breaks some of it', hurtBy < .7 && hurtBy > .4, Math.round(hurtBy * 100) + '% left'); arrive(); check('fragile: damaged goods pay less', !J() && P.money - before < j.fee * .8 && P.money > before, `$${P.money - before} for $${j.fee}`);
carry(); j.vx = 12; j.vz = 0; jobs.stepJob(1 / 60); check('fragile: a real crash ends it, no pay', !J() && P.money === before);
carry(); j.vx = 14; j.vz = 0; { let v = 14; while (v > 0) { v = Math.max(0, v - 4 / 60); Object.assign(c, { vx: v, vz: 0, v }); jobs.stepJob(1 / 60); } } check('fragile: braking gently harms nothing', j.whole === 1); jobs.endJob(); park(16, 70);
jobs.startJob('ride'); check('cancel from the board', J() && jobs.jobBoard(() => {})[0][0].startsWith('Cancel')); jobs.jobBoard(() => {})[0][2](); check('cancelled', !J());
run(100); check('helpers leave the game afterwards', !peds.some(p => p.script), peds.filter(p => p.script).length + ' still here');
const s = load(); check('work done and medals are saved', s.done.errand === 1 && s.done.guide === 1 && s.done.photo === 1 && s.done.courier === 3 && s.done.rush === 2 && s.done.fragile === 2 && s.medals.gold === 1, JSON.stringify(s.done)); done();
