import { clearView } from './camera.js';
import { state } from '../state.js';
import { $, clamp } from '../core/layout.js';
import { canvas } from '../core/renderer.js';
import { goal, VIEWS, cam } from './camera.js';
import { leaveRide } from './ride.js';

const ptrs = new Map(); let pmode = 'rot', pinch0 = 0, mid0 = null;
export function setView(v) { leaveRide(); $('#start').hidden = true; Object.assign(goal, VIEWS[v]); goal.az = cam.az + Math.atan2(Math.sin(goal.az - cam.az), Math.cos(goal.az - cam.az)); document.querySelectorAll('#views button').forEach(b => b.classList.toggle('on', b.dataset.v === v)); }
function pan(dx, dy) {
  const s = goal.dist * .0016, sa = Math.sin(goal.az), ca = Math.cos(goal.az);
  goal.tx = clamp(goal.tx - dx * s * ca - dy * s * sa, -130, 130);
  goal.tz = clamp(goal.tz + dx * s * sa - dy * s * ca, -130, 130);
}
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  pmode = (e.button === 2 || e.shiftKey) ? 'pan' : 'rot';
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); mid0 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
});
canvas.addEventListener('pointermove', e => {
  const p = ptrs.get(e.pointerId); if (!p || state.player) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (state.ride) {
    if (ptrs.size === 1) { const s = .0045 * state.ride.fov / 64, lim = state.ride.inside ? 2.6 : 99; state.ride.idle = 0; state.ride.yaw = clamp(state.ride.yaw - dx * s, -lim, lim); state.ride.pitch = clamp(state.ride.pitch + dy * s, -1.1, state.ride.inside ? .9 : .2); }
    return;
  }
  if (ptrs.size === 1) {
    if (Math.abs(dx) + Math.abs(dy) > 0) clearView();
    if (pmode === 'rot') { goal.az -= dx * .006; goal.phi = clamp(goal.phi + dy * .005, .002, 1.42); }
    else pan(dx, dy);
  } else if (ptrs.size === 2) {
    const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    if (pinch0) goal.dist = clamp(goal.dist * pinch0 / d, 2.5, 320);
    if (mid0) pan(m.x - mid0.x, m.y - mid0.y);
    pinch0 = d; mid0 = m; clearView();
  }
});
const up = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) { pinch0 = 0; mid0 = null; } };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', e => { e.preventDefault(); if (state.ride) { state.ride.fov = clamp(state.ride.fov * Math.exp(e.deltaY * .0008), 25, 80); return; } goal.dist = clamp(goal.dist * Math.exp(e.deltaY * .0012), 2.5, 320); clearView(); }, { passive: false });
