// Feed local trips to the same paths, traffic physics and walking AI as the
// avenues. This module chooses destinations; the simulation moves everyone.
import { streets, RING, OUTER, junctions } from './shared/island.js';
import { cars, peds, state } from './shared/state.js';
import { ARM, LANES, rnd, pick } from './shared/layout.js';
import { Path, PATHS } from './gameplay/traffic/paths.js';
import { RINGS, joinRing } from './gameplay/traffic/coast.js';
import { spawnCar, place } from './gameplay/traffic/sim.js';
import { person } from './gameplay/player/playerWalk.js';

const curb=LANES[1], lane=1.9, radius=5.25, reach=curb+radius;
const point=(p,along,side)=>[p.x+along*Math.cos(p.h)-side*Math.sin(p.h),
  p.z+along*Math.sin(p.h)+side*Math.cos(p.h)];

// Match an outgoing right turn to the existing kerb lane. Use the middle
// revolution of each loop so the projection has a run-up on both sides.
function destination(exit) {
  const [x,z]=point(exit,-curb,12);
  for(const [i,r] of [RING,OUTER].entries()) for(const dir of [1,-1]) {
    if(Math.abs(Math.max(Math.abs(x),Math.abs(z))-r)>8) continue;
    const path=RINGS[i][dir===1?0:1][1];
    const hit=path.project(x,z,path.Q*3.5,path.Q*7.5,{});
    if(hit && hit.d<.2) return {path,s:hit.s,ring:i,dir};
  }
  for(const [k,{S1:path}] of PATHS.entries()) {
    const hit=path.project(x,z,0,path.len,{});
    if(hit && hit.d<.2) return {path,s:hit.s,k};
  }
  throw new Error('Missing traffic connection at '+x+', '+z);
}

function trip(street,reverse) {
  const {len}=street;
  const at=(s,side=0)=>{
    if(!reverse) return street.at(s,side);
    const p=street.at(len-s,-side);
    return {...p,h:p.h+Math.PI};
  };
  const start=at(0), end=at(len);
  const points=[point(start,curb,32)];
  for(let i=0;i<=16;i++) {
    const t=i*Math.PI/32;
    points.push(point(start,reach-radius*Math.cos(t),lane+radius*(1-Math.sin(t))));
  }
  for(let s=reach+1;s<len-reach-.25;s++) {
    const {x,z}=at(s,lane);
    points.push([x,z]);
  }
  for(let i=0;i<=16;i++) {
    const t=i*Math.PI/32;
    points.push(point(end,-reach+radius*Math.sin(t),lane+radius*(1-Math.cos(t))));
  }
  points.push(point(end,-curb,23));
  const path=Object.assign(new Path(points),{route:'S',stopS:-1,boxS:-1,outS:Infinity});
  const join=path.len-11;
  return {street,start,end,at,path,join,to:destination(end)};
}
const routes=streets.flatMap(s=>[trip(s,false),trip(s,true)]);

function enter(c,route,s) {
  Object.assign(c,{on:'local',local:route,k:-9,ring:null,route:'S',want:'S',counted:true,
    path:route.path,s,stopDec:null,committed:false,cruise:c.v0,v0:7.6,next:null,turn:null});
}
function merge(c) {
  const {to,join}=c.local;
  Object.assign(c,{path:to.path,s:to.s+c.s-join,local:null,v0:c.cruise,blinker:0,asked:-1});
  if(to.ring!=null) joinRing(c,to.ring,to.dir,1);
  else Object.assign(c,{on:null,k:to.k,counted:c.s>to.path.stopS,lcCool:5});
}
function giveWay(c) {
  const {start,end,join}=c.local;
  const left=join-c.s;
  if(left<=0) { merge(c); return; }
  c.blinker=c.s<38 || left<36 ? 1 : 0;
  c.v0=7.6;
  // The ordinary traffic scan checks people on the avenues. Watch the
  // projected lane here as well, so a driver can brake on a bend.
  for(const p of peds) {
    if(Math.abs(c.fx-p.x)>28 || Math.abs(c.fz-p.z)>28) continue;
    for(const t of [0,.7,1.4]) {
      const ahead=c.path.project(p.x+p.vx*t,p.z+p.vz*t,c.s,c.s+26,{});
      if(ahead && ahead.d<c.W/2+.6)
        c.v0=Math.min(c.v0,Math.max(.05,Math.sqrt(3.2*Math.max(0,ahead.s-c.s-3))));
    }
  }
  if(c.s>42 && left>44) return;
  const entering=c.s<42, mouth=entering?start:end;
  // Yield to people walking across the side street and to through traffic
  // before the car noses out. Already committed cars clear the crossing.
  const stop=entering?27-c.s:left-16;
  if(stop<-.6) return;
  const waiting=peds.some(p=>{
    const x=p.x+p.vx*1.2-mouth.x,z=p.z+p.vz*1.2-mouth.z;
    const across=x*Math.cos(mouth.h)+z*Math.sin(mouth.h);
    return (entering?across:-across)>6 && Math.hypot(x,z)<10.5;
  });
  const busy=!entering && cars.some(o=>{
    if(o===c) return false;
    const dx=o.cx-end.x, dz=o.cz-end.z;
    const d=dx*Math.cos(end.h)+dz*Math.sin(end.h);
    const along=dz*Math.cos(end.h)-dx*Math.sin(end.h);
    return Math.abs(d+curb)<2 && along<lane+o.L/2+5 && along>lane-o.L/2-4-Math.max(0,o.v)*2;
  });
  if(busy || waiting) c.v0=Math.min(c.v0,Math.max(.05,Math.sqrt(3.2*Math.max(0,stop))));
}

