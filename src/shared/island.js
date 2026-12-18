import { WALLS } from './solids.js';
// All distances are metres. The four side junctions and the outer four have timed signals.
import { rot, HALF, SIDE } from './layout.js';
export const RING=148, BEND=26, TANGENT=RING-BEND, OUTER=RING*2, QUAY=OUTER+77, CORNER=OUTER+22;
export const junctions=[[0,0],...[RING,OUTER].flatMap(r=>[0,1,2,3].map(k=>rot(k,0,r)))];
export const parks=['Rose Gardens','Glasshouse','Clock Square','Bandstand'].map((name,k)=>{
  const [x,z]=rot(k,93,245);
  return {x,z,name,k};
});
export const coast=[];
for(let k=0;k<4;k++) {
  for(const p of [[-CORNER,QUAY],[CORNER,QUAY],[CORNER,CORNER]]) coast.push(rot(k,...p));
}
// Match the road mesh sampling in both maps.
function makeLoop(radius) {
  const loop=[], tangent=radius-BEND;
  for(let k=0;k<4;k++) {
    for(let i=0;i<=32;i++) {
      const a=i*Math.PI/64;
      loop.push(rot(k,tangent+BEND*Math.sin(a),tangent+BEND*Math.cos(a)));
    }
  }
  return loop;
}
export const loop=makeLoop(RING), outerLoop=makeLoop(OUTER);
function loopDistance(a,b,t) {
  return Math.abs(Math.hypot(Math.max(0,a-t),Math.max(0,b-t))+Math.min(0,Math.max(a,b)-t)-BEND);
}
export function roadDistance(x,z) {
  const a=Math.abs(x), b=Math.abs(z);
  return Math.min(a,b,loopDistance(a,b,TANGENT),loopDistance(a,b,OUTER-BEND));
}
// Neighbourhood streets have short straight approaches and cubic bends.
// Sample once by arc length for the road surface, traffic, race and maps.
export const LOCAL_HALF=4, LOCAL_SIDE=6;
function lane(name,start,a,b,c,d,end) {
  const points=[];
  let len=0;
  function add(x,z) {
    const p=points.at(-1);
    if(p) len+=Math.hypot(x-p.x,z-p.z);
    points.push({x,z,s:len});
  }
  add(...start);
  for(let i=0;i<=96;i++) {
    const t=i/96,u=1-t;
    const coord=j=>a[j]*u**3+3*b[j]*t*u*u+3*c[j]*t*t*u+d[j]*t**3;
    add(coord(0),coord(1));
  }
  add(...end);
  function pos(s) {
    let lo=0,hi=points.length-1;
    while(hi-lo>1) {
      const mid=(hi+lo)>>1;
      if(points[mid].s<s) lo=mid; else hi=mid;
    }
    const p=points[lo],q=points[hi], f=(s-p.s)/(q.s-p.s);
    return {x:p.x+(q.x-p.x)*f,z:p.z+(q.z-p.z)*f};
  }
  function at(s,offset=0) {
    const a=pos(s-1),b=pos(s+1),p=pos(s),h=Math.atan2(b.z-a.z,b.x-a.x);
    return {x:p.x-offset*Math.sin(h),z:p.z+offset*Math.cos(h),h};
  }
  return {name,points,len,at};
}
export const chapel=lane('Chapel Rise',[RING,46],[126,46],[72,46],[86,88],[22,88],[0,88]);
export const streets=[
  chapel,
  lane('Bell Crescent',[-RING,-58],[-126,-58],[-78,-58],[-56,-92],[-56,-126],[-56,-RING]),
  lane('Mill Lane',[-RING,-98],[-170,-98],[-232,-98],[-198,-154],[-274,-154],[-OUTER,-154]),
  lane('North Market',[0,-208],[22,-208],[120,-208],[202,-172],[202,-274],[202,-OUTER]),
  lane('Orchard Way',[RING,98],[170,98],[214,98],[222,184],[274,184],[OUTER,184]),
  lane('Sailmakers Row',[-OUTER,180],[-274,180],[-178,180],[-142,206],[-142,274],[-142,OUTER])
];

