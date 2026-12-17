import { clamp } from '../../shared/layout.js';
import { state } from '../../shared/state.js';

// ---------- camera ----------
export const VIEWS = { sat: { tx: 0, tz: 0, dist: 125, az: 0, phi: .002 }, aerial: { tx: 0, tz: 4, dist: 100, az: .1, phi: .88 }, street: { tx: 0, tz: 6, dist: 38, az: -.06, phi: 1.3 } };
export const cam = Object.assign({}, VIEWS.sat), goal = Object.assign({}, VIEWS.sat);
export function glide(dt) { const f = 1 - Math.exp(-dt * 5); for (const k of ['tx', 'tz', 'dist', 'az', 'phi']) cam[k] += (goal[k] - cam[k]) * f; }
export function orbitView() {
  const sp = Math.sin(cam.phi), cp = Math.cos(cam.phi), sa = Math.sin(cam.az), ca = Math.cos(cam.az);
  const ty = clamp(1.1 - cam.dist / 30, 0, 1.05);   // close up, aim at chest height instead of the ground
  state.view = { from: 'point', eye: [cam.tx + sp * sa * cam.dist, ty + cp * cam.dist, cam.tz + sp * ca * cam.dist], at: [cam.tx, ty, cam.tz], up: [-cp * sa, sp, -cp * ca], fov: 0, near: 1 };
}

export function clearView() { document.querySelectorAll('#views button').forEach(b => b.classList.remove('on')); }

