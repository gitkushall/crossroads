import { chart } from '../../shared/island.js';
// The person you play: on foot, at the wheel, in a shop.
import { atCounter, atRedLight, clearJobs, jobBoard, jobHere, stepJob, target, teleported, tidy, useCounter, useJob, watchLights } from './jobs.js';
import { activeSlot, autosave, keepSpare, load, save } from './save.js';
import { prefs } from './prefs.js';
import { $, PI, clamp } from '../../shared/layout.js';
import { HOME, STATIONS } from '../../shared/solids.js';
import { VT } from '../../shared/vehicles.js';
import { cars, peds, shops, sky3, state } from '../../shared/state.js';
import { trades } from '../../shared/trades.js';
import { visuals } from '../../shared/visuals.js';
import { clearView } from '../camera/orbit.js';
import { leaveRide } from '../camera/ride.js';
import { purchase } from '../people/routes.js';
import { shopSide, touching } from './collide.js';
import { clearIncident, incident, knockedDown, resolve, soundIncident, stepIncident } from './emergency.js';
import { grab, letGo, onLook, onLost, release, tap, touchOnly } from './input.js';
import { restore } from './damage.js';
import { garageAt, garageMenu, tow, wantsGarage } from './garage.js';
import { dry, fuelMenu, pumpAt, rescue, share, wantsFuel } from './fuel.js';
import { runInto } from '../people/knocked.js';
import { boarding, cancel, finish, hurry, roomForDoor, startIn, startOut, stepBoarding } from './boarding.js';
import { drive, freeCar } from './playerCar.js';
import { startSpot } from './startSpot.js';
import { drawTouch } from './touch.js';
import { dropPerson, gone, person, stepPlayer, wrap } from './playerWalk.js';
import { BIKE_PAINT, EDGE, HIT, START_MONEY } from './settings.js';
import { GOODS } from './goods.js';
import { door, horn, hush, skid, thud, till, wake } from '../sound/effects.js';
import { stepLoose } from '../traffic/loose.js';
import { fade } from '../ui/fade.js';
import { setSpeed } from '../ui/speed.js';
import { hushNews, news, tickNews } from '../ui/notices.js';
import { learning, stepLessons } from '../ui/lessons.js';
import { drawTalk, hushTalk, shout } from '../ui/talk.js';

const view = { foot: false, car: true }; // first person?

