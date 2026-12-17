import { $ } from '../../shared/layout.js';
import { state } from '../../shared/state.js';
import { visuals } from '../../shared/visuals.js';
import { LOOK } from './settings.js';

const canvas = $('#c');

const held = new Set(), pressed = new Map();
const MAP = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', ShiftLeft: 'run', ShiftRight: 'run', Space: 'space',
  KeyE: 'use', KeyC: 'view', KeyH: 'horn', KeyQ: 'signL', KeyR: 'signR', Escape: 'pause', Digit1: 'one', Digit2: 'two', Digit3: 'three', KeyJ: 'job', KeyT: 'tow', Digit4: 'four', Digit5: 'five', Digit6: 'six', Digit7: 'seven', Digit8: 'eight' };
export const on = k => held.has(k);
export const tap = (k, fn) => pressed.set(k, fn); // what to do once when a key goes down
export const release = () => held.clear();
let look = () => {};
export const onLook = fn => { look = fn; };
addEventListener('keydown', e => {
  const k = MAP[e.code]; if (!state.player || !k || e.metaKey || e.ctrlKey || e.altKey) return;
  if (k !== 'pause') e.preventDefault();
  if (e.repeat) return; held.add(k); const f = pressed.get(k); if (f) f();
  if (k !== 'pause' && free()) grab(); // browsers refuse the mouse for a moment after Esc: ask again with the next key
});
addEventListener('keyup', e => held.delete(MAP[e.code]));
addEventListener('blur', release);
// the mouse is captured while playing; dragging works too if the browser refuses
export const grab = () => { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch { /* dragging still works */ } };
let meant = false;
export const letGo = () => { if (document.pointerLockElement) { meant = true; document.exitPointerLock(); } };
export const onLost = fn => { let had = null; document.addEventListener('pointerlockchange', () => { const p = state.player; if (document.pointerLockElement) { had = p; return; } const ours = meant; meant = false; if (p && had === p && !ours) fn(); had = null; }); }; // Esc, or another window
const free = () => { const p = state.player; return p && !p.paused && !p.shopping && !visuals.mapOpen() && !document.pointerLockElement; };
canvas.addEventListener('click', () => { if (free()) grab(); });
addEventListener('mousemove', e => {
  const p = state.player; if (!p || p.paused || visuals.mapOpen() || !(document.pointerLockElement === canvas || e.buttons & 1)) return;
  if (Math.abs(e.movementX) > 300) return; // browsers sometimes report one wild jump after capturing
  look(e.movementX * LOOK.mouse, -e.movementY * LOOK.mouse);
});
export const test = { hold: keys => { held.clear(); keys.forEach(k => held.add(k)); }, press: k => { const f = pressed.get(k); if (f) f(); }, turn: (x, y) => look(x, y) }; // for the automatic checks
