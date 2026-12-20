import { objective, advance, breakChain } from './objectives.js';
import { ground } from '../shared/ground.js';
import { clamp } from '../shared/layout.js';
import { DRIVE } from '../gameplay/player/settings.js';
import { state } from '../shared/state.js';
import { gone } from '../gameplay/player/playerWalk.js';
import { drive, freeCar } from '../gameplay/player/playerCar.js';
import { bank } from '../gameplay/player/suspension.js';
import { bodyMotion, place } from '../gameplay/traffic/sim.js';

export const models=[
  ['sedan','Saloon',0xf05a23], ['hatch','Hatchback',0x1c6bcf], ['suv','SUV',0x14604c],
  ['pickup','Pickup',0xa41a24], ['van','Van',0xe7e5d9], ['taxi','Taxi',0xf2c200],
  ['bike','Bike',0xff421f], ['bus','Bus',0xc82133]
];
const names=['Ellis','Morgan','Kai','Riley','Remy','Sam','Alex','Casey','Noor','Harper','Ash','Charlie'];
const colours=[0x39bfc1,0xbb2653,0x174ed4,0xffd81f,0xe3ebe9,0x8142b2,0x108856,0x781c2b,0x212738,0xbbd526,0x207598,0xd97b35];
export const maxRivals=12, maxLaps=10;
const count=(n,max)=>clamp(Math.floor(Number(n)) || 1,1,max);