function look(role, who, h) {
  state.ride = { role, who, player: true, inside: view[role === 'car' ? 'car' : 'foot'], yaw: 0, pitch: role === 'car' ? 0 : -.05, idle: 9, fov: 66, h, swap: false };
  if (role === 'ped') state.ride.look = h;
}
function kept() { const s = load(); return s ? { money: s.money, bag: s.bag, earned: s.earned, jobs: s.jobs, stars: s.stars, done: s.done, medals: s.medals, played: s.played, lesson: s.lesson } : {}; }
export function play(type, paint, from = 'street') { // from 'home': on foot beside the car park, as the checks do
  leaveRide(); clearView(); $('#start').hidden = true; $('#ride').hidden = true; document.body.classList.add('riding', 'playing'); $('#game').hidden = false;
  setSpeed(1); state.acc = 0; const before = load(); if (before) { if (!before.cars[type]) type = before.type; paint = before.cars[type].paint; } // you drive what you own; garages sell the rest
  const was = before && before.cars[type], wheel = from === 'street' && (!was || !(was.hurt >= 1) && was.fuel !== 0), at = wheel ? startSpot(VT[type].L) : { x: HOME.x, z: HOME.z, h: PI }; // a car that won't go waits at home, not in the traffic
  const car = freeCar(type, paint, at.x, at.z, at.h), me = person({ player: true }, 9.2, HOME.z + 3, 0);
  if (before) restore(car, before.cars[type]);
  const P = state.player = { me, car, mode: 'walk', money: START_MONEY, lesson: 0, bag: [], cars: before ? before.cars : { bike: { paint: BIKE_PAINT, hurt: 0 } }, ...kept(), save: () => save(P), paused: false, shopping: null, steps: 0 };
  me.move = dt => stepPlayer(me, dt, (c, speed, nx, nz) => { if (incident()) return; closeShop(); state.ride.inside = false; release(); knockedDown(me, c, speed, nx, nz); });
  if (wheel) { seated(); look('car', car, car.h); } else look('ped', me, -.35); wake(); if (prefs.sound !== ($('#sound').getAttribute('aria-pressed') === 'true')) $('#sound').click(); grab();
  P.save(); keepSpare(); return P;
}
export function quit() {
  const P = state.player; if (!P) return; P.save(); cancel(); state.rider = null; resume(true); clearJobs(); clearIncident(); closeShop(); state.player = null; letGo(); hushTalk(); hushNews(); hush();
  const pos = P.mode === 'drive' ? P.car : P.me; if (P.mode !== 'drive') dropPerson(P.me); else visuals.removePerson(P.me);
  state.ride.who = { x: pos.cx != null ? pos.cx : pos.x, z: pos.cz != null ? pos.cz : pos.z }; leaveRide(); gone(P.car); setSpeed(1);
  document.body.classList.remove('riding', 'playing'); $('#game').hidden = true;
}
// ---- getting in and out
const biking = P => P.car.type === 'bike', it = P => biking(P) ? 'bike' : 'car', off = P => biking(P) ? 'Get off the bike' : 'Get out of the car', into = P => biking(P) ? 'Get on the bike' : 'Get in the car';
function reach(car, p) { const dx = p.x - car.cx, dz = p.z - car.cz, a = Math.abs(dx * Math.cos(car.h) + dz * Math.sin(car.h)), b = Math.abs(-dx * Math.sin(car.h) + dz * Math.cos(car.h)); return Math.hypot(Math.max(0, a - car.L / 2), Math.max(0, b - car.W / 2)); }
function seated() { const P = state.player, i = peds.indexOf(P.me); if (i >= 0) peds.splice(i, 1); state.rider = P.me; P.me.seat = { car: P.car, u: 1, reach: 0, grab: 'in' }; P.mode = 'drive'; }
function standing() { const P = state.player, c = P.car; state.rider = null; peds.push(P.me); P.mode = 'walk'; c.v = c.vx = c.vz = 0; c.sign = 0; }
function getIn() {
  const P = state.player; if (P.busy) return; release();
  if (startIn(P, { half: () => look('car', P.car, P.car.h), done: () => { P.busy = false; seated(); } })) { P.busy = true; return; }
  P.busy = true; door(P.car.cx, P.car.cz); // no room for the door: a quick cut instead
  fade(() => { P.busy = false; if (state.player !== P || P.me.down) return; seated(); look('car', P.car, P.car.h); });
}
export function wayOut(c) { // the driver's side first, then wherever there is room
  const ch = Math.cos(c.h), sh = Math.sin(c.h), w = c.W / 2 + .42, l = c.L / 2 + .42;
  for (const [a, b] of [[.2, -w], [.2, w], [-1.2, -w], [-1.2, w], [-l, 0], [l, 0]]) {
    const x = c.cx + ch * a - sh * b, z = c.cz + sh * a + ch * b; let ok = true; touching(x, z, .3, () => { ok = false; }, c); if (ok && !peds.some(p => Math.hypot(p.x - x, p.z - z) < .5)) return [x, z];
  }
  return null;
}
function getOut() {
  const P = state.player; if (P.busy) return; if (Math.abs(P.car.v) > .6) { news(`Stop the ${it(P)} first.`, 2); return; } if (!roomForDoor(P.car) && !wayOut(P.car)) { news(biking(P) ? 'There\'s no room to get off here.' : 'There\'s no room to open a door here.', 2.5); return; }
  release(); if (roomForDoor(P.car)) { P.busy = true; standing(); startOut(P, { half: () => look('ped', P.me, P.car.h), done: () => { P.busy = false; } }); return; }
  P.busy = true; door(P.car.cx, P.car.cz);
  fade(() => {
    P.busy = false; if (state.player !== P) return; const at = wayOut(P.car); if (!at) return; const me = P.me; me.seat = null; [me.x, me.z] = at; me.vx = me.vz = 0; me.h = me.face = P.car.h; standing(); look('ped', me, P.car.h);
  });
}
function thrown(vx, vz) { // a hard crash on the bike: you come off, slide, and pick yourself up
  const P = state.player, { me, car } = P, at = wayOut(car); if (!at) return; const k = .6 * Math.min(1, 14 / Math.hypot(vx, vz)), keep = [car.vx, car.vz];
  closeShop(); release(); me.seat = null; standing(); [car.vx, car.vz] = keep; [me.x, me.z] = at; car.fell = (at[1] - car.cz) * Math.cos(car.h) < (at[0] - car.cx) * Math.sin(car.h) ? 1 : -1; /* it falls away from you */ me.h = me.face = car.h; me.vx = vx * k; me.vz = vz * k; me.down = true; me.tumble = 2.6;
  look('ped', me, car.h); state.ride.inside = false; thud(.8, me.x, me.z);
}
function standUp() { const { me } = state.player; me.tumble = 0; me.down = false; if (state.ride.role === 'ped') state.ride.inside = view.foot; }
export function carHome() { finish(); const { car } = state.player; teleported(car); Object.assign(car, { cx: HOME.x, cz: HOME.z, h: PI, v: 0, vx: 0, vz: 0, wheel: 0, twist: 0, fell: false }); if (state.ride.role === 'car') state.ride.h = PI; }
export function meHome() { finish(); const P = state.player; if (P.mode === 'drive' || P.me.down) return; const at = wayOut(P.car); if (!at) return; teleported(Math.hypot(at[0] - P.me.x, at[1] - P.me.z)); P.me.inShop = null; P.me.doorDistance = 0; [P.me.x, P.me.z] = at; }
// ---- shops
const counter = p => p.inShop && shopSide(p.inShop, p.x, p.z)[0] < -1.05 ? p.inShop : null;
function openShop(s) {
  if (atCounter(s)) { useCounter(s); return; }
  const P = state.player; P.shopping = s; release(); letGo(); $('#shopName').textContent = trades[s.trade][0]; if (!s.customer) { s.customer = P.me; } P.me.face = Math.atan2(-s.nz, -s.nx);
  $('#goods').replaceChildren(...GOODS[s.trade].map(([n, c], i) => { const b = document.createElement('button'); b.innerHTML = `<kbd>${i + 1}</kbd><span></span><em class="price">$${c}</em>`; b.children[1].textContent = n; b.addEventListener('click', () => buy(i)); return b; })); closeHint(); $('#shop').hidden = false;
}
function closeShop() { const P = state.player; if (!P || !P.shopping) return; if (P.shopping.customer === P.me) P.shopping.customer = null; P.shopping = null; $('#shop').hidden = true; }
const garageHere = P => { const g = P.mode === 'drive' ? (Math.abs(P.car.v) < .6 ? garageAt(P.car.cx, P.car.cz) : null) : garageAt(P.me.x, P.me.z, 5.5); return g && garageAt(P.car.cx, P.car.cz) === g ? g : null; };
function openGarage(G) {
  const P = state.player; P.shopping = { garage: G }; release(); letGo(); $('#shopName').textContent = G.name;
  const look = c => { if (state.ride.role === 'car') state.ride.who = c; }, again = () => { if (state.player === P && P.shopping) openGarage(G); };
  P.menu = garageMenu(P, look, again); if (P.mode === 'drive') P.menu.push([off(P), 0, () => { closeShop(); grab(); getOut(); }]); else if (reach(P.car, P.me) < 4) P.menu.push([into(P), 0, () => { closeShop(); grab(); getIn(); }]);
  showMenu(P.menu);
}
const stationHere = P => { const s = P.mode === 'drive' ? (Math.abs(P.car.v) < .6 ? pumpAt(P.car.cx, P.car.cz) : null) : pumpAt(P.me.x, P.me.z, 3.6); return s && pumpAt(P.car.cx, P.car.cz) === s ? s : null; };
function openStation(S) {
  const P = state.player; P.shopping = { garage: S }; release(); letGo(); $('#shopName').textContent = S.name;
  P.menu = fuelMenu(P, () => { closeShop(); grab(); }); if (P.mode === 'drive') P.menu.push([off(P), 0, () => { closeShop(); grab(); getOut(); }]); else if (reach(P.car, P.me) < 4) P.menu.push([into(P), 0, () => { closeShop(); grab(); getIn(); }]);
  showMenu(P.menu);
}
$('#shopClose').addEventListener('click', () => { closeShop(); grab(); }); // only shown on touch screens
const closeHint = () => { $('#shop p').innerHTML = touchOnly.now ? '' : '<kbd>E</kbd> Close'; };
function showMenu(items) { // a numbered list in the side panel; a note can be a price or a few words
  $('#goods').replaceChildren(...items.map(([n, c], i) => { const b = document.createElement('button'); b.innerHTML = `<kbd>${i < 9 ? i + 1 : 0}</kbd><span></span><em></em>`; if (i > 8 && i < items.length - 1) b.children[0].style.visibility = 'hidden'; const [name, about] = n.split('\n'); b.children[1].textContent = name; if (about) { const s = document.createElement('small'); s.textContent = about; b.children[1].append(s); } b.children[2].textContent = typeof c === 'number' ? (c ? '$' + c : '') : c || ''; if (typeof c === 'number') b.children[2].className = 'price'; b.addEventListener('click', () => buy(i)); return b; }));
  closeHint(); $('#shop').hidden = false;
}
function openBoard() { // J: what work there is
  const P = state.player; P.shopping = { garage: true, board: true }; release(); letGo(); $('#shopName').textContent = 'Jobs'; P.menu = jobBoard(() => { closeShop(); grab(); }); showMenu(P.menu);
}
export function buy(i) {
  const P = state.player, s = P && P.shopping; if (!s || P.paused) return; if (s.garage) { if (P.menu[i]) P.menu[i][2](); return; } if (!GOODS[s.trade][i]) return; const [name, cost] = GOODS[s.trade][i];
  if (cost > P.money) { news('You can\'t afford that.', 2.5); return; }
  P.money -= cost; P.bag.push(name); P.save(); till(); if (!P.me.carry) { const r = s.reserved, c = s.customer; purchase(P.me, s); s.reserved = r; s.customer = c; } news('You bought: ' + name + '.', 3);
}
// ---- pause
let pausedAt = 0;
export function pause() { const P = state.player; if (!P || P.paused) return; letGo(); P.paused = true; P.was = state.speed || 1; state.speed = 0; pausedAt = performance.now(); release(); $('#pause').hidden = false; $('#skipLessons').hidden = !learning(P); document.dispatchEvent(new Event('pausehome')); $('#sofar').textContent = `Save ${activeSlot()} · $${P.money}` + (P.jobs ? ` · ${P.jobs} job${P.jobs > 1 ? 's' : ''} done` : '') + (P.stars && P.stars.length ? ` · ${(P.stars.reduce((a, b) => a + b, 0) / P.stars.length).toFixed(1)} stars` : ''); $('#carHome').hidden = false; $('#meHome').hidden = P.mode === 'drive'; document.body.classList.add('paused'); document.dispatchEvent(new Event('visibilitychange')); }
export function resume(quiet) { const P = state.player; if (!P || !P.paused) return; P.paused = false; state.speed = P.was; $('#pause').hidden = true; document.body.classList.remove('paused'); document.dispatchEvent(new Event('visibilitychange')); if (!quiet) grab(); }
onLost(() => { if (!state.player.shopping && !visuals.mapOpen()) pause(); });
addEventListener('pagehide', () => { if (state.player) state.player.save(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && state.player) state.player.save(); }); // phones close pages in the background without another word
$('#resume').addEventListener('click', () => resume()); $('#quit').addEventListener('click', () => { quit(); $('#again').click(); }); $('#carHome').addEventListener('click', () => { carHome(); resume(); }); $('#meHome').addEventListener('click', () => { meHome(); resume(); });
tap('pause', () => { const P = state.player; if (P.shopping) { closeShop(); grab(); } else if (P.paused) { if (performance.now() - pausedAt > 250) resume(); } else { letGo(); pause(); } });
// ---- one-off keys
const playing = () => state.player && !state.player.paused && !visuals.mapOpen();
const atCar = P => P.mode === 'walk' && !P.me.down && !P.me.inShop && reach(P.car, P.me) < 1.3;
tap('use', () => { const P = state.player; if (!playing()) return; if (boarding()) hurry(); else if (P.busy) return; else if (P.shopping) { closeShop(); grab(); } else if (P.me.tumble > 0) standUp(); else if (P.me.down) resolve(); else if (jobHere(P)) useJob(P); else if (atCar(P)) getIn(); else if (stationHere(P)) openStation(stationHere(P)); else if (garageHere(P)) openGarage(garageHere(P)); else if (P.mode === 'drive') getOut(); else if (counter(P.me)) openShop(counter(P.me)); });
tap('view', () => { if (!playing() || state.player.me.down || state.player.busy) return; const R = state.ride; R.inside = !R.inside; view[R.role === 'car' ? 'car' : 'foot'] = R.inside; R.yaw = 0; R.pitch = R.role === 'car' ? 0 : -.05; });
tap('horn', () => { const P = state.player; if (playing() && P.mode === 'drive') horn(P.car.cx, P.car.cz, .5); });
for (const [k, s] of [['signL', -1], ['signR', 1]]) tap(k, () => { const c = state.player.car; if (playing() && state.player.mode === 'drive') { c.sign = c.sign === s ? 0 : s; c.signed = false; } });
tap('job', () => { const P = state.player; if (playing() && P.shopping && P.shopping.board) { closeShop(); grab(); } else if (playing() && !P.shopping && !P.me.down && !P.busy) openBoard(); });
tap('tow', () => { const P = state.player; if (playing() && !P.shopping && !P.me.down && !P.busy) { if (!(P.mode === 'drive' && rescue(P))) tow(P); } }); // an empty tank first, then a broken car
['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'].forEach((k, i) => tap(k, () => buy(i)));
tap('zero', () => { const P = state.player; if (P.shopping && P.shopping.garage && P.menu.length > 9) buy(P.menu.length - 1); }); // a long list: 0 is the last line, getting out or in
onLook((dx, dy) => { const R = state.ride; if (!R) return; R.idle = 0; if (R.look != null) R.look = wrap(R.look + dx); else R.yaw = clamp(R.yaw + dx, R.inside ? -2.6 : -PI, R.inside ? 2.6 : PI); R.pitch = clamp(R.pitch + dy, R.inside ? -1.1 : -.9, R.inside ? .9 : .2); });

