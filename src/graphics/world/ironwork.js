import { RING, OUTER, QUAY, roadDistance } from '../../shared/island.js';
import * as T from 'three';
import { rot, HALF, CURB_HEIGHT, SIDE } from '../../shared/layout.js';
import { GB, tex } from '../core/build.js';
import { addMesh } from './materials.js';
import { reflective } from './environment.js';

// One atlas and one batch for ironwork, recessed tree beds and utility covers.
function foundry(g) {
  const rect=(x,y,w,h,colour)=>{g.fillStyle=colour;g.fillRect(x,y,w,h);};
  function disc(x,y,r,colour) {
    g.beginPath(); g.arc(x,y,r,0,2*Math.PI); g.fillStyle=colour; g.fill();
  }
  function rib(x,y,w,h) {
    rect(x,y,w,h,'#232728');rect(x,y,w-2,h-2,'#777671');
    rect(x+1,y+2,w-3,h-4,'#535350');
  }
  for(const [r,c] of [[252,'#282623'],[244,'#605d55'],[222,'#1c1f1f'],[213,'#89837a'],[209,'#414547']]) disc(256,256,r,c);
  g.save();g.translate(256,256);g.rotate(.785);
  for(let x=-190;x<=190;x+=20) for(let y=-190;y<=190;y+=20) {
    const r=Math.hypot(x,y);
    if(r<193 && r>74) rib(x-7,y-5,14,10);
  }
  g.restore();
  disc(256,256,66,'#202527');disc(256,256,60,'#5b5b57');
  g.fillStyle='#323333';g.font='bold 25px sans-serif';g.textAlign='center';g.fillText('WATER',256,264);
  for(const y of [94,418]) rect(232,y,48,14,'#17191a');

  rect(516,4,504,504,'#353431');rib(525,14,488,484);
  rect(542,28,455,456,'#101315');
  for(let j=0;j<12;j++) rib(542,33+38*j,455,18);
  for(let i=1;i<4;i++) rib(535+i*114,28,16,456);
  for(const x of [534,1003]) for(const y of [20,490]) disc(x,y,6,'#1b1e22');

  rect(4,516,504,504,'#4a4840');rib(10,522,492,492);
  rect(24,536,464,464,'#231f19');
  g.save();g.translate(256,768);
  for(let k=0;k<40;k++) {
    g.rotate(Math.PI/20);
    const length=231/Math.max(Math.abs(Math.sin(k*Math.PI/20)),Math.abs(Math.cos(k*Math.PI/20)));
    rib(104,-5,length-104,10);
  }
  g.restore();
  for(const r of [108,165,212]) {
    g.beginPath();g.arc(256,768,r,0,Math.PI*2);g.strokeStyle='#50524e';g.lineWidth=9;g.stroke();
  }
  disc(256,768,100,'#3e3226');
  rect(516,516,504,504,'#504e47');rib(521,521,494,494);
  rect(540,540,456,456,'#393a38');
  for(let y=550;y<980;y+=23) for(let x=550;x<980;x+=23) rib(x,y,16,12);
  rect(635,730,266,72,'#303333');
  g.fillStyle='#949188';g.font='bold 34px sans-serif';g.fillText('ELECTRIC',768,778);
  // Deterministic flecks of rust, independent of the traffic generator.
  const pixels=g.getImageData(0,0,1024,1024), a=pixels.data;
  let seed=7;
  for(let i=0;i<a.length;i+=4) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const n=(seed>>>24)/7-18;
    a[i]+=n*1.18; a[i+1]+=n; a[i+2]+=n*.87;
  }
  g.putImageData(pixels,0,0);
}
export function ironwork(trees) {
  const b=new GB();
  function plate(x,y,z,w,h,tile,angle) {
    const c=Math.cos(angle),s=Math.sin(angle);
    const point=(i,j)=>[x+i*w*c-j*h*s,y,z+i*w*s+j*h*c];
    const u=(tile%2)*.5,v=tile<2 ? .5 : 0;
    b.quad(point(-.5,-.5),point(-.5,.5),point(.5,.5),point(.5,-.5),
      [[u,v+.5],[u,v],[u+.5,v],[u+.5,v+.5]],0xffffff);
  }
  for(let k=0;k<4;k++) {
    for(let d=21;d<QUAY-15;d+=24) {
      if(Math.abs(d-OUTER)<19 || Math.abs(d-RING)<16) continue;
      for(const sign of [-1,1]) {
        const [x,z]=rot(k,(HALF-.235)*sign,d);
        plate(x,.008,z,.39,.65,1,-k*Math.PI/2);
      }
    }
    for(let d=23+k*3;d<QUAY-15;d+=39) {
      if(Math.abs(d-OUTER)<19 || Math.abs(d-RING)<18) continue;
      const [x,z]=rot(k,-1.47,d);
      plate(x,.008,z,.76,.76,0,k*.7);
      const [a,b]=rot(k,HALF+1.12,d+4);
      plate(a,CURB_HEIGHT+.007,b,.48,.74,3,-k*Math.PI/2);
    }
  }
  // Repeat the drain rhythm along the straight sections of both loops.
  for(const r of [RING,OUTER]) for(let k=0;k<4;k++) {
    for(let d=27;d<r-26;d+=24) for(const sign of [-1,1]) {
      const [x,z]=rot(k,d*sign,r+sign*(HALF-.25));
      plate(x,.008,z,.39,.65,1,(1-k)*Math.PI/2);
      const [a,b]=rot(k,d*sign+6,r+1.6*sign);
      plate(a,.008,b,.76,.76,0,k*.7);
    }
  }
  for(const {x,z} of trees) {
    if(Math.abs(roadDistance(x,z)-(SIDE-.95))<.12)
      plate(x,CURB_HEIGHT+.006,z,1.34,1.34,2,0);
  }
  const mat=new T.MeshStandardMaterial({map:tex(1024,1024,foundry),roughness:.61,metalness:.41,alphaTest:.42});
  addMesh(b.build(),mat,false,true);
  reflective.add(mat);
}
