import { RING, localDistance, LOCAL_HALF, BEND, OUTER, QUAY } from '../../shared/island.js';
import { HALF, SIDE, STOP, CW_IN, CW_OUT, CURB_HEIGHT, PAINT_HEIGHT, rot } from '../../shared/layout.js';
import { GB } from '../core/build.js';
import { MAT, addMesh } from './materials.js';

// Sweep the same cross-section through four quarter turns. Each strip meets
// its neighbour at a shared radial edge, including the raised kerb faces.
export function buildCoastRoad() {
  const asphalt=new GB(), walk=new GB(), white=new GB(), yellow=new GB();
  const H=PAINT_HEIGHT, K=CURB_HEIGHT;
  for(const radius of [RING,OUTER]) for(let k=0;k<4;k++) {
    const TANGENT=radius-BEND;
    const point=(x,y,z)=>{const [a,b]=rot(k,x,z);return [a,y,b];};
    function strip(batch,A,B,l,r,y,scale=1) {
      const vertices=[A(l,y),A(r,y),B(r,y),B(l,y)];
      batch.quad(...vertices,vertices.map(([x,,z])=>[x/scale,-z/scale]),0xffffff);
    }
    const straight=x=>(offset,y)=>point(x,y,radius+offset);
    const bend=t=>(offset,y)=>point(TANGENT+(BEND+offset)*Math.sin(t),y,TANGENT+(BEND+offset)*Math.cos(t));
    function segment(A,B,pave,dash) {
      strip(asphalt,A,B,-HALF,HALF,0,25);
      for(const sign of [-1,1]) {
        const offset=sign*HALF, edge=sign*SIDE;
        strip(yellow,A,B,sign*.18-.07,sign*.18+.07,H);
        if(dash) strip(white,A,B,sign*3.5-.07,sign*3.5+.07,H);
        if(!pave) continue;
        const [x,,z]=A(sign*9,0),[X,,Z]=B(sign*9,0);
        if(localDistance((x+X)/2,(z+Z)/2)<LOCAL_HALF) continue;
        strip(walk,A,B,Math.min(offset,edge),Math.max(offset,edge),K);
        for(const d of [offset,edge]) {
          const v=[A(d,-.06),A(d,K),B(d,K),B(d,-.06)];
          if((d===offset?sign:-sign)<0) v.reverse();
          walk.quad(...v,[[0,0],[0,.2],[1,.2],[1,0]],0xffffff);
        }
      }
    }
    for(let i=0;i<32;i++) segment(bend(i*Math.PI/64),bend((i+1)*Math.PI/64),true,i%8<3);
    function rect(batch,x0,x1,z0,z1,y=H) {
      strip(batch,straight(x0),straight(x1),z0,z1,y,batch===asphalt?25:1);
    }
    for(const sign of [-1,1]) {
      const side=(batch,a,b,c,d,y)=>rect(batch,sign>0?a:-b,sign>0?b:-a,c,d,y);
      side(asphalt,HALF,STOP,-12,12,0);
      for(let x=STOP;x<TANGENT;x+=2) {
        const a=sign>0?x:-x-2;
        segment(straight(a),straight(a+2),x>=RING/2,(x-STOP)%10<4);
      }
      // Crossings on all four approaches. Stop lines precede the crossings.
      for(let i=-6;i<=6.1;i+=1.2) {
        side(white,CW_IN,CW_OUT,i-.3,i+.3);
        rect(white,i-.3,i+.3,sign>0?CW_IN:-CW_OUT,sign>0?CW_OUT:-CW_IN);
      }
      side(white,STOP-.22,STOP+.22,sign>0?-6.7:.15,sign>0?-.15:6.7);
      rect(white,sign>0?.15:-6.7,sign>0?6.7:-.15,sign*STOP-.22,sign*STOP+.22);
      const end=radius===RING ? RING-STOP : QUAY-OUTER-4;
      rect(yellow,sign*.18-.07,sign*.18+.07,STOP,end);
      for(let d=STOP+3;d<end-3;d+=9) rect(white,sign*3.5-.07,sign*3.5+.07,d,d+3);
    }
  }
  for(const [b,m] of [[asphalt,MAT.centre],[walk,MAT.walk],[white,MAT.mark],[yellow,MAT.yellow]])
    addMesh(b.build(),m,false,true);
}
