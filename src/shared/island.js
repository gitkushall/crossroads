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
// Two minor streets per half of each axis, terminating at the inner ring.
export const STREETS=[42,86], LOCAL_HALF=4, LOCAL_SIDE=6;
export const streetLines=[-STREETS[1],-STREETS[0],...STREETS];
export const streetNames=[
  ['Mill Row','King St','Chapel St','Elm Row'],
  ['Dock St','York St','Bell St','Ivy Lane']
];
export function lineDistance(v) {
  const d=Math.abs(v);
  return Math.min(Math.abs(d-STREETS[0]),Math.abs(d-STREETS[1]));
}
export function localDistance(x,z) {
  return Math.max(Math.abs(x),Math.abs(z))>RING ? Infinity : Math.min(lineDistance(x),lineDistance(z));
}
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
  const clear=v=>{
    const centre=STREETS.find(d=>Math.abs(v-d)<LOCAL_SIDE+1);
    return centre===undefined ? v : centre+LOCAL_SIDE+1;
  };
  const at=offset=>d<RING-20 ? rot(k,side*offset,clear(d)) :
    rot(k,clear(28+(d-RING+20)*2.2),RING+side*offset);
  const [x,z]=at(HALF+1.1), [rx,rz]=at(5.25);
  return {x,z,rx,rz};
}
export function chart(ctx,dark) {
  function trace(points) {
    ctx.beginPath();
    for(const [x,z] of points) ctx.lineTo(x,z);
    ctx.closePath();
  }
  ctx.fillStyle=dark?'#132b39':'#81c5d8';ctx.fillRect(-600,-600,1200,1200);
  trace(coast);ctx.fillStyle=dark?'#263639':'#c9debe';ctx.fill();
  ctx.save();ctx.clip();
  ctx.strokeStyle=dark?'#576570':'#fffdf5';ctx.lineWidth=14;
  trace(loop);ctx.stroke();trace(outerLoop);ctx.stroke();
  ctx.beginPath();ctx.moveTo(-QUAY,0);ctx.lineTo(QUAY,0);
  ctx.moveTo(0,-QUAY);ctx.lineTo(0,QUAY);ctx.stroke();
  ctx.lineWidth=2*LOCAL_HALF;
  ctx.beginPath();
  for(const d of streetLines) {
    ctx.moveTo(-RING,d);ctx.lineTo(RING,d);
    ctx.moveTo(d,-RING);ctx.lineTo(d,RING);
  }
  ctx.stroke();
  for(const {x,z} of parks) {
    ctx.fillStyle=dark?'#305947':'#92c989';ctx.fillRect(x-34,z-34,68,68);
    ctx.fillStyle=dark?'#637e70':'#e8e3c7';ctx.fillRect(x-34,z-2,68,4);ctx.fillRect(x-2,z-34,4,68);
  }
  ctx.fillStyle=dark?'#35474a':'#e2dfd3';
  for(const [x,z,X,Z] of WALLS) {
    if(Math.max(Math.abs(x),Math.abs(z),Math.abs(X),Math.abs(Z))<=QUAY)
      ctx.fillRect(x,z,X-x,Z-z);
  }
  ctx.restore();
}
