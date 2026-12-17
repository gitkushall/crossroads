import { clamp } from '../core/layout.js';
import { camera, renderer } from '../core/renderer.js';
import { state } from '../state.js';

// ---------- camera ----------
export const VIEWS = { sat: { tx: 0, tz: 0, dist: 125, az: 0, phi: .002 }, aerial: { tx: 0, tz: 4, dist: 100, az: .1, phi: .88 }, street: { tx: 0, tz: 6, dist: 38, az: -.06, phi: 1.3 } };
export const cam = Object.assign({}, VIEWS.sat), goal = Object.assign({}, VIEWS.sat);
export function applyCam() {
  const sp = Math.sin(cam.phi), cp = Math.cos(cam.phi), sa = Math.sin(cam.az), ca = Math.cos(cam.az);
  const ty = clamp(1.1 - cam.dist / 30, 0, 1.05);   // close up, aim at chest height instead of the ground
  camera.position.set(cam.tx + sp * sa * cam.dist, ty + cp * cam.dist, cam.tz + sp * ca * cam.dist);
  camera.up.set(-cp * sa, sp, -cp * ca);
  camera.lookAt(cam.tx, ty, cam.tz);
}

export function clearView() { document.querySelectorAll('#views button').forEach(b => b.classList.remove('on')); }

export function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = state.ride ? state.ride.fov : w < h ? 50 : 35; camera.updateProjectionMatrix(); }