// Spatial buckets keep wheel contacts and metre-by-metre GPS searches cheap.
const cells=new Map(), pieces=[];
const key=(x,z)=>x*128+z;
for(const {points} of streets) for(let i=1;i<points.length;i++) {
  const p=points[i-1],q=points[i], dx=q.x-p.x,dz=q.z-p.z;
  const piece={...p,dx,dz,inv:1/(dx*dx+dz*dz)};
  pieces.push(piece);
  for(let x=Math.floor((Math.min(p.x,q.x)-12)/16);x<=Math.floor((Math.max(p.x,q.x)+12)/16);x++)
    for(let z=Math.floor((Math.min(p.z,q.z)-12)/16);z<=Math.floor((Math.max(p.z,q.z)+12)/16);z++) {
      const id=key(x,z);
      if(!cells.has(id)) cells.set(id,[]);
      cells.get(id).push(piece);
    }
}
export function localDistance(x,z) {
  const near=cells.get(key(Math.floor(x/16),Math.floor(z/16)));
  if(!near) return Infinity;
  let best=Infinity;
  for(const p of near) {
    const a=x-p.x,b=z-p.z,t=Math.max(0,Math.min(1,(a*p.dx+b*p.dz)*p.inv));
    best=Math.min(best,(a-t*p.dx)**2+(b-t*p.dz)**2);
  }
  return Math.sqrt(best);
}
// Trim lots to the clear side of a bend. Keep the largest usable frontage.
export function fitPlot(x,z,X,Z,margin=LOCAL_SIDE+1) {
  let left=X,right=x,top=Z,bottom=z;
  for(const p of pieces) {
    const l=p.x+Math.min(0,p.dx)-margin,r=p.x+Math.max(0,p.dx)+margin;
    const t=p.z+Math.min(0,p.dz)-margin,b=p.z+Math.max(0,p.dz)+margin;
    if(l>=X || r<=x || t>=Z || b<=z) continue;
    left=Math.min(left,l);right=Math.max(right,r);
    top=Math.min(top,t);bottom=Math.max(bottom,b);
  }
  const area=([a,b,c,d])=>(c-a)*(d-b);
  return [[x,z,left,Z],[right,z,X,Z],[x,z,X,top],[x,bottom,X,Z]]
    .sort((a,b)=>area(b)-area(a))[0];
}
// A small crown over the plaza slabs, flush at each junction.
export const streetHeight=(x,z)=>.048*Math.max(0,Math.min(1,(roadDistance(x,z)-HALF)/4));
// Map both street widths to the same kerb and pavement thresholds. Keep
// roadDistance for the simulated traffic network and its pedestrian AI.
export function streetDistance(x,z) {
  const d=localDistance(x,z)-LOCAL_HALF;
  return Math.min(roadDistance(x,z), HALF + (d<=0 ? d : d*(SIDE-HALF)/(LOCAL_SIDE-LOCAL_HALF)));
}
export function junctionDistance(a,b) {
  return Math.min(Math.max(a,b),Math.max(Math.abs(a-RING),b),Math.max(Math.abs(b-RING),a),
    Math.max(Math.abs(a-OUTER),b),Math.max(Math.abs(b-OUTER),a));
}
// Return a matched passenger and stopping position. Keep clear of the
// four new crossings and use the straight parts of the loop for longer trips.
export function kerbPoint(k,side,d) {
  // A passenger needs a stretch of kerb, away from side street mouths.
  const ring=d>=RING-20;
  let u=ring ? 28+(d-RING+20)*2.2 : d;
  const at=offset=>ring ? rot(k,u,RING+side*offset) : rot(k,side*offset,u);
  if(localDistance(...at(HALF+1.1))<LOCAL_SIDE+1) u+=15;
  const [x,z]=at(HALF+1.1), [rx,rz]=at(5.25);
  return {x,z,rx,rz};
}
export function chart(ctx,dark,detail=false) {
  function trace(points) {
    ctx.beginPath();
    for(const [x,z] of points) ctx.lineTo(x,z);
    ctx.closePath();
  }
  ctx.save();
  ctx.lineJoin='round';
  ctx.fillStyle=dark?'#132b39':'#64b8c7';ctx.fillRect(-600,-600,1200,1200);
  trace(coast);
  if(detail) {
    // Bands of shallow water around the sea wall.
    for(const [w,ink] of [[68,'#79c5ce'],[38,'#91d4d6'],[17,'#b2e5df'],[5,'#faf4dc']]) {
      ctx.lineWidth=w;ctx.strokeStyle=ink;ctx.stroke();
    }
  }
  ctx.fillStyle=dark?'#263639':'#eae6d7';ctx.fill();
  ctx.clip();
  if(detail) {
    ctx.lineWidth=22;ctx.strokeStyle='#d3c7ad';ctx.stroke();
    ctx.lineWidth=18;ctx.strokeStyle='#f6f0df';ctx.stroke();
  }
  function roads(edge) {
    ctx.strokeStyle=edge?'#c9bb9f':dark?'#576570':'#fffef6';
    ctx.lineWidth=2*HALF+edge;
    trace(loop);ctx.stroke();trace(outerLoop);ctx.stroke();
    ctx.beginPath();ctx.moveTo(-QUAY,0);ctx.lineTo(QUAY,0);
    ctx.moveTo(0,-QUAY);ctx.lineTo(0,QUAY);ctx.stroke();
    ctx.lineWidth=2*LOCAL_HALF+edge;
    ctx.beginPath();
    for(const street of streets) {
      ctx.moveTo(street.points[0].x,street.points[0].z);
      for(const p of street.points) ctx.lineTo(p.x,p.z);
    }
    ctx.stroke();
  }
  if(detail) roads(2.6);
  roads(0);
  for(const {x,z} of parks) {
    ctx.fillStyle=dark?'#305947':'#9ac888';ctx.fillRect(x-34,z-34,68,68);
    ctx.fillStyle=dark?'#637e70':'#f7eccb';ctx.fillRect(x-34,z-2,68,4);ctx.fillRect(x-2,z-34,4,68);
    if(detail) {
      ctx.lineWidth=3;ctx.strokeStyle='#f7eccb';
      ctx.beginPath();ctx.arc(x,z,17,0,2*Math.PI);ctx.stroke();
    }
  }
  const shades=['#dbcdb8','#d7c1aa','#dec6b3','#d0c9bb','#d2c7b2'];
  ctx.fillStyle=dark?'#35474a':'#d5c9b5';
  for(const [x,z,X,Z] of WALLS) {
    if(Math.max(Math.abs(x),Math.abs(z),Math.abs(X),Math.abs(Z))>QUAY) continue;
    if(detail) {
      ctx.fillStyle='#bbaf9a';
      ctx.fillRect(x+.9,z+1.6,X-x,Z-z);
      ctx.fillStyle=shades[Math.abs(Math.round(x+z))%shades.length];
    }
    ctx.fillRect(x,z,X-x,Z-z);
  }
  ctx.restore();
}
