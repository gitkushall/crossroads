// Haze, shadows and street lamps follow whoever we are looking through.
import { smooth01 } from '../../shared/layout.js';
import { sky3, state } from '../../shared/state.js';
import { scene } from '../core/renderer.js';
import { sun } from '../world/environment.js';
import { LAMPS } from '../world/furniture.js';
import { rainMesh, spots, sunDir } from '../world/weather.js';

const homeLamps = [];
function streetLights() { // riding: six real lights hop to the lamps nearest the viewer, fading with distance
  if (!homeLamps.length) spots.forEach(s => homeLamps.push(s.position.clone()));
  const n = sky3.night, on = n > .05; if (!on) return;
  if (!state.ride) { spots.forEach((s, i) => { s.visible = true; s.intensity = 1.35 * n; s.position.copy(homeLamps[i]); s.target.position.set(homeLamps[i].x, 0, homeLamps[i].z); }); return; }
  const w = state.ride.who, x = w.cx != null ? w.cx : w.x, z = w.cz != null ? w.cz : w.z, ax = x + Math.cos(w.h) * 12, az = z + Math.sin(w.h) * 12;
  const near = LAMPS.map(l => [Math.hypot(l[0] - ax, l[2] - az), l]).sort((a, b) => a[0] - b[0]);
  spots.forEach((s, i) => { s.visible = i < 6; if (i >= 6) return; const [d, l] = near[i]; s.position.set(l[0], l[1], l[2]); s.target.position.set(l[0], 0, l[2]); s.intensity = 1.35 * n * (1 - smooth01(30, 46, d)); });
}
export function atmosphere() {
  streetLights(); // haze hides the far end of the street at eye level; shadows follow the viewer
  const near = state.ride ? 110 : 260, far = state.ride ? 400 : 900; scene.fog.near = near - near * .65 * sky3.rain; scene.fog.far = far - far * .4 * sky3.rain;
  const w = state.ride && state.ride.who, x = w ? Math.round((w.cx != null ? w.cx : w.x) / 8) * 8 : 0, z = w ? Math.round((w.cz != null ? w.cz : w.z) / 8) * 8 : 0;
  sun.target.position.set(x, 0, z); sun.position.copy(sunDir); sun.position.x += x; sun.position.z += z;
  rainMesh.material.uniforms.dry.value = state.ride && state.ride.inside ? (state.ride.role === 'car' ? state.ride.who.L > 7 ? 2.4 : 1.9 : state.ride.who.umb ? 1 : .3) : 0;
}
