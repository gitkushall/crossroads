import { RING, OUTER, QUAY, junctions, streets, LOCAL_SIDE, localDistance } from '../../shared/island.js';
import { post } from '../../shared/solids.js';
import * as T from 'three';
import { CW_OUT, HALF, LANES, PI, SIDE, STOP, rot as rotate } from '../../shared/layout.js';
import { GB, UBOX, UCYL, tex, col } from '../core/build.js';
import { scene } from '../core/renderer.js';
import { MAT, addMesh } from './materials.js';
import { glowTex } from './textures.js';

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
function signalHead(k, lx, ly, lz, gb, rot, j) {
  // housing faces +z local (towards approaching traffic)
  const [wx, wz] = rot(k, lx, lz), ry = k * PI / 2;
  gb.box(wx, ly, wz, .43, 1.11, .3, 0x16181a, ry);
  if (ly > 5) gb.box(wx, ly + .62, wz, .09, .19, .1, 0x3b3f42, ry);
  const back = rot(k, lx, lz - .17); gb.box(back[0], ly, back[1], .55, 1.2, .04, 0x101112, ry);
  const head = { k, j, lenses: [], glow: [] };
  [.33, 0, -.33].forEach((dy, i) => {
    const [px, pz] = rot(k, lx, lz + .16);
    const m = new T.Mesh(LENS_GEO, LENS.off); m.position.set(px, ly + dy, pz); scene.add(m); head.lenses.push(m);
    const v = rot(k, lx, lz + .2); gb.box(v[0], ly + dy + .15, v[1], .35, .03, .22, 0x111213, ry); // visor
    const s = glowSprite(1.7); const gp = rot(k, lx, lz + .35); s.position.set(gp[0], ly + dy, gp[1]); s.visible = false; head.glow.push(s);
  });
  sigHeads.push(head);
}
export const LAMPS = [], LAMP_MAT = new T.MeshStandardMaterial({ color: 0xd9d9d0, emissive: col(0xffd9a0), emissiveIntensity: 0, roughness: .5 });
export function buildFurniture() {
  const gb = new GB(), lb = new GB();
  for(const [j,[cx,cz]] of junctions.entries()) for (let k = 0; k < 4; k++) {
    const rot=(arm,u,v)=>{const [x,z]=rotate(arm,u,v);return [cx+x,cz+z];};
    // Incoming vehicles travel toward -z in this frame. Keep the lenses facing
    // +z and put the entire mast beyond the opposite crosswalk.
    const px = SIDE - .7, pz = -(STOP + 1.2);
    let [x, z] = rot(k, px, pz);
    gb.put(UCYL, x, 3.3, z, 0, .14, 6.6, .14, 0x3b3f42); post(x, z, .16);
    gb.put(UCYL, x, .25, z, 0, .3, .5, .3, 0x55585a);
    const mid = rot(k, (px + .8) / 2, pz); gb.put(UBOX, mid[0], 6.4, mid[1], k * PI / 2, px - .8, .14, .14, 0x3b3f42);
    signalHead(k, LANES[0], 5.7, pz, gb, rot, j); signalHead(k, LANES[1], 5.7, pz, gb, rot, j);
    signalHead(k, px - .05, 3.1, pz + .2, gb, rot, j);
    { // junction lamp on top of the signal mast
      gb.put(UCYL, x, 7.9, z, 0, .1, 2.8, .1, 0x3b3f42); const a = rot(k, px - 1.5, pz - .6), l = rot(k, px - 3, pz - .6);
      gb.box(a[0], 9.2, a[1], ...(k % 2 ? [.1, .1, 3.2] : [3.2, .1, .1]), 0x3b3f42); lb.box(l[0], 9.12, l[1], ...(k % 2 ? [.35, .14, .8] : [.8, .14, .35]), 0xffffff); LAMPS.push([l[0], 9, l[1], j===0?1:0]);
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
      pedHeads.push({ arm: 4*j+k, hand, man, glow: gl });
    }
    if(j) continue;
    // street lamps and trees along the arm
    for (const sx of [-1, 1]) {
      for (let d = 34; d < QUAY-14; d += 32) {
        if(Math.abs(d-OUTER)<21 || Math.abs(d-RING)<21) continue;
        [x, z] = rot(k, sx * (SIDE - .5), d);
        if(localDistance(x,z)<LOCAL_SIDE) continue;
        gb.put(UCYL, x, 4.5, z, 0, .1, 9, .1, 0x4a4e52); post(x, z, .07);
        const a = rot(k, sx * (SIDE - 1.6), d); gb.box(a[0], 8.95, a[1], ...(k % 2 ? [.12, .1, 2.4] : [2.4, .1, .12]).map((v, i) => i === 1 ? .1 : v), 0x4a4e52);
        const l = rot(k, sx * (SIDE - 2.7), d); lb.box(l[0], 8.85, l[1], ...(k % 2 ? [.35, .14, .8] : [.8, .14, .35]), 0xffffff); LAMPS.push([l[0], 8.7, l[1], d < 40 ? 1 : 0]);
      }
    }
  }
  neighbourhoodLights(gb,lb);
  addMesh(gb.build(), MAT.metal, true, true); addMesh(lb.build(), LAMP_MAT, false, false);
}

// Corner lamps carry the name of the street crossing the driver's path.
// Share a single atlas and the same pool of nearby lights as the main roads.
function neighbourhoodLights(metal,bulbs) {
  const signs=new GB(), iron=0x25343a;
  const map=tex(512,1024,g=>{
    g.fillStyle='#182839'; g.fillRect(0,0,512,1024);
    g.font='bold 71px sans-serif'; g.textAlign='center';
    streets.forEach(({name},i)=>{
      g.fillStyle='#fff9e8'; g.fillRect(7,128*i+7,498,114);
      g.fillStyle='#182839'; g.fillText(name.toUpperCase(),256,128*i+90,458);
    });
  });
  for(const [row,street] of streets.entries()) {
    const n=Math.ceil((street.len-30)/34);
    for(let i=0;i<=n;i++) {
      const {x,z,h}=street.at(15+(street.len-30)*i/n,(i%2?-1:1)*(LOCAL_SIDE-.28));
      post(x,z,.13);
      metal.put(UCYL,x,2.6,z,0,.075,5.2,.075,iron);
      metal.put(UCYL,x,.51,z,0,.13,.82,.13,iron);
      metal.box(x,5.22,z,.56,.11,.56,iron);
      bulbs.box(x,4.97,z,.36,.4,.36,0xffffff);
      metal.box(x,4.74,z,.42,.08,.42,iron);
      LAMPS.push([x,4.9,z,0]);
      if(i!==0 && i!==n) continue;
      const top=1-row/8, bottom=top-1/8;
      for(const face of [-1,1]) {
        const point=(u,y)=>{
          const dx=face*(.085*Math.cos(h)+u*Math.sin(h)),dz=face*(.085*Math.sin(h)-u*Math.cos(h));
          return [x+dx,y,z+dz];
        };
        signs.quad(point(-.85,2.85),point(.85,2.85),point(.85,3.275),point(-.85,3.275),
          [[0,bottom],[1,bottom],[1,top],[0,top]],0xffffff);
      }
    }
  }
  addMesh(signs.build(),new T.MeshStandardMaterial({map}),false,true);
}
