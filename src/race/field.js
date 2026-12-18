import { clamp } from '../shared/layout.js';
import { state } from '../shared/state.js';
import { gone } from '../gameplay/player/playerWalk.js';
import { drive, freeCar } from '../gameplay/player/playerCar.js';
import { bodyMotion, place } from '../gameplay/traffic/sim.js';

export const models=[
  ['sedan','Saloon',0xf05a23], ['hatch','Hatchback',0x1c6bcf], ['suv','SUV',0x14604c],
  ['pickup','Pickup',0xa41a24], ['van','Van',0xe7e5d9], ['taxi','Taxi',0xf2c200]
];
const names=['Ellis','Morgan','Kai','Riley','Remy','Sam','Alex','Casey','Noor','Harper','Ash','Charlie'];
const colours=[0x39bfc1,0xbb2653,0x174ed4,0xffd81f,0xe3ebe9,0x8142b2,0x108856,0x781c2b,0x212738,0xbbd526,0x207598,0xd97b35];
export const maxRivals=12, maxLaps=10;
const count=(n,max)=>clamp(Math.floor(Number(n)) || 1,1,max);

export function makeField(course,model,laps,rivals) {
  const field=[], total=count(rivals,maxRivals)+1;
  const spacing=course.narrow?1.65:2.45, slot=Math.min(3,total-1);
  for(let i=0;i<total;i++) {
    const player=i===slot, [type,,colour]=player ? model : models[(i*3+Math.floor(i/2))%4];
    const s=-5-8*Math.floor(i/2)-(i%2)*1.5, side=(i%2?1:-1)*spacing;
    const p=course.at(s,side);
    const car=freeCar(type,player?colour:colours[i>slot?i-1:i],p.x,p.z,p.h);
    car.path=course;
    const racer={car,player,s,side,lane:side,pace:.81+Math.random()*.18,delay:.25+Math.random()*.65,
      name:player?'You':names[i>slot?i-1:i],times:[],last:0,finish:null};
    if(player) car.cockpit=true;
    field.push(racer);
  }
  const me=field[slot];
  return {course,laps:count(laps,maxLaps),field,me,spacing,elapsed:0,countdown:3,paused:false,
    off:0,wrong:false,rank:slot+1,complete:false};
}

const gap=(race,r,o)=>{
  const len=race.course.len;
  return o.s-r.s-Math.round((o.s-r.s)/len)*len;
};
function rival(race,r,dt) {
  if(r.retired || race.elapsed<r.delay) return;
  // Clear finishers after their run-out, away from the player's view.
  if(r.finish!==null && r.s>race.laps*race.course.len+90 && Math.abs(gap(race,r,race.me))>85) {
    gone(r.car);
    r.retired=true;
    return;
  }
  const {course,field,spacing}=race, c=r.car, p=course.at(r.s);
  const bend=course.turn(r.s), radius=Math.abs(1/bend.k);
  // Brake to a lateral grip limit before each bend. Offset paths have a
  // different radius, so a metre of travel is not a metre of race progress.
  const corner=Math.sqrt(6.8*Math.max(4,radius-Math.sign(bend.k)*r.side));
  let target=Math.min(31,Math.sqrt(corner*corner+11*Math.max(0,bend.distance-3)))*r.pace;
  let ahead=Infinity, leader;
  for(const o of field) {
    if(o.retired || o===r || (o.player && race.off)) continue;
    const d=gap(race,r,o);
    if(d<=0 || d>45 || d>=ahead) continue;
    if(Math.abs(o.side-r.side)<2.35 || Math.abs(o.side-r.lane)<2.35) {
      ahead=d;
      leader=o;
    }
  }
  if(leader) {
    const v=Math.max(0,leader.car.v);
    if(ahead<23 && v<target && Math.abs(r.lane-r.side)<.1 && (bend.distance>18 || v<.5) &&
      field.every(o=>o.retired || o===r || Math.abs(gap(race,r,o))>(c.v<2 ? 6.8 : 15) ||
        (Math.abs(o.side+r.lane)>2.4 && Math.abs(o.lane+r.lane)>2.4))) r.lane*=-1;
    const room=ahead-(c.L+leader.car.L)/2-1.4;
    target=Math.min(target,Math.max(0,v+(room-c.v*.42)*.9));
    if(room<0) target=0;
  }
  const h0=c.h, v0=c.v;
  c.v=Math.max(0,v0+clamp(target-v0,-9*dt,4.2*r.pace*dt));
  if(leader) c.v=Math.min(c.v,Math.max(0,(ahead-5.3)/dt));
  const shift=clamp(r.lane-r.side,-dt*1.75,dt*1.75)*Math.min(1,(c.v+1.8)/5);
  r.side=clamp(r.side+shift,-spacing,spacing);
  r.s+=c.v*dt/(1-p.k*r.side);
  const q=course.at(r.s,r.side);
  c.cx=q.x; c.cz=q.z;
  const heading=q.h+Math.atan2(shift,Math.max(.04,c.v*dt));
  c.h+=Math.atan2(Math.sin(heading-c.h),Math.cos(heading-c.h))*Math.min(1,dt*18);
  c.vx=c.v*Math.cos(c.h); c.vz=c.v*Math.sin(c.h);
  c.a=(c.v-v0)/dt; c.brk=c.a<-.8;
  bodyMotion(c,dt,h0); place(c);
}

