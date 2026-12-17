import * as T from 'three';
import { rot, PI, SIDE, STOP, LANES, HALF, CW_OUT } from '../core/layout.js';
import { scene } from '../core/renderer.js';
import { GB, col, UCYL, UBOX } from '../core/build.js';
import { glowTex } from './textures.js';
import { addMesh, MAT } from './materials.js';

// ---------- street furniture ----------
export const sigHeads = []; // {k, lenses:[r,y,g], glow:[...]} vehicle signal heads
export const pedHeads = []; // {arm, hand, man, glow}
export const LENS = {
  off: new T.MeshStandardMaterial({ color: 0x1a1a1a, roughness: .3 }),
  r: new T.MeshStandardMaterial({ color: col(0xff1a10), emissive: col(0xff1a10), emissiveIntensity: 1.5 }),
  y: new T.MeshStandardMaterial({ color: col(0xffa400), emissive: col(0xffa400), emissiveIntensity: 1.6 }),
  g: new T.MeshStandardMaterial({ color: col(0x18f070), emissive: col(0x18f070), emissiveIntensity: 1.4 }),
  w: new T.MeshStandardMaterial({ color: 0xeef6ff, emissive: 0xeef6ff, emissiveIntensity: 2.5 }),
  h: new T.MeshStandardMaterial({ color: 0xff6a10, emissive: 0xff6a10, emissiveIntensity: 2.5 }),
};
export const GLOWC = { r: 0x8a0c06, y: 0x8a4a04, g: 0x0a7034, w: 0xe8f4ff, h: 0xff7015 };
function glowSprite(size) {
  const s = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xffffff, blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
  s.scale.set(size, size, 1); scene.add(s); return s;
}
const LENS_GEO = new T.SphereGeometry(.148, 16, 10);
function signalHead(k, lx, ly, lz, gb) {
  // housing faces +z local (towards approaching traffic)
  const [wx, wz] = rot(k, lx, lz), ry = k * PI / 2;
  gb.box(wx, ly, wz, .43, 1.11, .3, 0x16181a, ry);
  if (ly > 5) gb.box(wx, ly + .62, wz, .09, .19, .1, 0x3b3f42, ry);
  const back = rot(k, lx, lz - .17); gb.box(back[0], ly, back[1], .55, 1.2, .04, 0x101112, ry);
  const head = { k, lenses: [], glow: [] };
  [.33, 0, -.33].forEach((dy, i) => {
    const [px, pz] = rot(k, lx, lz + .16);
    const m = new T.Mesh(LENS_GEO, LENS.off); m.position.set(px, ly + dy, pz); scene.add(m); head.lenses.push(m);
    const v = rot(k, lx, lz + .2); gb.box(v[0], ly + dy + .15, v[1], .35, .03, .22, 0x111213, ry); // visor
    const s = glowSprite(1.7); const gp = rot(k, lx, lz + .35); s.position.set(gp[0], ly + dy, gp[1]); s.visible = false; head.glow.push(s);
  });
  sigHeads.push(head);
}
const POSTS = new Map(); // trunks and poles people must walk around, bucketed in 4 m cells
export function post(x, z, rad) { const k = Math.floor(x / 4) + ',' + Math.floor(z / 4); (POSTS.get(k) || POSTS.set(k, []).get(k)).push({ x, z, rad }); }
export function postsNear(x, z) {
  const out = [], i = Math.floor(x / 4), j = Math.floor(z / 4);
  for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const l = POSTS.get((i + a) + ',' + (j + b)); if (l) out.push(...l); }
  return out;
}
export const LAMPS = [], LAMP_MAT = new T.MeshStandardMaterial({ color: 0xd9d9d0, emissive: col(0xffd9a0), emissiveIntensity: 0, roughness: .5 });
export function buildFurniture() {
  const gb = new GB(), lb = new GB();
  for (let k = 0; k < 4; k++) {
    // Incoming vehicles travel toward -z in this frame. Keep the lenses facing
    // +z and put the entire mast beyond the opposite crosswalk.
    const px = SIDE - .7, pz = -(STOP + 1.2);
    let [x, z] = rot(k, px, pz);
    gb.put(UCYL, x, 3.3, z, 0, .14, 6.6, .14, 0x3b3f42); post(x, z, .16);
    gb.put(UCYL, x, .25, z, 0, .3, .5, .3, 0x55585a);
    const mid = rot(k, (px + .8) / 2, pz); gb.put(UBOX, mid[0], 6.4, mid[1], k * PI / 2, px - .8, .14, .14, 0x3b3f42);
    signalHead(k, LANES[0], 5.7, pz, gb); signalHead(k, LANES[1], 5.7, pz, gb);
    signalHead(k, px - .05, 3.1, pz + .2, gb);
    { // junction lamp on top of the signal mast
      gb.put(UCYL, x, 7.9, z, 0, .1, 2.8, .1, 0x3b3f42); const a = rot(k, px - 1.5, pz - .6), l = rot(k, px - 3, pz - .6);
      gb.box(a[0], 9.2, a[1], ...(k % 2 ? [.1, .1, 3.2] : [3.2, .1, .1]), 0x3b3f42); lb.box(l[0], 9.12, l[1], ...(k % 2 ? [.35, .14, .8] : [.8, .14, .35]), 0xffffff); LAMPS.push([l[0], 9, l[1], 1]);
    }
    // pedestrian heads at both ends of the crosswalk on this arm, facing across the road
    for (const sx of [-1, 1]) {
      const lx = sx * (HALF + .5), lz = CW_OUT + .5;
      [x, z] = rot(k, lx, lz);
      gb.put(UCYL, x, 1.5, z, 0, .07, 3, .07, 0x3b3f42); post(x, z, .05);
      const fx = rot(k, lx - sx * .15, lz);
      gb.box(fx[0], 2.7, fx[1], .25, .6, .45, 0x1b1d1f, k * PI / 2);
      const hand = new T.Mesh(new T.BoxGeometry(.04, .22, .3), LENS.off), man = new T.Mesh(new T.BoxGeometry(.04, .22, .3), LENS.off);
      const lp = rot(k, lx - sx * .29, lz); hand.position.set(lp[0], 2.85, lp[1]); man.position.set(lp[0], 2.55, lp[1]);
      hand.rotation.y = man.rotation.y = k * PI / 2; scene.add(hand, man);
      const gl = glowSprite(1.1); const gp = rot(k, lx - sx * .5, lz); gl.position.set(gp[0], 2.95, gp[1]);
      pedHeads.push({ arm: k, hand, man, glow: gl });
    }
    // street lamps and trees along the arm
    for (const sx of [-1, 1]) {
      for (let d = 34; d < 290; d += 32) {
        [x, z] = rot(k, sx * (SIDE - .5), d);
        gb.put(UCYL, x, 4.5, z, 0, .1, 9, .1, 0x4a4e52); post(x, z, .07);
        const a = rot(k, sx * (SIDE - 1.6), d); gb.box(a[0], 8.95, a[1], ...(k % 2 ? [.12, .1, 2.4] : [2.4, .1, .12]).map((v, i) => i === 1 ? .1 : v), 0x4a4e52);
        const l = rot(k, sx * (SIDE - 2.7), d); lb.box(l[0], 8.85, l[1], ...(k % 2 ? [.35, .14, .8] : [.8, .14, .35]), 0xffffff); LAMPS.push([l[0], 8.7, l[1], d < 40 ? 1 : 0]);
      }
    }
  }
  addMesh(gb.build(), MAT.metal, true, true); addMesh(lb.build(), LAMP_MAT, false, false);
}
