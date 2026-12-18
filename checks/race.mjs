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
for(const course of circuits) {
  seed(5);
  cars.length=0;
  const race=makeField(course,models[0],1,99);
  assert.equal(race.field.length,13);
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
  for(let i=0;i<12000 && race.field.some(r=>!r.player && !r.finish);i++) tick(race,dt,stopped);
  assert(race.field.every(r=>r.player || r.finish>0),'blocked field on '+course.name);
  assert.equal(race.rank,13);
  assert.equal(race.me.times.length,0);
  assert(!race.complete);
  recover(race);
  assert(race.me.s<=start+.1);
  console.log('Full grid and course continuity passed:',course.name);
}

// Steer towards a short look-ahead point, braking before turns. No writes
// to the player's position, laps, clock, or progress during the race.
seed(5);
for(const course of circuits) {
  cars.length=0;
  const r=makeField(course,models[0],course===circuits[0]?2:1,5);
  for(let i=0;i<18000&&!r.complete;i++) {
    const {s,car:c}=r.me;
    const p=course.at(s+5), bend=course.turn(s);
    const d=Math.atan2(p.z-c.cz,p.x-c.cx)-c.h;
    const angle=Math.atan2(Math.sin(d),Math.cos(d));
    const speed=Math.min(24,Math.sqrt(Math.abs(5/bend.k)+Math.max(0,bend.distance-5)*9));
    tick(r,dt,{gas:c.v<speed,back:c.v>speed+1,turn:Math.max(-1,Math.min(1,angle*3))});
  }
  assert(r.complete,course.name+' could not finish');
  assert.equal(r.me.times.length,r.laps);
  assert(Math.abs(r.me.times.reduce((a,b)=>a+b,0)-r.me.finish)<1e-6);
  assert.equal([...r.field].sort(order)[r.rank-1],r.me);
  console.log(course.name,r.laps,'lap(s) in',r.me.finish.toFixed(2),'seconds');
}