function turnIn(route) {
  const {start}=route, a=Math.cos(start.h), b=Math.sin(start.h);
  for(const c of cars) {
    if(c.free || c.frozen || c.on && c.on!=='ring' || c.lane!==1 || c.lcU<1 ||
      c.L>5.5 || c.want!=='S' || c.v>14.5 || c.v<1) continue;
    const dx=c.fx-start.x,dz=c.fz-start.z, along=dz*a-dx*b;
    if(along<20 || along>31 || Math.abs(dx*a+dz*b-curb)>.18 || Math.sin(c.h-start.h)>-.98) continue;
    enter(c,route,32-along);
    return true;
  }
}

// Continue along the pavement of the receiving road, including curved
// corners, to the next signal where the existing walking network takes over.
// A passer-by can round the corner without crossing the carriageway.
function passerBy(route) {
  const {x,z}=route.at(8.6,5.5);
  return peds.find(p=>!p.move && !p.player && !p.shop && !p.crossing && !p.waiting &&
    !p.wp[p.i]?.visit && Math.hypot(p.x-x,p.z-z)<1.2);
}
function walk(route,s,walker) {
  const wp=[], offset=rnd(4.7,5.15);
  for(let d=s;d<route.street.len-10;d+=4) {
    const {x,z}=route.at(d,offset);
    wp.push({x,z,open:true,visit:true,tol:.8,local:route});
  }
  const {path,s:join}=route.to;
  let node;
  for(let d=join-7;d<path.len;d+=4) {
    const p={}; path.at(d,p);
    const [x,z]=point(p,0,8.6-curb);
    wp.push({x,z,open:true});
    const j=junctions.findIndex(([a,b])=>Math.max(Math.abs(a-x),Math.abs(b-z))<22);
    if(j<0) continue;
    const dx=x-junctions[j][0],dz=z-junctions[j][1];
    node={j,sx:Math.sign(dx),sz:Math.sign(dz),on:Math.abs(dx)>Math.abs(dz)?'x':'z'};
    break;
  }
  if(walker) {
    Object.assign(walker,{wp,i:0,node,street:route.street});
    return;
  }
  const {x,z}=wp[0];
  if(peds.some(p=>Math.hypot(p.x-x,p.z-z)<1)) return;
  const h=Math.atan2(wp[1].z-z,wp[1].x-x);
  person({wp,i:1,node,street:route.street,speed:rnd(1.1,1.55),size:rnd(.92,1.08)},x,z,h);
}

function localCar(route,s) {
  const p={};
  route.path.at(s,p);
  if(cars.some(c=>Math.hypot(c.cx-p.x,c.cz-p.z)<14) ||
    peds.some(o=>Math.hypot(o.x-p.x,o.z-p.z)<2.5)) return;
  const c=spawnCar(0,ARM*2-20,'S',pick(['sedan','hatch','taxi']));
  if(!c) return;
  c.lane=1;
  enter(c,route,s);
  c.path.at(c.s-c.L/2,p);
  Object.assign(c,{cx:p.x,cz:p.z,h:p.h,v:5});
  place(c);
}
const districts=streets.map((street,i)=>({
  street, pair:routes.slice(2*i,2*i+2), emptySince:0
}));
const distance=p=>Math.hypot(p.x-state.ears.x,p.z-state.ears.z);
let previous=-Infinity, seeded=false;
export function neighbourhoodTrips() {
  if(state.race) {seeded=false;previous=-Infinity;return;}
  if(!state.speed || seeded && state.blinkT-previous<.12) return;
  previous=state.blinkT;
  const fresh=!seeded;
  seeded=true;
  for(const c of cars) if(c.local && !c.free) giveWay(c);
  for(const [i,district] of districts.entries()) {
    const {street,pair}=district;
    const active=cars.some(c=>c.local?.street===street && !c.free);
    if(fresh || active) district.emptySince=state.blinkT;
    if(state.trafficMul>0 && !active) {
      if(fresh) {
        const route=pair[i%2];
        localCar(route,route.path.len*rnd(.37,.64));
      } else if(!pair.some(turnIn) && cars.length<190 &&
        state.blinkT-district.emptySince>(26+i*2)/state.trafficMul) {
        // A quiet district can go several minutes without a passing driver.
        // Only replenish it well away from the camera and the junction.
        const route=pair.find(r=>distance(r.at(32))>145);
        if(route) localCar(route,48);
        district.emptySince=state.blinkT;
      }
    }
    if(state.crowdMul<=0) continue;
    const target=state.crowdMul<.75 ? 1 : 2;
    let n=0;
    for(const route of pair) if(peds.some(p=>p.wp[p.i]?.local===route)) n++;
    for(let j=0;n<target && j<2;j++) {
      const route=pair[(j+i)%2];
      if(peds.some(p=>p.wp[p.i]?.local===route)) continue;
      const s=fresh ? street.len*(j ? .26 : .46) : 12;
      const walker=!fresh && passerBy(route);
      if(fresh || walker || distance(route.at(s))>95) {
        walk(route,s,walker);
        n++;
      }
    }
  }
}
export function startNeighbourhoods() {
  function check() { neighbourhoodTrips(); requestAnimationFrame(check); }
  check();
}
