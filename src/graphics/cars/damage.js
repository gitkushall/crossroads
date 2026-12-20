// Bent metal, scraped paint, broken lamps, smoke, sparks and glass. Reads car.dents, car.hurt, car.dentId and state.impacts.
import * as T from 'three';
import { TessellateModifier } from 'three/examples/jsm/modifiers/TessellateModifier.js';
import { cars, state } from '../../shared/state.js';
import { tex } from '../core/build.js';
import { holePlanes } from '../view/cabin.js';
import { paintMat, smooth } from './carModels.js';
import { scene } from '../core/renderer.js';

const finer = new TessellateModifier(.16, 9), fine = new WeakMap(), scuffed = new WeakMap();
function detailed(geo, painted) { // enough points to bend; kept, because many cars share one shape
  let g = fine.get(geo); if (g) return g; g = finer.modify(geo.index ? geo.toNonIndexed() : geo.clone());
  if (painted || !g.attributes.color) g.setAttribute('color', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); fine.set(geo, g); return g;
}
const paintOf = m => { let s = scuffed.get(m); if (!s) { s = m.clone(); s.vertexColors = true; s.roughness = Math.max(.5, m.roughness); s.clearcoat = (m.clearcoat || 0) * .5; scuffed.set(m, s); } return s; };
const open = new WeakMap(); // the same paint with a hole for the cabin, for the car we are sitting in
const cut = m => { let s = open.get(m); if (!s) { s = m.clone(); s.clippingPlanes = holePlanes; s.clipIntersection = true; s.clipShadows = true; open.set(m, s); } return s; };
export const wornPaint = c => { const m = paintMat(c.paint); return c.dents && c.dents.length ? paintOf(m) : m; };
function wearPaint(c) { const worn = wornPaint(c); c.m.grp.children[0].material = state.hidden === c ? cut(worn) : worn; }
const noise = (x, y, z) => { const v = Math.sin(x * 12.99 + y * 78.23 + z * 37.72) * 43758.55; return v - Math.floor(v); };
const wave = (x, y, z) => Math.sin(x * 4.1 + z * 2.9) * .5 + Math.sin(y * 5.3 - x * 2.7 + 1) * .3 + Math.sin(z * 6.1 + y * 3.1) * .3;
function bend(geo, dents, scrape, painted) {
  const g = detailed(geo, painted).clone(), P = g.attributes.position, C = g.attributes.color, was = P.array.slice();
  for (let i = 0; i < P.count; i++) {
    const x0 = was[i * 3], y0 = was[i * 3 + 1], z0 = was[i * 3 + 2]; let x = x0, y = y0, z = z0, worn = 0;
    for (const d of dents) {
      const wide = .55 + d.deep * 1.5, into = (x0 - d.a) * d.na + (z0 - d.b) * d.nb, across = -(x0 - d.a) * d.nb + (z0 - d.b) * d.na, high = y0 - .55; if (into > 1.7) continue; // into: how far behind the struck surface
      const near = Math.exp(-(across * across) / (wide * wide) - Math.max(0, high) ** 2 / .5 - Math.max(0, into) / (.35 + d.deep)), k = near * d.deep * (1 + .45 * wave(x0, y0, z0)); if (k < .002) continue;
      x += d.na * k; z += d.nb * k; y += k * (.35 * wave(z0, x0, y0) + (into > .15 ? .5 * near : -.1)); worn = Math.max(worn, near * Math.min(1, d.deep * 3)); // the panel behind buckles upwards
    }
    if (worn) P.setXYZ(i, x, y, z);
    if (scrape && worn > .25) { const s = 1 - Math.min(.82, (worn - .25) * 1.1) * (noise(Math.round(x0 * 14), Math.round(y0 * 46), Math.round(z0 * 14)) > .42 ? 1 : .25); C.setXYZ(i, C.getX(i) * s, C.getY(i) * s, C.getZ(i) * s); }
  }
  if (!painted) { g.computeVertexNormals(); g.computeBoundingSphere(); return g; }
  const s = smooth(g, .55); s.computeBoundingSphere(); return s;
}
function repaint(c) {
  const m = c.m, parts = m.parts ||= m.grp.children.filter(o => o.isMesh && !o.userData.cabin).slice(0, c.type === 'bike' ? 6 : 7).map(o => ({ o, geo: o.geometry, trim: o.userData.exterior && o.userData.exterior.trim }));
  m.dentId = c.dentId; const dents = c.dents || [];
  parts.forEach((p, i) => {
    if (p.made) { p.made.dispose(); p.made = null; } const ext = p.o.userData.exterior, inside = ext && p.o.geometry === ext.bare, base = dents.length && ext && c.cockpit ? ext.bare : p.trim || p.geo;
    if (!dents.length) { if (ext) ext.trim = base; if (!inside) p.o.geometry = base; p.o.visible = true; return; }
    p.made = bend(base, dents, i < 2, i === 0); if (ext) ext.trim = p.made; if (!inside) p.o.geometry = p.made;
  });
  const front = dents.some(d => d.a > c.L * .36 && d.deep > .3); if (parts[5]) parts[5].o.visible = !front; // smashed headlights
}
export const forgetDamage = c => { if (c.m && c.m.parts) for (const p of c.m.parts) if (p.made) p.made.dispose(); };
// ---- smoke from a hurt engine
const puffTex = tex(64, 64, g => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,.75)'); r.addColorStop(.5, 'rgba(255,255,255,.3)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
const puffs = Array.from({ length: 48 }, () => { const s = new T.Sprite(new T.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; s.userData = { t: 9, life: 1 }; scene.add(s); return s; });
let next = 0;
function puff(x, y, z, dark) { const s = puffs[next = (next + 1) % puffs.length]; s.visible = true; s.position.set(x, y, z); s.material.color.setScalar(dark ? .07 : .5); s.material.rotation = Math.random() * 6; s.userData = { t: 0, life: 1.6 + Math.random() * 1.2, vx: (Math.random() - .5) * .5 + .25, vz: (Math.random() - .5) * .5, top: dark ? .5 : .28 }; }
// ---- sparks and bits of glass
const N = 260, bits = new T.BufferGeometry(), bp = new Float32Array(N * 3).fill(-99), bc = new Float32Array(N * 3), bv = Array.from({ length: N }, () => ({ t: 9, x: 0, y: 0, z: 0 }));
bits.setAttribute('position', new T.BufferAttribute(bp, 3)); bits.setAttribute('color', new T.BufferAttribute(bc, 3));
const dust = new T.Points(bits, new T.PointsMaterial({ size: .045, vertexColors: true })); dust.frustumCulled = false; scene.add(dust); let bit = 0, shown = -1;
function burst(i) {
  for (let n = 0; n < 12 + 46 * i.k; n++) {
    const j = bit = (bit + 1) % N, v = bv[j], a = Math.random() * 6.3, s = 1 + Math.random() * 5 * (.4 + i.k), spark = Math.random() < .45; v.t = 0; v.x = i.nx * s * .6 + Math.cos(a) * s * .55; v.z = i.nz * s * .6 + Math.sin(a) * s * .55; v.y = 1 + Math.random() * 3.2;
    bp[j * 3] = i.x; bp[j * 3 + 1] = .45 + Math.random() * .4; bp[j * 3 + 2] = i.z; const b = .4 + Math.random() * .5; bc.set(spark ? [2.6, 1.3, .25] : [b, b, b * 1.05], j * 3);
  }
}
let lastRace;
export function drawDamage(dt) {
  const race=state.race;
  if(lastRace!==race) {
    lastRace=race;
    shown=-1;
    for(const s of puffs) s.visible=false;
    for(const v of bv) v.t=9;
    bp.fill(-99);
  }
  // A race runs its own clock while the Free Roam simulation is stopped.
  const rate=race ? (race.paused || race.complete ? 0 : 1) : state.speed;
  const go=Math.min(dt,.05)*rate;
  for (const c of cars) {
    if (c.dentId) { if (c.m.dentId !== c.dentId) repaint(c); wearPaint(c); }
    if (go && c.hurt > .55 && Math.random() < go * (c.hurt > .9 ? 9 : 4)) { const f = c.L * .36, w = (Math.random() - .5) * .7; puff(c.cx + Math.cos(c.h) * f - Math.sin(c.h) * w, .95, c.cz + Math.sin(c.h) * f + Math.cos(c.h) * w, c.hurt > .9); }
  }
  for (const s of puffs) if (s.visible) { const u = s.userData; u.t += go; const k = u.t / u.life; if (k >= 1) { s.visible = false; continue; } s.position.x += u.vx * go; s.position.y += (1.1 - .5 * k) * go; s.position.z += u.vz * go; const z = .35 + k * 1.7; s.scale.set(z, z, 1); s.material.opacity = u.top * Math.min(1, k * 6) * (1 - k); }
  for (const i of state.impacts) if (i.t > shown) burst(i); if (state.impacts.length) shown = Math.max(shown, state.impacts[state.impacts.length - 1].t); if (shown > state.blinkT) shown = -1;
  let moving = false;
  for (let j = 0; j < N; j++) { const v = bv[j]; if (v.t > 5) continue; moving = true; v.t += go; if (v.t > 5) { bp[j * 3 + 1] = -99; continue; } if (bp[j * 3 + 1] > .03) { v.y -= 9.8 * go; bp[j * 3] += v.x * go; bp[j * 3 + 1] = Math.max(.03, bp[j * 3 + 1] + v.y * go); bp[j * 3 + 2] += v.z * go; } else if (bc[j * 3] > 1) bc.set([.12, .1, .09], j * 3); }
  dust.visible = moving; if (moving) { bits.attributes.position.needsUpdate = true; bits.attributes.color.needsUpdate = true; }
}
