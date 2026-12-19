import { RING, streets, streetHeight, LOCAL_HALF as H, LOCAL_SIDE as S, localDistance } from '../../shared/island.js';
import { HALF, SIDE, CURB_HEIGHT, PAINT_HEIGHT, rot } from '../../shared/layout.js';
import { GB } from '../core/build.js';
import { MAT, addMesh } from './materials.js';

// One surface per material for all six streets. World-space UVs continue
// through intersections and the strips share edges instead of overlapping.
function slab(batch,k,a,b,l,r,y,cx=0,cz=0) {
  const vertices=[[a,l],[a,r],[b,r],[b,l]].map(([u,v])=>{
    const [x,z]=rot(k,u,v);
    return [cx+x,y,cz+z];
  });
  const scale=y===0 ? 25 : 1;
  batch.quad(...vertices,vertices.map(([x,,z])=>[x/scale,-z/scale]),0xffffff);
  if(y!==CURB_HEIGHT) return;
  vertices.forEach((p,i)=>{
    const q=vertices[(i+1)%4], length=Math.hypot(q[0]-p[0],q[2]-p[2]);
    batch.quad(p,[p[0],-.03,p[2]],[q[0],-.03,q[2]],q,
      [[0,y],[0,0],[length,0],[length,y]],0xffffff);
  });
}

// Beyond the rounded signal corners, stop the main pavement at every mouth.
// Sampling the actual side of the carriageway leaves the outer kerb intact.
export function straightWalk(batch,x,z,k,start) {
  for(const sign of [-1,1]) {
    const l=sign>0?HALF:-SIDE, r=sign>0?SIDE:-HALF;
    let a=start;
    for(let d=start;d<=RING/2;d++) {
      const [dx,dz]=rot(k,d+.5,(l+r)/2);
      if(d===RING/2 || localDistance(x+dx,z+dz)<H) {
        if(d>a) slab(batch,k,a,d,l,r,CURB_HEIGHT,x,z);
        a=d+1;
      }
    }
  }
}

export function buildSideStreets() {
  const road=new GB(), paint=new GB(), walk=new GB();
  for(const {at,len} of streets) {
    const point=(s,w,batch)=>{
      const {x,z}=at(s,w);
      const y=batch===walk ? CURB_HEIGHT : streetHeight(x,z)+(batch===paint?PAINT_HEIGHT:0);
      return [x,y,z];
    };
    function strip(batch,a,b,l,r) {
      const scale=batch===road?25:1;
      const corners=[point(a,l,batch),point(a,r,batch),point(b,r,batch),point(b,l,batch)];
      batch.quad(...corners,corners.map(([x,,z])=>[x/scale,-z/scale]),0xffffff);
      if(batch!==walk) return;
      for(const [i,j] of [[1,2],[3,0]]) {
        const p=corners[i],q=corners[j];
        walk.quad(p,[p[0],0,p[2]],[q[0],0,q[2]],q,[[a,.15],[a,0],[b,0],[b,.15]],0xffffff);
      }
    }
    for(let a=HALF;a<len-HALF;a++) {
      const b=Math.min(a+1,len-HALF);
      strip(road,a,b,-H,H);
      if(a>=SIDE && a<len-SIDE) {
        strip(walk,a,Math.min(b,len-SIDE),-S,-H);
        strip(walk,a,Math.min(b,len-SIDE),H,S);
      }
    }
    for(let s=16;s<len-16;s+=6) strip(paint,s,s+1.8,-.065,.065);
    for(let i=-H+.5;i<H;i++) {
      strip(paint,8,10,i-.23,i+.23);
      strip(paint,len-10,len-8,i-.23,i+.23);
    }
    for(let i=.15;i<H-.4;i+=.8) {
      strip(paint,10.8,11,-i-.5,-i);
      strip(paint,len-11,len-10.8,i,i+.5);
    }
  }
  for(const [batch,material] of [[road,MAT.centre],[walk,MAT.walk],[paint,MAT.mark]])
    addMesh(batch.build(),material,false,true);
}
