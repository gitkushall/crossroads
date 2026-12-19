// node checks/race.mjs — use the same free-car physics as the browser.
import assert from 'node:assert/strict';
import { cars, seed, WALLS } from '../tests/headless.mjs';
import { circuits } from '../src/race/circuits.js';
import { models, makeField, tick, order, recover } from '../src/race/field.js';
import { streetDistance } from '../src/shared/island.js';
import { HALF } from '../src/shared/layout.js';

// The headless fixture predates Chapel Run and puts solid buildings across it.
WALLS.length=0;
const stopped={turn:0,hand:true}, dt=1/60;
const classes=['sedan','bike','bus'].map(key=>models.find(model=>model[0]===key));
const speeds=[];
for(const model of classes) {
  cars.length=0;
  const race=makeField(circuits[0],model,1,1);
  for(let i=0;i<300;i++) tick(race,dt,{turn:0,gas:true});
  speeds.push(race.me.car.v);
  for(let i=0;i<20;i++) tick(race,dt,{turn:1});
  if(model[0]==='bike') assert(race.me.car.roll>.1,'rider should lean into a right turn');
  recover(race);
  assert.equal(race.me.car.roll,0);
}
assert(speeds[1]>speeds[0] && speeds[0]>speeds[2],'bike, car and bus acceleration');

for(const model of classes) for(const course of circuits) {
  seed(5);
  cars.length=0;
  const race=makeField(course,model,1,99);
  assert.equal(race.field.length,13);
  assert.equal(race.me.car.type,model[0]);
  for(const a of race.field) for(const b of race.field) if(a!==b) {
    if(model[0]!=='sedan') assert.equal(a.car.type,model[0]);
    if(a.side===b.side) assert(Math.abs(a.s-b.s)>(a.car.L+b.car.L)/2+1);
    else assert(Math.abs(a.side-b.side)>(a.car.W+b.car.W)/2+.5);
  }
  assert.equal(new Set(race.field.map(r=>r.name)).size,13);
  for(let s=0;s<course.len;s+=.5) for(const side of [-race.spacing,0,race.spacing]) {
    const {x,z}=course.at(s,side);
    assert(streetDistance(x,z)<HALF,course.name+' left the road at '+s);
    const hit=course.project(s-.5,x,z);
    assert(hit && Math.abs(hit.s-s)<.05);
  }
  const far=course.at(course.len/2);
  assert.equal(course.project(0,far.x,far.z),null);
  const back=course.at(-1);
  assert(course.project(0,back.x,back.z).s<0);
  const start=race.me.s;
  for(let i=0;i<150;i++) tick(race,dt,{gas:true,turn:0});
  assert.equal(race.me.s,start);
  race.paused=true;
  const left=race.countdown;
  tick(race,dt,stopped);
  assert.equal(race.countdown,left);
  race.paused=false;
  for(let i=0;i<20000 && race.field.some(r=>!r.player && !r.finish);i++) tick(race,dt,stopped);
  assert(race.field.every(r=>r.player || r.finish>0),'blocked field on '+course.name);
  assert.equal(race.rank,13);
  assert.equal(race.me.times.length,0);
  assert(!race.complete);
  recover(race);
  assert(race.me.s<=start+.1);
  console.log('Full grid and course continuity passed:',model[1],course.name);
}

// Steer towards a short look-ahead point, braking before turns. No writes
// to the player's position, laps, clock, or progress during the race.
seed(5);
for(const model of classes) for(const course of circuits) {
  cars.length=0;
  const r=makeField(course,model,course===circuits[0]?2:1,5);
  for(let i=0;i<18000&&!r.complete;i++) {
    const {s,car:c}=r.me;
    const p=course.at(s+5), bend=course.turn(s);
    const d=Math.atan2(p.z-c.cz,p.x-c.cx)-c.h;
    const angle=Math.atan2(Math.sin(d),Math.cos(d));
    const speed=Math.min(24,Math.sqrt(Math.abs(5/bend.k)+Math.max(0,bend.distance-5)*9));
    tick(r,dt,{gas:c.v<speed,back:c.v>speed+1,turn:Math.max(-1,Math.min(1,angle*3))});
  }
  assert(r.field.every(o=>Number.isFinite(o.car.cx+o.car.cz+o.car.roll)));
  assert(r.complete,model[1]+' '+course.name+' could not finish');
  assert.equal(r.me.times.length,r.laps);
  assert(Math.abs(r.me.times.reduce((a,b)=>a+b,0)-r.me.finish)<1e-6);
  assert.equal([...r.field].sort(order)[r.rank-1],r.me);
  console.log(model[1],course.name,r.laps,'lap(s) in',r.me.finish.toFixed(2),'seconds');
}
