// The person you play: on foot, at the wheel, in a shop.
import { state, cars, peds, shops, sky3 } from '../state.js';
import { $, clamp, PI, HALF, VIS, rot } from '../core/layout.js';
import { camera } from '../core/renderer.js';
import { trades } from '../world/city.js';
import { vehSig } from '../traffic/signals.js';
import { purchase } from '../people/routes.js';
import { seat, fade } from '../view/cabin.js';
import { leaveRide } from '../view/ride.js';
import { clearView } from '../view/camera.js';
import { HOME } from './solids.js';
import { EDGE, START_MONEY } from './settings.js';
import { tap, onLook, grab, letGo, release } from './input.js';
import { touching, shopSide } from './collide.js';
import { freeCar, drive } from './playerCar.js';
import { person, stepPlayer, dropPerson, gone, wrap } from './playerWalk.js';
import { knockedDown, stepIncident, resolve, clearIncident, drawIncident, incident } from './emergency.js';
import { shout, drawTalk, hushTalk } from './talk.js';
import { news, tickNews } from './notices.js';
import { wake, horn, door, till, hush } from '../audio/effects.js';

const GOODS = [
  [['Flat white', 4], ['Croissant', 3], ['Carrot cake', 5]], [['Phone cable', 9], ['Headphones', 28], ['Little radio', 22]], [['Socks', 6], ['Straw hat', 18], ['Scarf', 15]],
  [['Slice of margherita', 5], ['Lasagne', 12], ['Lemonade', 4]], [['Paperback', 9], ['City map print', 16], ['Notebook', 6]], [['Tulips', 8], ['Cactus', 7], ['Big fern', 19]],
];
const view = { foot: false, car: true }; // first person?

