import assert from 'node:assert/strict';
import {cars, state, WALLS, seed} from '../tests/headless.mjs';
import {models, makeField, tick, recover} from '../src/race/field.js';
import {circuits} from '../src/race/circuits.js';

WALLS.length=0;
const dt=1/60, brake={turn:0,back:true};
function setup(type,speed,grip=1) {
  seed(42);
  state.grip=grip;
  cars.length=0;
  const race=makeField(circuits[0],models.find(m=>m[0]===type),1,1);
  race.countdown=0;
  const {car:c}=race.me;
  const p=race.course.at(20);
  Object.assign(race.me,{s:20,side:0});
  Object.assign(c,{cx:p.x,cz:p.z,h:p.h,v:speed,vx:speed*Math.cos(p.h),vz:speed*Math.sin(p.h)});
  return race;
}
function stop(type,grip) {
  const r=setup(type,20,grip), c=r.me.car;
  let peak=0;
  for(let i=0;i<240;i++){
    tick(r,dt,brake);
    peak=Math.max(peak,r.me.s-20);
  }
  console.log(type,grip,'stop',peak.toFixed(2),'m, held speed',c.v.toFixed(2));
  assert(Math.abs(c.v)<.01 && Math.abs(r.me.s-20-peak)<.03);
  tick(r,dt,{turn:0});
  for(let i=0;i<40;i++) tick(r,dt,brake);
  assert(c.v<-.5,'release and press again to reverse');
  return peak;
}
for(const t of ['sedan','bike','bus','van']) {
  assert(stop(t,1)<stop(t,.8));
  const r=setup(t,0);
  for(let i=0;i<30;i++) {
    tick(r,dt,{gas:true,turn:0});
    assert(r.me.car.v>=0,'no rollback at launch');
  }
}

// A short tap at speed makes a smaller correction than a sustained turn.
for(const direction of [-1,1]) {
  const r=setup('sedan',28), c=r.me.car;
  for(let i=0;i<3;i++) tick(r,dt,{turn:direction});
  const tap=c.wheel*direction;
  assert(tap>0 && tap<.02);
  for(let i=0;i<15;i++) tick(r,dt,{turn:direction});
  assert(c.wheel*direction>.1);
  recover(r);
  assert.equal(r.steering,0);
  assert.equal(c.wheel,0);
}

// Strike a slower car off-centre. Its position and momentum must survive
// the transition from the contact solver back to the racing line.
const r=setup('sedan',18), rival=r.field.find(o=>!o.player), other=rival.car;
const s=20+(r.me.car.L+other.L)/2+.06;
const p=r.course.at(s,.4);
Object.assign(rival,{s,side:.4,lane:.4,delay:0});
Object.assign(other,{cx:p.x,cz:p.z,h:p.h,v:4});
tick(r,dt,{turn:0});
assert(r.me.car.bumps>0);
const impactSpeed=other.v;
assert(impactSpeed>5 && r.me.car.v<18);
const point=r.course.at(rival.s,rival.side);
assert(Math.hypot(point.x-other.cx,point.z-other.cz)<.01);
tick(r,dt,{turn:0});
assert(other.v>=impactSpeed-.2);
console.log('Steering, recovery and collision momentum passed');
