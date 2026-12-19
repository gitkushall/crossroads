import { RING as I, OUTER as O, BEND, chapel, LOCAL_HALF } from '../shared/island.js';
import { clamp, HALF } from '../shared/layout.js';

const recoveryMargin=5; // metres past the kerb

// Ordered corners in world metres. The last number is the tangent radius.
// The long first straight leaves space behind the line for all thirteen cars.
const unit=(x,z)=>[Math.sign(x),Math.sign(z)];
const wrap=(n,len)=>((n%len)+len)%len;
const ring=r=>[[-r,-r,BEND],[r,-r,BEND],[r,r,BEND],[-r,r,BEND]];
const first=chapel.at(0), last=chapel.at(chapel.len);
export const circuits=[
  circuit('Inner Ring',ring(I)),
  circuit('Coast Road',ring(O)),
  circuit('Harbour S',[
    [-I,-I,BEND],[0,-I,13],[0,-O,13],[O,-O,BEND],
    [O,O,BEND],[0,O,13],[0,I,13],[-I,I,BEND]
  ]),
  circuit('Chapel Run',[
    [-I,-I,BEND],[I,-I,BEND],[I,first.z,10,chapel],[0,last.z,10],[0,I,13],[-I,I,BEND]
  ],true)
];

function circuit(name,vertices,narrow=false) {
  const parts=[], bends=[];
  // 97 metres behind the line for seven staggered rows of full-size buses.
  const startX=-25;
  let len=0, last=[startX,vertices[0][1]];
  function line(x,z) {
    const [u,v]=last, size=Math.hypot(x-u,z-v);
    parts.push({x:u,z:v,h:Math.atan2(z-v,x-u),start:len,size,k:0});
    len+=size;
  }
  for(let i=1;i<=vertices.length;i++) {
    const [x,z,r,outgoing]=vertices[i%vertices.length], [px,pz,prevRadius,incoming]=vertices[i-1], [nx,nz]=vertices[(i+1)%vertices.length];
    const [a,b]=incoming?[-1,0]:unit(x-px,z-pz), [c,d]=outgoing?[-1,0]:unit(nx-x,nz-z);
    if(incoming) {
      const size=incoming.len-prevRadius-r;
      parts.push({street:incoming,start:len,size,offset:prevRadius});
      // Two changes of direction on the sweeping S between the avenues.
      bends.push({start:len+12,size:size/2-12,k:1/24},
        {start:len+size/2,size:size/2-12,k:-1/24});
      len+=size;
    } else line(x-a*r,z-b*r);
    const size=r*Math.PI/2, k=(a*d-b*c)/r;
    const arc={x:x-a*r+c*r,z:z-b*r+d*r,h:Math.atan2(b,a),start:len,size,k};
    parts.push(arc);
    bends.push(arc);
    len+=size;
    last=[x+c*r,z+d*r];
  }
  line(startX,vertices[0][1]);

  // Distance along the centreline is shared by the racing line, cars, map
  // and timing. Positive side offsets are to the driver's right.
  function at(distance,side=0) {
    const s=wrap(distance,len), p=parts.find(p=>s<p.start+p.size) || parts.at(-1);
    const t=s-p.start;
    if(p.street) {
      const u=t+p.offset, q=p.street.at(u,side);
      const dh=p.street.at(u+1).h-p.street.at(u-1).h;
      return {...q,local:true,k:Math.atan2(Math.sin(dh),Math.cos(dh))/2};
    }
    const h=p.h+p.k*t, cos=Math.cos(h), sin=Math.sin(h);
    if(p.k) return {x:p.x+sin*(1/p.k-side),z:p.z-cos*(1/p.k-side),h,k:p.k};
    return {x:p.x+cos*t-sin*side,z:p.z+sin*t+cos*side,h,k:0};
  }
  function turn(s) {
    const pos=wrap(s,len);
    const p=bends.find(b=>b.start+b.size>pos) || bends[0];
    return {distance:p.start-pos+(pos>=p.start+p.size?len:0),k:p.k};
  }
  // Project only onto the current stretch. A different road or a shortcut
  // cannot advance the lap. Negative progress counts when reversing.
  function project(s,x,z,trackOutside=false) {
    let next=s;
    for(let i=0;i<3;i++) {
      const p=at(next), dx=x-p.x, dz=z-p.z;
      next+=clamp(dx*Math.cos(p.h)+dz*Math.sin(p.h),-2,2);
    }
    const p=at(next), dx=x-p.x, dz=z-p.z;
    const side=dz*Math.cos(p.h)-dx*Math.sin(p.h);
    const distance=Math.hypot(dx,dz);
    const shoulder=distance>(p.local?5.6:8.5);
    if(Math.abs(next-s)>3 || (shoulder && !trackOutside)) return null;
    return {s:next,side,h:p.h,shoulder,off:distance>(p.local?LOCAL_HALF:HALF)+recoveryMargin};
  }
  const outline=[];
  for(let s=0;s<len;s+=3) outline.push(at(s));
  return {name,len,at,turn,project,outline,bends,narrow};
}
