import { buildSideStreets, straightWalk } from './sideStreets.js';
import { RING, junctions, STREETS, LOCAL_HALF } from '../../shared/island.js';
import { buildCoastRoad } from './coastRoad.js';
import * as T from 'three';
import { ARC, ARM, BOX, CURB_HEIGHT, CURB_R, CW_IN, CW_OUT, FLARE, HALF, LANES, LW, PAINT_HEIGHT, PI, RAMP, SIDE, STOP } from '../../shared/layout.js';
import { GB, M, Q, ROT, S, UBOX, V, tex } from '../core/build.js';
import { wettable } from './environment.js';
import { MAT, addMesh } from './materials.js';
import { asphaltArm } from './textures.js';

// ---------- road surface ----------
export function buildRoads() {
  for (let k = 0; k < 4; k++) {
    const g = new T.PlaneGeometry(14, ARM - BOX); g.rotateX(-PI / 2); g.translate(0, 0, (ARM + BOX) / 2); g.applyMatrix4(ROT[k]);
    addMesh(g, wettable(new T.MeshStandardMaterial({ map: asphaltArm(), roughness: .92 })), false, true);
  }
  const c = new T.PlaneGeometry(BOX * 2, BOX * 2); c.rotateX(-PI / 2);
  addMesh(c, MAT.centre, false, true);
  buildCoastRoad();
  buildSideStreets();
}

const VIS=24; // extent of each sculpted junction corner
export function buildSidewalks() {
  // Cut two recesses in each corner. The inclined faces share their upper
  // edges with the sidewalk and end flush with the marked crossing.
  const s = new T.Shape(), P = (x, z) => [x, -z];
  const inner = HALF + RAMP, lo = CW_IN - FLARE, hi = CW_OUT + FLARE;
  s.moveTo(...P(VIS, HALF));
  for (const [x,z] of [[hi,HALF],[hi,inner],[lo,inner],[lo,HALF],[ARC,HALF]]) s.lineTo(...P(x,z));
  for (let i = 1; i <= 16; i++) {
    const a = -PI/2 - i*PI/32;
    s.lineTo(...P(ARC + CURB_R*Math.cos(a), ARC + CURB_R*Math.sin(a)));
  }
  for (const [x,z] of [[HALF,lo],[inner,lo],[inner,hi],[HALF,hi],
    [HALF,VIS],[SIDE,VIS],[SIDE,SIDE],[VIS,SIDE]]) s.lineTo(...P(x,z));
  const corner = new T.ExtrudeGeometry(s, { depth: CURB_HEIGHT, bevelEnabled: false });
  corner.rotateX(-PI/2);
  const tactile=new GB(), paving = new GB();
  const studs=tex(256,256,g=>{
    g.fillStyle='#a75544'; g.fillRect(0,0,256,256);
    g.strokeStyle='#704137';g.lineWidth=3;g.strokeRect(0,0,256,256);
    for(let y=16;y<256;y+=32) for(let x=16;x<256;x+=32) {
      const gr=g.createRadialGradient(x-2,y-2,3,x,y,10);
      gr.addColorStop(0,'#cf8468');gr.addColorStop(.56,'#c0785c');
      gr.addColorStop(.83,'#74372e');gr.addColorStop(1,'#994e3c');
      g.fillStyle=gr; g.fillRect(x-11,y-11,22,22);
    }
  });
  const redTile=wettable(new T.MeshStandardMaterial({map:studs,roughness:.83,bumpMap:studs,bumpScale:.011,polygonOffset:true,polygonOffsetFactor:-2}));

  paving.add(corner, M.identity(), 0xffffff);
  for (const transpose of [false,true]) {
    const point = (d,h,l) => transpose ? [l,h,d] : [d,h,l];
    const a = point(HALF,PAINT_HEIGHT,CW_IN), b = point(HALF,PAINT_HEIGHT,CW_OUT);
    const c = point(inner,CURB_HEIGHT,hi), d = point(inner,CURB_HEIGHT,lo);
    const face = vertices => {
      if (transpose) vertices.reverse();
      if (vertices.length === 3) vertices.push(vertices[2]);
      paving.quad(...vertices,vertices.map(([x,,z])=>[x,-z]),0xffffff);
    };
    face([a,b,c,d]);
    const tile=(u,l)=>point(HALF+u,PAINT_HEIGHT+(CURB_HEIGHT-PAINT_HEIGHT)*u/RAMP+.002,l);
    const corners=[tile(.05,CW_IN),tile(.05,CW_OUT),tile(.85,CW_OUT),tile(.85,CW_IN)];
    const coords=[[0,0],[10,0],[10,2],[0,2]];
    if(transpose) {corners.reverse();coords.reverse();}
    tactile.quad(...corners,coords,0xffffff);
    face([point(HALF,CURB_HEIGHT,lo),a,d]);
    face([b,point(HALF,CURB_HEIGHT,hi),c]);
  }
  const crossing=new GB(), tiles=tactile.build(), pavement=new GB(), g=paving.build();
  for(const [x,z] of junctions) for(let k=0;k<4;k++) {
    const transform=new T.Matrix4().makeTranslation(x,0,z).multiply(ROT[k]);
    straightWalk(pavement,x,z,k,VIS);
    crossing.add(tiles,transform); pavement.add(g,transform);
  }
  addMesh(crossing.build(),redTile,false,true);
  addMesh(pavement.build(),MAT.walk,true,true);
}

