import { useSlot, forget, load } from '../src/gameplay/player/save.js';
import assert from 'node:assert/strict';
import { cars, seed, WALLS } from '../tests/headless.mjs';
import { models, makeField, tick, recover } from '../src/race/field.js';
import { challenges, advance } from '../src/race/objectives.js';
import { award, reward, resetRewards, pendingCash, collect } from '../src/race/rewards.js';

// Fixture walls are for the old city and cross the new Chapel Run.
WALLS.length=0;
const dt=1/60;
function start(spec,vehicle='sedan') {
  seed(17);
  cars.length=0;
  return makeField(spec.course,models.find(m=>m[0]===vehicle),1,0,spec);
}
function drive(r) {
  const {course,challenge:q,me}=r, {s,car:c}=me;
  const bend=course.turn(s);
  let goal=0, speed=Math.min(24,Math.sqrt(Math.abs(5/bend.k)+Math.max(0,bend.distance-5)*9)),hand=false;
  switch(q.spec.id) {
    case 'speed':speed=44;break;
    case 'slalom':goal=-3.4*Math.cos((s+6-38)*Math.PI/46);speed=13;break;
    case 'stop':speed=Math.min(24,Math.sqrt(Math.max(0,(211-s)*10)));hand=s>206 && c.v<2;break;
    case 'pass':goal=c.type==='bike' ? -4.95 : 5.75;speed=Math.min(speed,22);break;
    case 'slide': {
      const phase=s%43;
      if(c.v>=9 && phase<17) return {gas:true,hand:true,turn:phase<8?1:-1};
      speed=17;
      break;
    }
  }
  const p=course.at(s+6,goal);
  const d=Math.atan2(p.z-c.cz,p.x-c.cx)-c.h;
  const angle=Math.atan2(Math.sin(d),Math.cos(d));
  return {gas:!hand && c.v<speed,back:!hand && c.v>speed+.4,hand,turn:Math.max(-1,Math.min(1,angle*3))};
}
for(const model of ['sedan','bike']) for(const spec of challenges) {
  const r=start(spec,model);
  assert.equal(r.field.length,spec.traffic?10:1);
  assert.equal(r.me.car.type,model);
  r.paused=true;tick(r,dt,{turn:0});assert.equal(r.countdown,3);r.paused=false;
  for(let i=0;i<9000 && !r.complete;i++) tick(r,dt,drive(r));
  const q=r.challenge;
  assert(r.complete && q.won,model+' '+spec.name+' failed at '+r.elapsed+' / '+q.limit);
  assert(r.elapsed<=q.limit+.001);
  if(spec.id==='express') assert.equal(q.limit,spec.seconds+80);
  const done=r.elapsed;
  tick(r,dt,drive(r));
  assert.equal(r.elapsed,done);
  console.log(model,spec.name,r.elapsed.toFixed(2)+' s',q.reason);
}

const [speed,box,slalom,passes,slide,express]=challenges;
for(const spec of challenges) {
  const r=start(spec);
  for(let i=0;i<7000 && !r.complete;i++) tick(r,dt,{turn:0});
  assert(r.complete && !r.challenge.won,spec.id+' should expire');
  award(r);
  assert.equal(pendingCash(),0);
}
const hit={h:0};
function cross(r,gate,side=0) {
  r.me.s=gate.s+.1;
  r.me.side=side;
  advance(r,dt,gate.s-.1,hit);
}
{
  const r=start(speed);
  r.me.car.v=25;
  cross(r,speed.gates[0]);
  assert(r.complete && !r.challenge.won);
}
{
  const r=start(box);
  r.countdown=0;
  r.me.s=209;
  r.challenge.peak=100;
  recover(r);
  assert(r.me.s<0 && !r.challenge.peak);
}
{
  const r=start(slalom);
  r.me.car.v=16;
  cross(r,slalom.gates[0],-3.5);
  cross(r,slalom.gates[0],-3.5);
  assert.equal(r.challenge.score,1);
  cross(r,slalom.gates[1],-3.5);
  cross(r,slalom.gates[2],3.5);
  assert(r.complete && !r.challenge.won);
}
{
  const r=start(passes);
  let o=r.field[1];
  const approach=(delta,collided=false)=>{
    r.me.s=o.s+delta;
    advance(r,dt,r.me.s-.2,{...hit,collided});
  };
  approach(-6); approach(0,true); approach(6);
  assert.equal(r.challenge.score,0);
  approach(-6); approach(0); approach(6);
  assert.equal(r.challenge.score,0,'cannot re-pass a counted or missed car');
  o=r.field[2];
  approach(-6); approach(0); approach(6);
  assert.equal(r.challenge.score,1);
  approach(-6); approach(0); approach(6);
  assert.equal(r.challenge.score,1);
}
{
  const r=start(slide);
  Object.assign(r.me.car,{v:17,vx:17,vz:0});
  advance(r,dt,-6,hit);
  r.me.car.vz=7;
  advance(r,dt,-6,null);
  advance(r,dt,-4,hit);
  assert.equal(r.challenge.score,0,'straight, off-course and backwards should not count');
}
{
  const r=start(express);
  r.me.car.v=20;
  cross(r,express.gates[0],7.5);
  assert(r.complete && !r.challenge.won);
}

// Collection before creating a garage, immediate payouts afterwards.
function win() {
  const r=start(speed);
  for(let i=0;i<1500 && !r.complete;i++) tick(r,dt,{turn:0,gas:true});
  assert(r.challenge.won);
  award(r);
  award(r);
  return r;
}
resetRewards();
localStorage.removeItem('crossroads-save-1');
const won=win();
assert.equal(pendingCash(),speed.cash);
assert.equal(localStorage.getItem('crossroads-save-1'),null);
const player={money:60,saves:0,save(){this.saves++;}};
collect(player);collect(player);
assert.equal(player.money,60+speed.cash);
assert.equal(player.saves,1);
assert.equal(pendingCash(),0);
assert.equal(reward(speed,'sedan').best,won.elapsed);
assert.equal(reward(speed,'bike').cash,speed.cash);
const data={money:121,bag:['tea'],type:'hatch',jobs:2,cars:{hatch:{paint:48,hurt:.18,fuel:11}},done:{post:4}};
localStorage.setItem('crossroads-save-1',JSON.stringify(data));
const again=win();
assert(!again.challenge.receipt.pb);
assert.equal(again.challenge.receipt.cash,Math.ceil(speed.cash/3));
assert.deepEqual(JSON.parse(localStorage.getItem('crossroads-save-1')),{...data,money:121+Math.ceil(speed.cash/3)});
useSlot(2);
assert.equal(reward(speed,'sedan').best,undefined);
localStorage.setItem('crossroads-save-2',JSON.stringify({...data,money:77}));
win();
assert.equal(load(2).money,77+speed.cash);
assert.equal(load(1).money,121+Math.ceil(speed.cash/3));
forget(2);
assert.equal(reward(speed,'sedan').best,undefined);
win();
assert.equal(pendingCash(),speed.cash);
useSlot(1);
assert.equal(pendingCash(),0);
assert.equal(reward(speed,'sedan').best,won.elapsed);
resetRewards();
assert.equal(reward(speed,'sedan').best,undefined);
console.log('Timeout, invalid progress, resets, payouts, personal bests and save preservation passed');