function look(role, who, h) {
  state.ride = { role, who, player: true, inside: view[role === 'car' ? 'car' : 'foot'], yaw: 0, pitch: role === 'car' ? 0 : -.05, idle: 9, fov: 66, h, swap: false };
  if (role === 'ped') state.ride.look = h;
  camera.near = .07; camera.updateProjectionMatrix(); seat();
}
export function play(type, paint) {
  leaveRide(); clearView(); $('#start').hidden = true; $('#ride').hidden = true; document.body.classList.add('riding', 'playing'); $('#game').hidden = false;
  const car = freeCar(type, paint, HOME.x, HOME.z, PI), me = person({ player: true }, 9.2, HOME.z + 3, 0);
  const P = state.player = { me, car, mode: 'walk', money: START_MONEY, bag: [], paused: false, shopping: null, steps: 0 };
  me.move = dt => stepPlayer(me, dt, (c, speed, nx, nz) => { if (incident()) return; closeShop(); state.ride.inside = false; release(); knockedDown(me, c, speed, nx, nz); });
  look('ped', me, -.35); wake(); if ($('#sound').getAttribute('aria-pressed') !== 'true') $('#sound').click(); grab();
  news('That\'s your car. Walk up to it, or go exploring.', 6); hints(); return P;
}
export function quit() {
  const P = state.player; if (!P) return; resume(true); clearIncident(); closeShop(); state.player = null; state.ride && (state.ride.who = P.me); letGo(); hushTalk(); hush();
  const pos = P.mode === 'drive' ? P.car : P.me; if (P.mode !== 'drive') dropPerson(P.me); else P.me.m.grp.geometry.dispose();
  state.ride = { ...state.ride, who: { x: pos.cx != null ? pos.cx : pos.x, z: pos.cz != null ? pos.cz : pos.z, gone: 1 } }; leaveRide(); gone(P.car);
  document.body.classList.remove('riding', 'playing'); $('#game').hidden = true;
}
// ---- getting in and out
function reach(car, p) { const dx = p.x - car.cx, dz = p.z - car.cz, a = Math.abs(dx * Math.cos(car.h) + dz * Math.sin(car.h)), b = Math.abs(-dx * Math.sin(car.h) + dz * Math.cos(car.h)); return Math.hypot(Math.max(0, a - car.L / 2), Math.max(0, b - car.W / 2)); }
function getIn() {
  const P = state.player; if (P.busy) return; P.busy = true; release(); door(P.car.cx, P.car.cz);
  fade(() => { P.busy = false; if (state.player !== P || P.me.down) return; const i = peds.indexOf(P.me); if (i >= 0) peds.splice(i, 1); P.me.m.grp.visible = false; P.mode = 'drive'; look('car', P.car, P.car.h); hints(); });
}
export function wayOut(c) { // the driver's side first, then wherever there is room
  const ch = Math.cos(c.h), sh = Math.sin(c.h), w = c.W / 2 + .42, l = c.L / 2 + .42;
  for (const [a, b] of [[.2, -w], [.2, w], [-1.2, -w], [-1.2, w], [-l, 0], [l, 0]]) {
    const x = c.cx + ch * a - sh * b, z = c.cz + sh * a + ch * b; let ok = true; touching(x, z, .3, () => { ok = false; }, c); if (ok && !peds.some(p => Math.hypot(p.x - x, p.z - z) < .5)) return [x, z];
  }
  return null;
}
function getOut() {
  const P = state.player; if (P.busy) return; if (Math.abs(P.car.v) > .6) { news('Stop the car first.', 2); return; } if (!wayOut(P.car)) { news('There\'s no room to open a door here.', 2.5); return; }
  P.busy = true; release(); door(P.car.cx, P.car.cz);
  fade(() => {
    P.busy = false; if (state.player !== P) return; const at = wayOut(P.car); if (!at) return; const me = P.me; [me.x, me.z] = at; me.vx = me.vz = 0; me.h = me.face = P.car.h; peds.push(me); me.m.grp.visible = true; P.car.v = P.car.vx = P.car.vz = 0; P.car.sign = 0;
    P.mode = 'walk'; look('ped', me, P.car.h); hints();
  });
}
export function carHome() { const { car } = state.player; Object.assign(car, { cx: HOME.x, cz: HOME.z, h: PI, v: 0, vx: 0, vz: 0, wheel: 0 }); if (state.ride.role === 'car') state.ride.h = PI; }
export function meHome() { const P = state.player; if (P.mode === 'drive' || P.me.down) return; const at = wayOut(P.car); if (!at) return; P.me.inShop = null; P.me.doorDistance = 0; [P.me.x, P.me.z] = at; }
// ---- shops
const counter = p => p.inShop && shopSide(p.inShop, p.x, p.z)[0] < -1.05 ? p.inShop : null;
function openShop(s) {
  const P = state.player; P.shopping = s; release(); letGo(); $('#shopName').textContent = trades[s.trade][0]; if (!s.customer) { s.customer = P.me; } P.me.face = Math.atan2(-s.nz, -s.nx);
  $('#goods').replaceChildren(...GOODS[s.trade].map(([n, c], i) => { const b = document.createElement('button'); b.innerHTML = `<kbd>${i + 1}</kbd><span></span><em>$${c}</em>`; b.children[1].textContent = n; b.addEventListener('click', () => buy(i)); return b; })); $('#shop').hidden = false; hints();
}
function closeShop() { const P = state.player; if (!P || !P.shopping) return; if (P.shopping.customer === P.me) P.shopping.customer = null; P.shopping = null; $('#shop').hidden = true; hints(); }
export function buy(i) {
  const P = state.player, s = P && P.shopping; if (!s) return; const [name, cost] = GOODS[s.trade][i];
  if (cost > P.money) { news('You can\'t afford that.', 2.5); return; }
  P.money -= cost; P.bag.push(name); till(); if (!P.me.carry) { const r = s.reserved, c = s.customer; purchase(P.me, s); s.reserved = r; s.customer = c; } news('You bought: ' + name + '.', 3);
}
// ---- pause
let pausedAt = 0;
export function pause() { const P = state.player; if (!P || P.paused) return; P.paused = true; P.was = state.speed || 1; state.speed = 0; pausedAt = performance.now(); release(); $('#pause').hidden = false; $('#carHome').hidden = false; $('#meHome').hidden = P.mode === 'drive'; document.body.classList.add('paused'); $('#hud').classList.remove('folded'); document.dispatchEvent(new Event('visibilitychange')); }
export function resume(quiet) { const P = state.player; if (!P || !P.paused) return; P.paused = false; state.speed = P.was; $('#pause').hidden = true; document.body.classList.remove('paused'); document.dispatchEvent(new Event('visibilitychange')); if (!quiet) grab(); }
document.addEventListener('pointerlockchange', () => { const P = state.player; if (P && !document.pointerLockElement && !P.shopping) pause(); });
$('#resume').addEventListener('click', () => resume()); $('#quit').addEventListener('click', quit); $('#carHome').addEventListener('click', () => { carHome(); resume(); }); $('#meHome').addEventListener('click', () => { meHome(); resume(); });
tap('pause', () => { const P = state.player; if (P.shopping) closeShop(); else if (P.paused) { if (performance.now() - pausedAt > 250) resume(); } else { letGo(); pause(); } });
// ---- one-off keys
const playing = () => state.player && !state.player.paused;
tap('use', () => { const P = state.player; if (!playing()) return; if (P.shopping) { closeShop(); grab(); } else if (P.me.down) resolve(); else if (P.mode === 'drive') getOut(); else if (reach(P.car, P.me) < 1.3 && !P.me.inShop) getIn(); else if (counter(P.me)) openShop(counter(P.me)); });
tap('view', () => { if (!playing() || state.player.me.down) return; const R = state.ride; R.inside = !R.inside; view[R.role === 'car' ? 'car' : 'foot'] = R.inside; R.yaw = 0; R.pitch = R.role === 'car' ? 0 : -.05; seat(); });
tap('horn', () => { const P = state.player; if (playing() && P.mode === 'drive') horn(P.car.cx, P.car.cz, .5); });
for (const [k, s] of [['signL', -1], ['signR', 1]]) tap(k, () => { const c = state.player.car; if (playing() && state.player.mode === 'drive') { c.sign = c.sign === s ? 0 : s; c.signed = false; } });
['one', 'two', 'three'].forEach((k, i) => tap(k, () => buy(i)));
onLook((dx, dy) => { const R = state.ride; if (!R) return; R.idle = 0; if (R.look != null) R.look = wrap(R.look + dx); else R.yaw = clamp(R.yaw + dx, R.inside ? -2.6 : -PI, R.inside ? 2.6 : PI); R.pitch = clamp(R.pitch + dy, R.inside ? -1.1 : -.9, R.inside ? .9 : .2); });

