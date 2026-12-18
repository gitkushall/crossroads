import { RING, STREETS, streetLines, LOCAL_HALF as H, LOCAL_SIDE as S, localDistance } from '../../shared/island.js';
import { HALF, SIDE, CURB_HEIGHT, PAINT_HEIGHT, rot } from '../../shared/layout.js';
import { GB } from '../core/build.js';
import { MAT, addMesh } from './materials.js';

// One surface per material for the whole grid. World-space UVs continue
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

function spans(start,end,gap,draw) {
  let a=start;
  for(const d of STREETS) {
    draw(a,d-gap);
    a=d+gap;
  }
  draw(a,end);
}

export function buildSideStreets() {
  const road=new GB(), paint=new GB(), walk=new GB();
  for(let k=0;k<4;k++) for(const z of streetLines) {
    const pave=(a,b)=>slab(road,k,a,b,z-H,z+H,0);
    const mark=(a,b,l,r)=>slab(paint,k,a,b,z+l,z+r,PAINT_HEIGHT);
    // East-west owns the centre square and the four pavement corners.
    if(k%2) spans(HALF,RING-HALF,H,pave);
    else pave(HALF,RING-HALF);
    spans(SIDE,RING-SIDE,k%2?S:H,(a,b)=>{
      slab(walk,k,a,b,z-S,z-H,CURB_HEIGHT);
      slab(walk,k,a,b,z+H,z+S,CURB_HEIGHT);
    });
    spans(SIDE,RING-SIDE,S,(a,b)=>{
      for(let d=a+2;d+2<b;d+=5) mark(d,d+1.7,-.07,.07);
    });
    function crossing(a,b,dir,yieldLine) {
      for(let i=-H+.5;i<H;i++) mark(a,b,i-.24,i+.24);
      if(!yieldLine) return;
      const x=dir>0 ? b+.5 : a-.5;
      for(let i=.15;i<H-.4;i+=.8) {
        const l=dir>0 ? -i-.5 : i;
        mark(x-.09,x+.09,l,l+.5);
      }
    }
    crossing(HALF+1,SIDE-1,1,true);
    crossing(RING-SIDE+1,RING-HALF-1,-1,true);
    for(const d of STREETS) {
      crossing(d-S+.15,d-H-.15,-1,k%2);
      crossing(d+H+.15,d+S-.15,1,k%2);
    }
  }
  for(const [batch,material] of [[road,MAT.centre],[walk,MAT.walk],[paint,MAT.mark]])
    addMesh(batch.build(),material,false,true);
}