// ---- every simulation step
export function stepGame(dt) {
  stepLoose(dt); while (state.impacts.length > 30 || state.impacts.length && state.blinkT - state.impacts[0].t > 4) state.impacts.shift();
  const P = state.player; if (!P) return; stepBoarding(dt); const vx = P.car.vx, vz = P.car.vz; drive(P.car, dt, P.mode === 'drive' && !P.busy && !P.shopping && !visuals.mapOpen()); if (P.mode === 'drive' && !P.busy && biking(P) && Math.hypot(P.car.vx - vx, P.car.vz - vz) > HIT.thrown) thrown(vx, vz); if (P.me.tumble > 0 && (P.me.tumble -= dt) <= 0) standUp();
  runInto(P.car, (p, speed, nx, nz) => { if (speed > 5.5 && !incident()) knockedDown(p, P.car, speed, nx, nz); P.car.bumps = (P.car.bumps || 0) + 1; }); stepIncident(dt); stepJob(dt); tidy(dt); if (P.mode === 'drive' && watchLights(P.car)) news('That light was red!', 3);
  const me = P.me, c = P.car, stopped = Math.abs(c.v) < .3; P.still = stopped ? (P.still || 0) + dt : 0;
  const atLight = atRedLight(c); c.stands = stopped && !incident() && (P.mode === 'walk' ? P.still > 1.5 : P.still > 6 && !atLight); // in the way: traffic goes round it
  for (const o of cars) if (!o.free) {
    if (o.soft && !o.frozen && P.mode === 'walk' && !me.down) { o.fed = o.v < .3 ? (o.fed || 0) + dt : 0; if (o.a < -4.5 && o.v > 2 || o.fed > 1.4) { o.fed = -4; shout(o, 'walk'); } }
    else if (o.lead === c && o.v < .2 && P.still > 5 && !atLight && o.gap < 12) { o.fed = (o.fed || 0) + dt; if (o.fed > 3) { o.fed = -5; shout(o, 'block'); } }
  }
}
// ---- every picture
let mapT = 0, told = '';
export function drawGame(dt) {
  const P = state.player; if (!P) { return; } const me = P.me; P.car.cockpit = true; if (state.rider) { me.seat.car = P.car; me.x = P.car.cx; me.z = P.car.cz; }
  me.fallen = clamp((me.fallen || 0) + (me.down ? dt * 3.2 : -dt * 4), 0, 1);
  if (me.inShop && state.ride.role === 'ped') { if (!state.ride.inside) { P.shopCam = true; state.ride.inside = true; } } else if (P.shopCam) { P.shopCam = false; state.ride.inside = view.foot; }
  const charted = visuals.mapOpen(); if (charted !== !!P.charted) { P.charted = charted; release(); } autosave(P, dt); // keys held down before or during the map do nothing after it
  drawTouch(); soundIncident(); skid(P.car, state.speed ? P.car.skid || 0 : 0); drawTalk(dt * (state.speed ? 1 : 0)); pin(P); tickNews(dt); stepLessons(P, dt);
  if ((mapT += dt) < .09) return; mapT = 0;
  let text = ''; const s = counter(me), hurt = P.car.hurt || 0;
  if (hurt > .3 && !(P.toldHurt > .3)) news(`Your ${it(P)} is damaged. A garage can fix it: follow the marker.`, 6); else if (hurt >= 1 && P.toldHurt < 1) news(touchOnly.now ? `The ${it(P)} is wrecked. Tap the hint to have it towed to a garage.` : `The ${it(P)} is wrecked. Press T to have it towed to a garage.`, 8); P.toldHurt = hurt;
  const fuel = share(P.car); if (P.mode === 'drive') { if (fuel <= 0 && !(P.toldFuel <= 0)) news(touchOnly.now ? 'Out of fuel! Tap the hint for roadside help.' : 'Out of fuel! Press T for roadside help.', 8); else if (fuel < .2 && !(P.toldFuel < .2)) news('Fuel is low. Fill up at a gas station: follow the marker.', 6); P.toldFuel = fuel; } else if (fuel > P.toldFuel) P.toldFuel = fuel;
  if (P.busy) text = ''; else if (me.down) text = me.tumble > 0 ? 'E  Get up' : 'E  Skip ahead'; else if (!P.shopping && jobHere(P)) text = 'E  ' + jobHere(P); else if (!P.shopping && atCar(P)) text = biking(P) ? 'E  Get on' : 'E  Get in'; else if (!P.shopping && stationHere(P)) text = 'E  Fill up ($3 a gallon)'; else if (!P.shopping && garageHere(P)) text = 'E  Talk to the mechanic'; else if (P.mode === 'drive' && dry(P.car)) text = 'T  Call roadside help'; else if (P.mode === 'drive' && hurt >= 1) text = 'T  Call a tow truck'; else if (P.mode === 'walk' && !P.shopping) { if (s) text = 'E  ' + (atCounter(s) || 'See what ' + trades[s.trade][0] + ' sells'); }
  const n = $('#prompt'); if (told !== text) { told = text; n.hidden = !text; const key = document.createElement('kbd'); key.textContent = text[0] || ''; n.replaceChildren(key, ' ' + text.slice(3)); }
  $('#kmh').innerHTML = P.mode === 'drive' ? `<b>${Math.round(Math.abs(P.car.v) * 3.6)}</b> km/h` : ''; $('#cash').textContent = '$' + P.money; gauge(P);
  const who = P.mode === 'drive' ? P.car : me, x = who.cx != null ? who.cx : who.x, z = who.cz != null ? who.cz : who.z; if (Math.max(Math.abs(x), Math.abs(z)) > EDGE - 7) news('This is the edge of the city for now.', 2.5);
  map(P, x, z, P.mode === 'drive' ? P.car.h : state.ride.look);
}
const pins = [['#pin', () => target(), ''], ['#pinGarage', wantsGarage, 'Repair: '], ['#pinFuel', wantsFuel, 'Fuel: ']]; // where the job is; and, separately, where the car can be mended
function gauge(P) { // fuel and, once it is damaged, the state of the car: only at the wheel
  for (const [id, part, on, low] of [['#fuel', share(P.car), true, .2], ['#health', 1 - (P.car.hurt || 0), P.car.hurt > .02, .4]]) {
    const el = $(id); el.hidden = P.mode !== 'drive' || !on; if (el.hidden) continue; $(id + ' i').style.width = Math.round(part * 100) + '%'; el.classList.toggle('low', part < low);
  }
}
function pin(P) { // markers floating over the places you may want to go
  let above = null;
  for (const [id, where, word] of pins) {
    const el = $(id), to = where(P); if (!to || P.shopping || P.me.down || visuals.mapOpen()) { el.hidden = true; continue; }
    const from = P.mode === 'drive' ? { x: P.car.cx, z: P.car.cz } : P.me, away = Math.hypot(to.x - from.x, to.z - from.z), at = visuals.toScreen(to.x, 3.4, to.z); if (!at) continue; el.hidden = false;
    let sx = at.x, sy = at.y; if (!at.ahead) { sx = innerWidth - sx; sy = innerHeight; } // behind you: show it at the edge
    const text = word + to.name + ' · ' + Math.round(away) + ' m'; if (el.textContent !== text) el.textContent = text;
    const half = (el.offsetWidth || 140) / 2 + 8, low = Math.max(100, innerHeight - Math.min(250, innerHeight * .4)); sx = clamp(sx, half, Math.max(half, innerWidth - half)); sy = clamp(sy, Math.min(150, innerHeight * .32), low);
    if (above && Math.abs(above[0] - sx) < above[2] + half && Math.abs(above[1] - sy) < 46) sy = above[1] - 46 > 60 ? above[1] - 46 : above[1] + 46; above = [sx, sy, half]; // never on top of each other
    el.style.transform = `translate(-50%,-100%) translate(${sx}px,${sy}px)`;
  }
}
const M = $('#map'), g = M.getContext('2d');
function map(P, x, z, h) {
  const k = 2.6, dark = sky3.night > .3; g.save(); g.clearRect(0, 0, 360, 360); g.beginPath(); g.arc(180, 180, 176, 0, 7); g.clip(); g.fillStyle = dark ? '#151b21' : '#cfd5c9'; g.fillRect(0, 0, 360, 360);
  g.translate(180, 180); g.rotate(-PI / 2 - h); g.scale(k, k); g.translate(-x, -z);
  chart(g,dark);
  const dot = (a, b, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(a, b, r, 0, 7); g.fill(); };
  for (const s of shops) dot(s.x, s.z, 1.5, '#' + trades[s.trade][2].slice(1)); for (const s of STATIONS) { dot(s.x, s.z, 3.2, '#fff'); dot(s.x, s.z, 2.3, '#e3a008'); } for (const c of cars) if (c !== P.car) dot(c.cx, c.cz, c.siren ? 3 : 1.5, c.siren ? (state.blinkT % .6 < .3 ? '#2a6bff' : '#ff3020') : dark ? '#8b98a5' : '#7c868f');
  const mark = (to, c) => { if (!to) return; const a = to.x - x, b = to.z - z, m = Math.min(1, 62 / Math.hypot(a, b)); dot(x + a * m, z + b * m, 4.6, '#fff'); dot(x + a * m, z + b * m, 3.3, c); };
  visuals.updateMap(x, z, h, target(), g); mark(wantsGarage(P), '#e0641a'); mark(wantsFuel(P), '#e3a008'); mark(target(), '#17a34a');
  if (P.mode !== 'drive') dot(P.car.cx, P.car.cz, 3.4, '#ffb21e'); g.restore();
  g.fillStyle = '#2f8cff'; g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(180, 160); g.lineTo(194, 198); g.lineTo(180, 190); g.lineTo(166, 198); g.closePath(); g.fill(); g.stroke();
}
