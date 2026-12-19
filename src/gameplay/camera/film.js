// A short staged camera shot laid over the normal view: weight 0 is the normal view, 1 is the shot.
import { BIKE, cabinOf, toWorld } from '../../shared/cabinSpots.js';

let shot = null, weight = 0;
export const stage = (s, k) => { shot = s; weight = s ? k : 0; };
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
function asPoint(v) { // the driver's eyes as a plain position and target
  if (v.from !== 'driver') return v; const c = v.car, bike = c.type === 'bike', I = bike ? { ex: BIKE.eye[0], ey: BIKE.eye[1], ez: 0 } : cabinOf(c.type); if (!I) return null;
  const [x, z] = toWorld(c, I.ex, I.ez), y = I.ey + (c.y || 0), a = c.h + v.yaw, p = v.pitch - (bike ? .155 : 0);
  return { ...v, eye: [x, y, z], at: [x + 3 * Math.cos(p) * Math.cos(a), y + 3 * Math.sin(p), z + 3 * Math.cos(p) * Math.sin(a)] };
}
export function film(view) {
  if (!shot || weight <= 0) return view; const v = asPoint(view); if (!v) return view; const s = shot();
  return { from: 'point', eye: mix(v.eye, s.eye, weight), at: mix(v.at, s.at, weight), up: [0, 1, 0], fov: v.fov + (s.fov - v.fov) * weight, near: .05 };
}
