import { Vector3 } from 'three';
// Haze, shadows and street lamps follow whoever we are looking through.
import { smooth01 } from '../../shared/layout.js';
import { sky3, state } from '../../shared/state.js';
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
const horizontal=new Vector3(), vertical=new Vector3(), up=new Vector3(0,1,0);
export function atmosphere() {
  streetLights();
  // Snap in the light's image plane, not in world metres. Moving the
  // shadow camera by whole pixels keeps stationary edges from crawling.
  const w=state.ride?.who, focus=sun.target.position;
  focus.set(w ? w.cx ?? w.x : 0,0,w ? w.cz ?? w.z : 0);
  horizontal.crossVectors(up,sunDir).normalize();
  vertical.crossVectors(sunDir,horizontal).normalize();
  const shadow=sun.shadow;
  const step=(shadow.camera.right-shadow.camera.left)/shadow.mapSize.x;
  for(const axis of [horizontal,vertical]) {
    const offset=axis.dot(focus);
    focus.addScaledVector(axis,Math.round(offset/step)*step-offset);
  }
  sun.position.copy(sunDir).add(focus);
  rainMesh.material.uniforms.dry.value = state.ride && state.ride.inside ? (state.ride.role === 'car' ? state.ride.who.L > 7 ? 2.4 : 1.9 : state.ride.who.umb ? 1 : .3) : 0;
}