export function recover(race) {
  if(race.countdown>0 || race.complete || race.paused) return;
  const {me,field,course}=race;
  // Always recover behind the last valid point and outside another car.
  let s=me.s;
  while(field.some(r=>!r.retired && r!==me && Math.abs(gap(race,{s},r))<6)) s-=6;
  const p=course.at(s), c=me.car;
  Object.assign(c,{cx:p.x,cz:p.z,h:p.h,v:0,vx:0,vz:0,a:0,wheel:0,steer:0,twist:0,pull:0,
    pitch:0,roll:0,gasPedal:0,brakePedal:0,y:0,tilt:0});
  place(c);
  me.s=s; me.side=me.lane=0;
  race.off=0; race.wrong=false;
  if(state.ride) Object.assign(state.ride,{h:c.h,hv:0,yaw:0,pitch:0});
}

export function order(a,b) {
  if(a.finish!==null || b.finish!==null) return (a.finish??Infinity)-(b.finish??Infinity);
  return b.s-a.s;
}
export function tick(race,dt,controls) {
  if(race.paused || race.complete) return;
  if(race.countdown>0) {
    race.countdown=Math.max(0,race.countdown-dt);
    return;
  }
  race.elapsed+=dt;
  state.blinkT+=dt;
  while(state.impacts.length && state.blinkT-state.impacts[0].t>4) state.impacts.shift();
  const {course,field,me}=race, c=me.car;
  for(const r of field) if(r!==me) rival(race,r,dt);
  drive(c,dt,controls);
  c.brk=c.braking;
  // Keep visible crash dents, but never strand the player with a dead engine.
  c.hurt=0; c.pull=0;
  const hit=course.project(me.s,c.cx,c.cz);
  if(hit) {
    me.s=hit.s; me.side=me.lane=hit.side;
    race.wrong=Math.cos(hit.h-c.h)<-.35;
    race.off=0;
  } else {
    race.off+=dt;
    if(race.off>=2.5) recover(race);
  }
  for(const r of field) {
    const line=(r.times.length+1)*course.len;
    if(r.finish!==null || r.s<line) continue;
    const time=race.elapsed-clamp((r.s-line)/Math.max(.1,r.car.v),0,dt);
    r.times.push(time-r.last); r.last=time;
    if(r.times.length===race.laps) r.finish=time;
  }
  race.rank=1+field.filter(r=>order(r,me)<0).length;
  race.complete=me.finish!==null;
}
