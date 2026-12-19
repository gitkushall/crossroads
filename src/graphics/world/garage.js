// Repair garages. They are placed after the rest of the city, wherever there is a free plot beside a main street.
import * as T from 'three';
import { OUTER, RING, streetDistance } from '../../shared/island.js';
import { HALF, SIDE, rot } from '../../shared/layout.js';
import { GARAGES, HOME, PARKED, WALLS, postsNear } from '../../shared/solids.js';
import { nightLight, registerBuilding } from './lighting.js';
import { GB, UCYL, tex } from '../core/build.js';
import { MAT, addMesh } from './materials.js';
import { LAMP_MAT } from './furniture.js';

const NAMES = ['Crossroads Garage', 'Ring Road Motors', 'Harbour Auto Repair', 'Parkside Garage'], WIDE = 7, DEEP = 8.4; export const FRONT = SIDE + 1.6, HIGH = 3.9;
const covers = (x0, z0, x1, z1) => WALLS.some(w => w[0] < x1 && w[2] > x0 && w[1] < z1 && w[3] > z0) || PARKED.some(c => c.cx > x0 - 2 && c.cx < x1 + 2 && c.cz > z0 - 2 && c.cz < z1 + 2) || HOME.x > x0 - 4 && HOME.x < x1 + 4 && HOME.z > z0 - 4 && HOME.z < z1 + 4;
const posts = (x0, z0, x1, z1) => { for (let x = x0; x <= x1 + 3; x += 4) for (let z = z0; z <= z1 + 3; z += 4) if (postsNear(x, z).some(o => o.x > x0 - o.rad && o.x < x1 + o.rad && o.z > z0 - o.rad && o.z < z1 + o.rad)) return true; return false; };
const box = (k, u0, u1, r0, r1) => { const [a, b] = rot(k, u0, r0), [c, d] = rot(k, u1, r1); return [Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)]; };
export function plots(WIDE, DEEP, gate = 2.4) { // every free plot beside a straight street: WIDE along it, DEEP back from the pavement, a drive 2 * gate wide
  const out = [], half = WIDE / 2 + .5;
  const tryAt = (bay, gate, n) => { const [cx, cz] = [(bay[0] + bay[2]) / 2, (bay[1] + bay[3]) / 2]; if (!covers(...bay) && !covers(...gate) && !posts(...bay) && !posts(...gate) && streetDistance(cx, cz) > SIDE + 3 && [0, 2].every(i => [1, 3].every(j => streetDistance(bay[i], bay[j]) > SIDE + .5))) out.push({ cx, cz, n }); };
  for (let k = 0; k < 4; k++) {
    for (const s of [-1, 1]) for (let d = 26; d < OUTER + 60; d += 2) { if (Math.abs(d - RING) < 28 || Math.abs(d - OUTER) < 28) continue; const b = (a, c) => box(k, s * a, s * c, d - half, d + half); tryAt(b(FRONT, FRONT + DEEP + .5), box(k, s * HALF, s * FRONT, d - gate, d + gate), rot(k, -s, 0)); }
    for (const R of [RING, OUTER]) for (const s of [-1, 1]) for (let u = 28 - R + 26; u < R - 54; u += 2) { if (Math.abs(u) < 28) continue; tryAt(box(k, u - half, u + half, R + s * FRONT, R + s * (FRONT + DEEP + .5)), box(k, u - gate, u + gate, R + s * HALF, R + s * FRONT), rot(k, 0, -s)); }
  }
  return out;
}
// A single reusable wall texture, laid in staggered courses. Local
// variation must not advance the random sequence used for the city.
function brickwork() {
  return tex(1024,512,(g,w,h)=>{
    g.fillStyle='#bbb4a8';g.fillRect(0,0,w,h);
    for(let row=0;row<48;row++) for(let i=-1;i<36;i++) {
      const x=(i+(row%2)*.5)*w/36, y=row*h/48;
      const value=183+Math.round(19*Math.sin(row*17+i*51)*Math.cos(i+row*7));
      g.fillStyle='rgb('+value+','+(value-8)+','+(value-14)+')';
      g.fillRect(x,y,w/36-1.2,h/48-1.1);
      g.fillStyle='rgba(32,28,23,.38)';g.fillRect(x,y,w/36-1,1.3);
    }
    const shade=g.createLinearGradient(0,0,0,h);
    shade.addColorStop(0,'#18171b99');shade.addColorStop(.12,'#18171b00');
    shade.addColorStop(.77,'#18171b00');shade.addColorStop(1,'#18171b90');
    g.fillStyle=shade;g.fillRect(0,0,w,h);
  });
}
export function buildGarages() {
  const free = plots(WIDE, DEEP), chosen = []; if (!free.length) return;
  const near = (p, q) => Math.hypot(p.cx - q.cx, p.cz - q.cz); free.sort((a, b) => Math.hypot(a.cx - HOME.x, a.cz - HOME.z) - Math.hypot(b.cx - HOME.x, b.cz - HOME.z)); chosen.push(free[0]);
  while (chosen.length < 4) { let best = null, far = 110; for (const p of free) { const d = Math.min(...chosen.map(c => near(p, c))) - Math.max(0, Math.hypot(p.cx, p.cz) - 260); if (d > far) { far = d; best = p; } } if (!best) break; chosen.push(best); }
  const masonry=new GB(), glazing=new GB();
  const solid = new GB(), metal = new GB(), lamps = new GB(), boards = new GB();
  const board = tex(1024, 512, g => NAMES.forEach((n, i) => { const y = i * 128; g.fillStyle = ['#17345c', '#7c1f1a', '#1d4f46', '#3a2f55'][i]; g.fillRect(0, y, 1024, 128); g.fillStyle = '#ffc93c'; g.fillRect(0, y + 112, 1024, 8); g.fillStyle = '#fff'; g.font = '800 66px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 512, y + 58); }));
  chosen.forEach(({ cx, cz, n: [nx, nz] }, i) => {
    const ry = Math.atan2(nx, nz), at = (u, w) => [cx + nx * w + nz * u, cz + nz * w - nx * u]; // u: along the front, w: towards the road
    const b = (g, u, y, w, sx, sy, sz, c) => { const [x, z] = at(u, w); g.box(x, y, z, sx, sy, sz, c, ry); }, pipe = (g, u, y, w, r, h, c, rx = 0, rz = 0) => { const [x, z] = at(u, w); g.put(UCYL, x, y, z, ry, r, h, r, c, rx, rz); };
    const W = WIDE, D = DEEP, f = D / 2, brick = [0x8a5a48, 0x9a9186, 0x6f7f86, 0x8f7a5c][i], steel = 0x596168;
    const wallFace=(u,w,du,dw)=>{
      const point=(a,y)=>{const [x,z]=at(u+a*du,w+a*dw);return [x,y,z];};
      masonry.quad(point(-1,0),point(1,0),point(1,HIGH),point(-1,HIGH),
        [[0,0],[1,0],[1,1],[0,1]],brick);
    };
    wallFace(0,-f-.012,-W/2,0);
    for(const side of [-1,1]) {
      const edge=side*W/2;
      wallFace(edge+side*.012,0,0,-side*f);
      b(solid,edge,.24,0,.06,.48,D,0x474649);
      for(const offset of [-2.6,0,2.6]) {
        b(metal,edge,2.54,offset,.09,1.22,2.26,0x212b34);
        for(const dz of [-.72,0,.72]) {
          b(glazing,edge+side*.05,2.54,offset+dz,.012,1.04,.66,0x415665);
        }
        b(metal,edge+side*.06,2.54,offset,.024,.055,2.19,steel);
        b(solid,edge,1.9,offset,.24,.1,2.36,0xc5b8a4);
      }
      pipe(metal,edge+side*.07,1.95,-f+.16,.065,HIGH,0x444449);
    }
    const [x0,z0]=at(-W/2,-f),[x1,z1]=at(W/2,f);
    registerBuilding(Math.min(x0,x1),Math.min(z0,z1),Math.max(x0,x1),Math.max(z0,z1),HIGH);
    b(solid, 0, .035, .6, W, .05, D + 1.2, 0x77797a); b(solid, 0, .025, f + 1.6, 5, .03, 3, 0x6c6e70); // floor and drive
    for (const s of [-1, 1]) { b(solid, s * (W / 2 - .14), HIGH / 2, 0, .28, HIGH, D, brick); b(metal, s * (W / 2 - .3), 1.75, f - .1, .12, 3.5, .16, 0xd9a514); }
    b(solid, 0, HIGH / 2, -f + .14, W, HIGH, .28, brick); b(solid, 0, HIGH + .1, 0, W + .5, .22, D + .5, 0x4c5054); b(solid, 0, HIGH + .35, f + .05, W + .5, .9, .22, 0x34383c);
    b(metal, 0, 3.55, f - .25, W - .7, .5, .45, 0xa9b0b4); // rolled-up shutter
    const [sx, sz] = at(0, f + .19), v = 1 - i / 4, hw = W / 2 - .1, C = (u, y) => [sx + nz * u, y, sz - nx * u]; boards.quad(C(-hw, HIGH - .06), C(hw, HIGH - .06), C(hw, HIGH + .78), C(-hw, HIGH + .78), [[0, v - .25], [1, v - .25], [1, v], [0, v]], 0xffffff);
    for (const s of [-1, 1]) { pipe(metal, s * 2.55, 1.35, -1.2, .09, 2.7, 0x2f6db5); b(metal, s * 2.2, .22, -.6, .75, .08, .12, 0x2f6db5); b(metal, s * 2.2, .22, -1.8, .75, .08, .12, 0x2f6db5); } // two-post lift
    b(metal, -1.9, .5, -f + .62, 1.5, .95, .55, 0xb3211c); for (let d = 0; d < 4; d++) b(metal, -1.9, .22 + d * .22, -f + .91, 1.36, .03, .03, 0xc9ced2); b(solid, 1.6, .9, -f + .6, 2.6, .07, .7, 0x8b6b45); for (const s of [.45, 2.75]) b(metal, s, .45, -f + .6, .08, .9, .6, steel); // tool chest and bench
    for (let t = 0; t < 4; t++) pipe(solid, -W / 2 + .72, .13 + t * .21, .9, .33, .2, 0x17181a); pipe(metal, W / 2 - .65, .44, 1.4, .29, .88, 0x1e5c8a); // tyres and an oil drum
    b(solid, 1.6, 2.05, -f + .3, 2.4, 1.1, .03, 0x5a4632); for (let t = 0; t < 7; t++) b(metal, .62 + t * .33, 2.05 + .12 * (t % 2), -f + .34, .05, .5 - .05 * (t % 3), .03, 0xb9c0c6); // tools on the wall
    for (const u of [-1.7, 1.7]) b(lamps, u, HIGH - .08, 0, .16, .06, 3.4, 0xffffff);
    const wall = (u0, u1, w0, w1) => { const [a, c] = at(u0, w0), [d, e] = at(u1, w1); WALLS.push([Math.min(a, d), Math.min(c, e), Math.max(a, d), Math.max(c, e)]); };
    wall(-W / 2, -W / 2 + .3, -f, f); wall(W / 2 - .3, W / 2, -f, f); wall(-W / 2, W / 2, -f, -f + 1); GARAGES.push({ x: cx + nx * .3, z: cz + nz * .3, nx, nz, name: NAMES[i] });
  });
  const panes=new T.MeshStandardMaterial({vertexColors:true,metalness:.38,roughness:.21});
  panes.onBeforeCompile=shader=>{
    shader.uniforms.afterDark=nightLight;
    shader.fragmentShader='uniform float afterDark;\n'+shader.fragmentShader.replace(
      '#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      float lightFalloff=.26+.58*smoothstep(0.,1.,vUv.y);
      totalEmissiveRadiance+=afterDark*lightFalloff*vec3(1.,.62,.28);`);
  };
  panes.defines={USE_UV:''};
  addMesh(glazing.build(),panes,false);
  addMesh(masonry.build(),new T.MeshStandardMaterial({map:brickwork(),vertexColors:true,roughness:.89}),false);
  addMesh(solid.build(), MAT.static); addMesh(metal.build(), MAT.metal); addMesh(lamps.build(), LAMP_MAT, false, false); addMesh(boards.build(), new T.MeshStandardMaterial({ map: board, roughness: .5 }), false, false);
}