function arrowShape(kind) { // x = right, y = forward
  const s = new T.Shape();
  if (kind === 'S') { s.moveTo(-.15, 0); s.lineTo(.15, 0); s.lineTo(.15, 3.4); s.lineTo(.5, 3.4); s.lineTo(0, 5); s.lineTo(-.5, 3.4); s.lineTo(-.15, 3.4); }
  else { const d = kind === 'L' ? -1 : 1; // turning branch
    s.moveTo(d * .1, 1.2); s.lineTo(d * .9, 2.3); s.lineTo(d * .9, 1.85); s.lineTo(d * 1.7, 2.55); s.lineTo(d * .9, 3.25); s.lineTo(d * .9, 2.8); s.lineTo(d * .1, 1.75); }
  return new T.ShapeGeometry(s);
}
export function buildMarkings() {
  const w = new GB(), y = new GB(), H = PAINT_HEIGHT;
  const placeShape = (b, geo, k, lx, lz) => { M.copy(ROT[k]).multiply(new T.Matrix4().makeTranslation(lx, H, lz)).multiply(new T.Matrix4().makeRotationX(-PI / 2)); b.add(geo, M, 0xffffff); };
  const rect = (b, k, x0, x1, z0, z1) => { M.copy(ROT[k]).multiply(new T.Matrix4().compose(V.set((x0 + x1) / 2, H / 2, (z0 + z1) / 2), Q.identity(), S.set(x1 - x0, H, z1 - z0))); b.add(UBOX, M, 0xffffff); };
  const AS = arrowShape('S'), AL = arrowShape('L'), AR = arrowShape('R');
  for (let k = 0; k < 4; k++) {
    for (let x = -6.3; x <= 6.31; x += 1.2) rect(w, k, x - .3, x + .3, CW_IN, CW_OUT); // zebra
    rect(w, k, 0.15, HALF - .4, STOP - .25, STOP + .25); // stop line
    let from=STOP;
    for(const d of [...STREETS,RING-STOP+LOCAL_HALF]) {
      rect(y,k,-.25,-.1,from,d-LOCAL_HALF);
      rect(y,k,.1,.25,from,d-LOCAL_HALF);
      from=d+LOCAL_HALF;
    }
    for (const sx of [-1, 1]) {
      rect(w, k, sx * LW - .07, sx * LW + .07, STOP, STREETS[0]-LOCAL_HALF); // solid approach
      for (let z = STOP + 25; z < RING-STOP-3; z += 9) if(!STREETS.some(d=>z<d+LOCAL_HALF && z+3>d-LOCAL_HALF)) rect(w, k, sx * LW - .07, sx * LW + .07, z, z + 3);
    }
    for (const d of [24, 50]) {
      placeShape(w, AS, k, LANES[0], d + 5); placeShape(w, AL, k, LANES[0], d + 5);
      placeShape(w, AS, k, LANES[1], d + 5); placeShape(w, AR, k, LANES[1], d + 5);
    }
  }
  addMesh(w.build(), MAT.mark, false, true); addMesh(y.build(), MAT.yellow, false, true);
}