export function makeField(course,model,laps,rivals,spec=null) {
  const field=[], total=spec?1:count(rivals,maxRivals)+1;
  const bus=model[0]==='bus', bike=model[0]==='bike';
  const spacing=bike?1.4:course.narrow?1.65:2.45, slot=Math.min(3,total-1);
  const row=bus?13.7:bike?5.5:8;
  for(let i=0;i<total;i++) {
    const player=i===slot, [type,,colour]=player || bus || bike ? model : models[(i*3+Math.floor(i/2))%4];
    const s=-(bus?8:5)-row*Math.floor(i/2)-(i%2)*1.5, side=spec?0:(i%2?1:-1)*spacing;
    const p=course.at(s,side);
    const car=freeCar(type,player?colour:colours[i>slot?i-1:i],p.x,p.z,p.h);
    car.path=course;
    if(bus) car.raceNumber=player?1:(i>slot?i+1:i+2);
    const racer={car,player,s,side,lane:side,pace:.81+Math.random()*.18,delay:.25+Math.random()*.65,
      name:player?'You':names[i>slot?i-1:i],times:[],last:0,finish:null};
    if(player && !bike) car.cockpit=true;
    field.push(racer);
  }
  const me=field[slot];
  // A challenge has a single driver. Only the passing exercise adds
  // civilian traffic, moving with the road and never competing for rank.
  spec?.traffic?.forEach(({s,side,cruise},i)=>{
    const p=course.at(s,side);
    const car=freeCar(['hatch','sedan','taxi','van'][i%4],colours[i%colours.length],p.x,p.z,p.h);
    car.path=course;
    car.v=cruise;
    field.push({car,s,side,lane:side,delay:0,pace:1,finish:null,cruise:car.v});
  });
  return {challenge:spec?objective(spec):null,course,laps:count(laps,maxLaps),field,me,spacing,elapsed:0,countdown:3,paused:false,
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
  const bus=c.type==='bus', bike=c.type==='bike';
  const corner=Math.sqrt(state.grip*(bus?4.7:bike?7.6:6.8)*Math.max(4,radius-Math.sign(bend.k)*r.side));
  let target=Math.min(bus?24:bike?40:31,Math.sqrt(corner*corner+(bus?8:11)*state.grip*Math.max(0,bend.distance-(bus?7:3))))*r.pace;
  if(r.cruise) target=Math.min(target,r.cruise);
  let ahead=Infinity, leader;
  for(const o of field) {
    if(o.retired || o===r || (o.player && race.off)) continue;
    const d=gap(race,r,o);
    if(d<=0 || d>45 || d>=ahead) continue;
    const width=(c.W+o.car.W)/2+.38;
    if(Math.abs(o.side-r.side)<width || Math.abs(o.side-r.lane)<width) {
      ahead=d;
      leader=o;
    }
  }
  if(leader) {
    const v=Math.max(0,leader.car.v);
    if(!r.cruise && ahead<(bus?35:23) && v<target && Math.abs(r.lane-r.side)<.1 && (bend.distance>18 || v<.5) &&
      field.every(o=>o.retired || o===r || Math.abs(gap(race,r,o))>(c.L+(c.v<2 ? 1.2 : 10)) ||
        (Math.abs(o.side+r.lane)>c.W+.35 && Math.abs(o.lane+r.lane)>c.W+.35))) r.lane*=-1;
    const room=ahead-(c.L+leader.car.L)/2-1.4;
    target=Math.min(target,Math.max(0,v+(room-c.v*.42)*.9));
    if(room<0) target=0;
  }
  const h0=c.h, v0=c.v;
  c.v=Math.max(0,v0+clamp(target-v0,-9*state.grip*dt,(bus?2.6:bike?6.6:4.2)*r.pace*dt));
  if(leader) c.v=Math.min(c.v,Math.max(0,(ahead-(c.L+leader.car.L)/2-.4)/dt));
  const shift=clamp(r.lane-r.side,-dt*1.75,dt*1.75)*Math.min(1,(c.v+1.8)/5);
  const slide=r.slide||0;
  const limit=Math.max(spacing,Math.abs(r.lane))+1.2;
  r.side=clamp(r.side+shift+slide*dt,-limit,limit);
  r.slide=slide*Math.exp(-4*state.grip*dt);
  r.s+=c.v*dt/(1-p.k*r.side);
  const q=course.at(r.s,r.side);
  c.cx=q.x; c.cz=q.z; c.y=ground(c.cx,c.cz);
  const heading=q.h+Math.atan2(shift,Math.max(.04,c.v*dt));
  c.h+=Math.atan2(Math.sin(heading-c.h),Math.cos(heading-c.h))*Math.min(1,dt*18);
  c.twist=(c.twist||0)*Math.exp(-6*dt);
  c.h+=c.twist*dt;
  c.vx=c.v*Math.cos(c.h)-r.slide*Math.sin(q.h);
  c.vz=c.v*Math.sin(c.h)+r.slide*Math.cos(q.h);
  c.a=(c.v-v0)/dt; c.brk=c.a<-.8;
  bodyMotion(c,dt,h0);
  if(bike) bank(c,h0,dt);
  place(c);
}

// The collision solver moves both cars. Carry the other driver's displacement
// and impulse into its path follower instead of snapping it back next tick.
function syncContact(course,r) {
  const c=r.car, p=course.at(r.s,r.side);
  if(c.cx===p.x && c.cz===p.z) return;
  const hit=course.project(r.s,c.cx,c.cz,true);
  if(!hit) return;
  r.s=hit.s;
  r.side=hit.side;
  const cos=Math.cos(hit.h), sin=Math.sin(hit.h);
  c.v=Math.max(0,c.vx*cos+c.vz*sin);
  r.slide=clamp(c.vz*cos-c.vx*sin,-6,6);
}

function raceDrive(c,dt,controls) {
  const bike=c.type==='bike', bus=c.type==='bus';
  if(!bike && !bus) return drive(c,dt,controls);
  const h=c.h, v=c.v;
  // Keep the game's collision, traction and braking code. Adjust the power
  // delivered at the wheel and steering lock for the two new wheelbases.
  if(controls.gas && !controls.hand && !controls.back && v>=0) {
    const thrust=(bike?7.4:2.75)*Math.max(0,1-(v/(bike?46:26))**1.5);
    const pedal=Math.min(1,(c.gasPedal||0)+DRIVE.gasSpeed*dt);
    const boost=(thrust-DRIVE.engine*Math.max(0,1-(v/DRIVE.topSpeed)**1.5))*dt*pedal;
    c.vx+=Math.cos(h)*boost; c.vz+=Math.sin(h)*boost;
  }
  drive(c,dt,{...controls,turn:controls.turn*(bike ? .64 : 1.52)});
  if(bike) bank(c,h,dt);
}

export function recover(race) {
  if(race.countdown>0 || race.complete || race.paused) return;
  const {me,field,course}=race;
  // Always recover behind the last valid point and outside another car.
  let s=me.s;
  const q=race.challenge;
  if(q) {
    q.faults++;
    breakChain(q);
    const gate=q.spec.gates[q.next];
    const repeat=q.repeat;
    if(q.spec.id==='stop' || q.spec.id==='speed') {
      // No instant braking by resetting in the scoring zone. Leave enough
      // road to reach the target again without losing completed gates.
      s=Math.min(s,gate.s-170);
      Object.assign(q,{peak:0,hold:0,inBox:false,repeat:false});
    }
    q.flash=repeat?'Missed · Try again':'Reset';
    q.until=race.elapsed+1.65;
  }
  while(field.some(r=>!r.retired && r!==me && Math.abs(gap(race,{s},r))<(me.car.L+r.car.L)/2+1.5)) s-=me.car.L+1.5;
  const p=course.at(s), c=me.car;
  Object.assign(c,{cx:p.x,cz:p.z,h:p.h,v:0,vx:0,vz:0,a:0,wheel:0,steer:0,twist:0,pull:0,
    pitch:0,roll:0,bank:0,pv:0,rv:0,gasPedal:0,brakePedal:0,y:0,tilt:0});
  place(c);
  me.s=s; me.side=me.lane=0;
  race.brakeHold=false;
  race.steering=0;
  race.off=0; race.wrong=false; race.trackS=null;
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
  const previous=me.s, bumps=c.bumps;
  // One continuous brake press stops the car. A fresh press can reverse.
  race.brakeHold=!!controls.back && (race.brakeHold || c.v>.1 || !!race.challenge?.inBox);
  const stopped=race.brakeHold && c.v<=.5;
  // Feather the start of a digital steering input at speed. Keep full lock
  // for tight corners, and let the wheel straighten immediately on release.
  const turn=controls.turn||0;
  const ramp=clamp((Math.abs(c.v)-10)/18,0,1)*.16;
  const prior=race.steering||0;
  race.steering=!turn || !ramp || controls.hand || turn*prior<0 ? turn :
    prior+clamp(turn-prior,-dt/ramp,dt/ramp);
  const steer=Math.abs(turn)===1 ? race.steering*Math.abs(race.steering) : turn;
  raceDrive(c,dt,{gas:controls.gas && !controls.back,back:controls.back && !stopped,
    hand:controls.hand || stopped,turn:steer});
  for(const r of field) {
    if(r===me || r.retired || Math.abs(r.car.cx-c.cx)>13 || Math.abs(r.car.cz-c.cz)>13) continue;
    syncContact(course,r);
  }
  c.brk=c.braking;
  // Keep visible crash dents, but never strand the player with a dead engine.
  c.hurt=0; c.pull=0;
  // Follow the car along the shoulder even during the countdown. Otherwise
  // travelling a few metres forward makes rejoining look like a shortcut.
  const sample=course.project(race.trackS??me.s,c.cx,c.cz,true);
  const hit=sample && !sample.shoulder ? sample : null;
  // Only keep a separate cursor while race progress is frozen. A gate
  // passed out there wasn't crossed at the speed or position on re-entry.
  const gate=race.challenge?.spec.gates[race.challenge.next];
  if(hit && gate && previous<gate.s && race.trackS>=gate.s) hit.missedGate=true;
  if(sample) race.trackS=sample.off?sample.s:null;
  if(sample && !sample.off) {
    me.s=sample.s; me.side=me.lane=sample.side;
    race.wrong=Math.cos(sample.h-c.h)<-.35;
    race.off=0;
  } else {
    race.off+=dt;
    if(race.off>=2.5) recover(race);
  }
  if(race.challenge) {
    if(hit) hit.collided=c.bumps!==bumps;
    else if(c.bumps!==bumps) race.challenge.faults++;
    advance(race,dt,previous,hit);
    if(race.challenge.repeat) recover(race);
    return;
  }
  for(const r of field) {
    const line=(r.times.length+1)*course.len;
    if(r.finish!==null || r.s<line || (r===me && !hit)) continue;
    const time=race.elapsed-clamp((r.s-line)/Math.max(.1,r.car.v),0,dt);
    r.times.push(time-r.last); r.last=time;
    if(r.times.length===race.laps) r.finish=time;
  }
  race.rank=1+field.filter(r=>order(r,me)<0).length;
  race.complete=me.finish!==null;
}
