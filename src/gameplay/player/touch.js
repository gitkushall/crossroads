// Playing with thumbs: a stick on the left, buttons on the right, drag anywhere else to look round.
// Shown on phones and tablets, or on any screen the moment it is touched.
import { DENSITY, prefs } from './prefs.js';
import { $ } from '../../shared/layout.js';
import { state } from '../../shared/state.js';
import { release, stick, thumb, touchOnly, turnView } from './input.js';

const LOOK = .0062, REACH = 56, DEAD = .12; // look speed per pixel; how far the stick moves; how much of it does nothing
const media = q => typeof matchMedia === 'function' && matchMedia(q).matches;
export const phone = media('(pointer: coarse)') && !media('(any-pointer: fine)');

const pad = document.createElement('div'); pad.id = 'pad';
pad.innerHTML = `
  <div id="lookZone"></div>
  <div id="stickZone"><div id="stickBase"><i></i></div></div>
  <button class="tb walk big" data-k="use">Use</button>
  <button class="tb walk" data-k="run">Run</button>
  <button class="tb drive pedal" data-k="up">Gas</button>
  <button class="tb drive pedal brake" data-k="down">Brake</button>
  <button class="tb drive" data-k="space">Hand<br>brake</button>
  <button class="tb drive small" data-k="horn">Horn</button>
  <button class="tb drive small exit" data-k="use">Exit</button>
  <div id="tops"><button class="tb small" data-k="view">View</button><button class="tb small" data-k="job">Jobs</button><button class="tb small" data-k="pause" aria-label="Pause">II</button></div>
  <div id="turn"><b>Turn your phone sideways</b></div>`;
document.body.append(pad);

function useTouch() {
  if (touchOnly.now) return; touchOnly.now = true; document.body.classList.add('touch');
  if (document.pointerLockElement) document.exitPointerLock();
}
if (phone) useTouch();
addEventListener('touchstart', useTouch, { passive: true, capture: true });

// buttons: held while the thumb is on them
for (const b of pad.querySelectorAll('.tb')) {
  const k = b.dataset.k, up = e => { if (e.pointerId !== b.held) return; b.held = null; b.classList.remove('on'); thumb(k, false); };
  b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.held = e.pointerId; b.classList.add('on'); thumb(k, true); });
  for (const e of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(e, up);
  b.addEventListener('contextmenu', e => e.preventDefault());
}
$('#prompt').addEventListener('click', () => { const k = $('#prompt').textContent.startsWith('T ') ? 'tow' : 'use'; thumb(k, true); thumb(k, false); }); // the hint itself is a button

// the stick appears wherever the thumb lands
const zone = $('#stickZone'), base = $('#stickBase'), knob = base.firstElementChild; let held = null, ox = 0, oy = 0;
function moveStick(x, y) {
  let dx = (x - ox) / REACH, dy = (y - oy) / REACH; const d = Math.hypot(dx, dy); if (d > 1) { dx /= d; dy /= d; }
  knob.style.transform = `translate(${dx * REACH}px,${dy * REACH}px)`;
  const k = Math.min(1, d), live = k < DEAD ? 0 : (k - DEAD) / (1 - DEAD) / (k || 1); stick.x = dx * live; stick.y = -dy * live;
  if (pad.dataset.mode === 'drive') stick.x *= .45 + .55 * Math.abs(stick.x); // small thumb movements steer gently; all the way is still full lock
}
zone.addEventListener('pointerdown', e => {
  if (held != null) return; e.preventDefault(); zone.setPointerCapture(e.pointerId); held = e.pointerId;
  const r = zone.getBoundingClientRect(); ox = e.clientX; oy = e.clientY; base.style.left = ox - r.left + 'px'; base.style.top = oy - r.top + 'px'; base.classList.add('on'); stick.on = true; moveStick(ox, oy);
});
zone.addEventListener('pointermove', e => { if (e.pointerId === held) moveStick(e.clientX, e.clientY); });
const letGoStick = e => { if (held == null || e && e.pointerId !== held) return; held = null; stick.on = false; stick.x = stick.y = 0; base.classList.remove('on'); base.style.left = base.style.top = ''; knob.style.transform = ''; };
for (const e of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(e, letGoStick);
addEventListener('blur', () => letGoStick()); // a call or a notification: no thumb stays down

// looking round: drag on any free part of the screen
const looking = new Map(), lookZone = $('#lookZone');
lookZone.addEventListener('pointerdown', e => { e.preventDefault(); lookZone.setPointerCapture(e.pointerId); looking.set(e.pointerId, [e.clientX, e.clientY]); });
lookZone.addEventListener('pointermove', e => { const p = looking.get(e.pointerId); if (!p) return; turnView((e.clientX - p[0]) * LOOK * prefs.look, -(e.clientY - p[1]) * LOOK * prefs.look * (prefs.invert ? -1 : 1)); p[0] = e.clientX; p[1] = e.clientY; });
const stopLook = e => looking.delete(e.pointerId); for (const e of ['pointerup', 'pointercancel', 'lostpointercapture']) lookZone.addEventListener(e, stopLook);

// a phone game fills the screen and lies on its side, where the browser allows it (not Safari on iPhone: add it to the Home Screen instead)
export function fullScreen() {
  if (!touchOnly.now || document.fullscreenElement || !document.documentElement.requestFullscreen) return;
  document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')).catch(() => {});
}
$('#play').addEventListener('click', fullScreen);

// fewer cars and people on a phone, so it stays smooth and cool
export function phoneCity() { // the Low graphics setting, which phones start on (prefs.js), also means fewer cars and people
  if (!phone) return; state.trafficMul = Math.min(state.trafficMul, DENSITY[prefs.quality]); state.crowdMul = Math.min(state.crowdMul, DENSITY[prefs.quality]);
  for (const [id, v] of [['#traffic', state.trafficMul], ['#crowd', state.crowdMul]]) $(id).value = v;
}

// every picture: show the buttons that make sense right now
const upright = typeof matchMedia === 'function' ? matchMedia('(orientation:portrait)') : { matches: false }; let held0 = null; // the speed to go back to once the phone is turned sideways again
export function drawTouch() {
  const P = state.player; if (!touchOnly.now || !P) { held0 = null; return; }
  if (upright.matches && !P.paused && held0 == null && state.speed) { held0 = state.speed; state.speed = 0; release(); letGoStick(); } // nothing to see: the city waits
  else if (!upright.matches && held0 != null) { if (!P.paused) state.speed = held0; held0 = null; }
  const mode = P.mode === 'drive' && !P.busy ? 'drive' : 'walk'; if (pad.dataset.mode !== mode) { pad.dataset.mode = mode; release(); letGoStick(); }
  pad.classList.toggle('menu', !!(P.shopping || P.paused || P.busy));
}