// ---- every simulation step
export function stepGame(dt) {
  const P = state.player; if (!P) return; drive(P.car, dt, P.mode === 'drive' && !P.busy); stepIncident(dt);
  const me = P.me, c = P.car, stopped = Math.abs(c.v) < .3; P.still = stopped ? (P.still || 0) + dt : 0;
  const [, d] = [0, 1, 2, 3].map(k => [k, rot(-k, c.cx, c.cz)[1]]).sort((a, b) => b[1] - a[1])[0], k = [0, 1, 2, 3].find(k => rot(-k, c.cx, c.cz)[1] === d);
  const atLight = d > 12 && d < 120 && Math.abs(rot(-k, c.cx, c.cz)[0]) < HALF && vehSig(k % 2) !== 'G';
  for (const o of cars) if (!o.free) {
    if (o.soft && !o.frozen && P.mode === 'walk' && !me.down) { o.fed = o.v < .3 ? (o.fed || 0) + dt : 0; if (o.a < -4.5 && o.v > 2 || o.fed > 1.4) { o.fed = -4; shout(o, 'walk'); } }
    else if (o.lead === c && o.v < .2 && P.still > 5 && !atLight && o.gap < 12) { o.fed = (o.fed || 0) + dt; if (o.fed > 3) { o.fed = -5; shout(o, 'block'); } }
  }
}
// ---- every picture
let mapT = 0, told = '';
export function drawGame(dt) {
  const P = state.player; if (!P) { return; } const me = P.me, G = me.m.grp;
  me.fallen = clamp((me.fallen || 0) + (me.down ? dt * 3.2 : -dt * 4), 0, 1); const f = me.fallen * me.fallen * (3 - 2 * me.fallen); G.rotation.order = 'YXZ'; G.rotation.z = f * 1.5; G.position.y += f * .14;
  if (me.inShop && state.ride.role === 'ped') { if (!state.ride.inside) { P.shopCam = true; state.ride.inside = true; } } else if (P.shopCam) { P.shopCam = false; state.ride.inside = view.foot; }
  drawIncident(); drawTalk(dt * (state.speed ? 1 : 0)); tickNews(dt);
  if ((mapT += dt) < .09) return; mapT = 0;
  let text = ''; const s = counter(me);
  if (me.down) text = 'E  Skip ahead'; else if (P.mode === 'walk' && !P.shopping) { if (!me.inShop && reach(P.car, me) < 1.3) text = 'E  Get in'; else if (s) text = 'E  See what ' + trades[s.trade][0] + ' sells'; }
  const n = $('#prompt'); if (told !== text) { told = text; n.textContent = text; n.hidden = !text; }
  $('#kmh').textContent = P.mode === 'drive' ? Math.round(Math.abs(P.car.v) * 3.6) + ' km/h' : ''; $('#cash').textContent = '$' + P.money;
  const who = P.mode === 'drive' ? P.car : me, x = who.cx != null ? who.cx : who.x, z = who.cz != null ? who.cz : who.z; if (Math.max(Math.abs(x), Math.abs(z)) > EDGE - 7) news('This is the edge of the city for now.', 2.5);
  map(P, x, z, P.mode === 'drive' ? P.car.h : state.ride.look);
}
function hints() { const P = state.player; $('#keys').textContent = P.mode === 'drive' ? 'W S drive · A D steer · Space handbrake · Q R signal · H horn · C view · E get out' : 'W A S D walk · Shift run · mouse look · C view · E use · Esc pause'; }
const M = $('#map'), g = M.getContext('2d');
function map(P, x, z, h) {
  const k = 2.6, dark = sky3.night > .3; g.save(); g.clearRect(0, 0, 360, 360); g.beginPath(); g.arc(180, 180, 176, 0, 7); g.clip(); g.fillStyle = dark ? '#151b21' : '#cfd5c9'; g.fillRect(0, 0, 360, 360);
  g.translate(180, 180); g.rotate(-PI / 2 - h); g.scale(k, k); g.translate(-x, -z);
  g.strokeStyle = dark ? '#46525e' : '#fff'; g.lineWidth = 14; g.beginPath(); g.moveTo(-VIS, 0); g.lineTo(VIS, 0); g.moveTo(0, -VIS); g.lineTo(0, VIS); g.stroke();
  const dot = (a, b, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(a, b, r, 0, 7); g.fill(); };
  for (const s of shops) dot(s.x, s.z, 1.5, '#' + trades[s.trade][2].slice(1)); for (const c of cars) if (c !== P.car) dot(c.cx, c.cz, c.siren ? 3 : 1.5, c.siren ? (state.blinkT % .6 < .3 ? '#2a6bff' : '#ff3020') : dark ? '#8b98a5' : '#7c868f');
  if (P.mode !== 'drive') dot(P.car.cx, P.car.cz, 3.4, '#ffb21e'); g.restore();
  g.fillStyle = '#2f8cff'; g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(180, 160); g.lineTo(194, 198); g.lineTo(180, 190); g.lineTo(166, 198); g.closePath(); g.fill(); g.stroke();
}
