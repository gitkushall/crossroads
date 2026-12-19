import { useSlot, forget, load } from '../src/gameplay/player/save.js';
import assert from 'node:assert/strict';
import { cars, seed, WALLS, state } from '../tests/headless.mjs';
import { models, makeField, tick, recover } from '../src/race/field.js';
import { mission, challenges, levels } from '../src/race/missions.js';
import { advance } from '../src/race/objectives.js';
import { award, reward, resetRewards, pendingCash, collect, hasPaint } from '../src/race/rewards.js';

// Fixture walls in the old headless city cross the current streets.
WALLS.length=0;
const dt=1/60;
function start(spec,vehicle='sedan') {
  seed(17);
  cars.length=0;
  state.grip=spec.rain ? .8 : 1;
  return makeField(spec.course,models.find(m=>m[0]===vehicle),1,0,spec);
}
function drive(r) {
  const {course,challenge:q,me}=r, {s,car:c}=me, {spec}=q;
  const bend=course.turn(s), bike=c.type==='bike', gate=spec.gates[q.next];
  const cap=Math.sqrt(Math.abs(4.7/bend.k)*state.grip+Math.max(0,bend.distance-6)*8.6*state.grip);
  let goal=0, speed=Math.min(24,cap), hand=false;
  const next=gate.s-s;
  switch(spec.id) {
    case 'speed':
      speed=Math.min(spec.rain?32.6:34,cap);
      if(next<120) goal=gate.side;
      break;
    case 'slalom': {
      const prev=spec.gates[q.next-1];
      if(prev && gate.s-prev.s<75) {
        const t=Math.min(1,Math.max(0,(s+6-prev.s)/(gate.s-prev.s)));
        goal=prev.side+(gate.side-prev.side)*(.5-.5*Math.cos(t*Math.PI));
      } else if(next<52) goal=gate.side;
      speed=Math.min(spec.tier===3?11:14,cap);
      break;
    }
    case 'stop':
      if(next<119) goal=gate.side;
      speed=Math.min(cap,25,Math.sqrt(Math.max(0,(next+.5*gate.depth)*(spec.rain?10.5:11))));
      hand=q.inBox && c.v<2.5;
      break;
    case 'pass': {
      // Steer between the changing gaps as traffic rounds the bends.
      const nearby=r.field.filter(o=>!o.player && Math.abs(o.s-s)<46);
      for(const car of nearby) {
        const weight=.5+.5*Math.cos(Math.PI*(s-car.s)/46);
        goal-=Math.sign(car.side)*weight*(Math.abs(car.side)>3 ? .55 : 1.9);
      }
      speed=Math.min(cap,spec.rain?22:23);
      break;
    }
    case 'slide': {
      const phase=s%(bike?31:36);
      const slide=bike ? (spec.rain?6.8:5.1) : (spec.rain?9:8);
      if(bend.distance>45 && c.v>=12 && phase<slide && Math.abs(me.side)<2.8)
        return {gas:true,hand:true,turn:phase<slide*.64?1:-1};
      speed=Math.min(16.5,cap);
      break;
    }
    case 'express':
      if(next<55 && bend.distance>0) goal=gate.side;
      break;
  }
  const p=course.at(s+6,goal), d=Math.atan2(p.z-c.cz,p.x-c.cx)-c.h;
  const angle=Math.atan2(Math.sin(d),Math.cos(d));
  return {gas:!hand && c.v<speed,back:!hand && c.v>speed+.4,hand,turn:Math.max(-1,Math.min(1,angle*3))};
}

// Run each level with regular vehicle controls, including reduced wet grip.
// Pass 5 as the argument to test a rotated course with opposite turns.
const variant=Number(process.argv[2]||0);
useSlot(1);
resetRewards();
for(const model of ['sedan','bike']) for(const task of challenges) {
  let previous=0;
  for(const [tier,level] of levels.entries()) {
    const spec=mission(task,tier,variant), r=start(spec,model);
    const tag=model+' '+task.name+' '+level;
    assert(spec.distance>=1000 && spec.distance>previous,tag);
    previous=spec.distance;
    assert(spec.gold<spec.silver && spec.silver<spec.deadline);
    assert(reward(task,model,tier).unlocked);
    if(tier<3) assert(!reward(task,model,tier+1).unlocked);
    assert.equal(r.field.length,(spec.traffic?.length||0)+1);
    assert.equal(r.me.car.type,model);
    r.paused=true;tick(r,dt,{turn:0});assert.equal(r.countdown,3);r.paused=false;
    for(let i=0;i<23000 && !r.complete;i++) tick(r,dt,drive(r));
    const q=r.challenge;
    assert(r.complete && q.won,tag+' failed at '+r.elapsed+' / '+q.limit+' — '+q.reason);
    assert(r.elapsed>50 && r.elapsed<=q.limit+.001,tag);
    assert.equal(q.limit,spec.deadline);
    if(task.id==='pass') assert.equal(q.score,spec.target);
    const done=r.elapsed, cash=pendingCash(), bonus=q.faults?0:Math.round(spec.cash*.2);
    tick(r,dt,{gas:true,turn:0});
    assert.equal(r.elapsed,done);
    award(r);award(r);
    assert.equal(pendingCash(),cash+spec.cash+bonus);
    const record=reward(task,model,tier);
    assert.equal(record.best,done);
    assert.equal(record.medal,!q.faults && done<=spec.gold?3:done<=spec.silver?2:1);
    if(record.medal===3) assert(hasPaint(model,tier+1));
    console.log(tag,done.toFixed(2)+' s',q.reason);
  }
}

resetRewards();
const specs=challenges.map(task=>mission(task));
const [speed,box,slalom,passes,slide,express]=specs;
{
  const r=start(slalom), gate=slalom.gates[0], c=r.me.car;
  r.countdown=0;
  r.me.s=gate.s-1;
  for(let s=r.me.s;s<=slalom.gates[1].s+1;s+=.6) {
    const p=r.course.at(s,13);
    Object.assign(c,{cx:p.x,cz:p.z,h:p.h});
    tick(r,dt,{turn:0});
  }
  assert(r.off>0 && r.off<2.5);
  const p=r.course.at(r.trackS,gate.side);
  Object.assign(c,{cx:p.x,cz:p.z,h:p.h,v:10,vx:10*Math.cos(p.h),vz:10*Math.sin(p.h)});
  tick(r,dt,{turn:0});
  assert.equal(r.challenge.score,0,'rejoining cannot earn skipped gates');
  assert.equal(r.challenge.missed,2);
  assert.equal(r.challenge.next,2,'next slalom gate stays ahead');
}
for(const spec of specs) {
  const r=start(spec);
  r.countdown=0;
  r.elapsed=spec.seconds;
  tick(r,dt,{turn:0});
  assert(r.complete && !r.challenge.won,spec.id+' should expire');
  award(r);
  assert.equal(pendingCash(),0);
}
const hit={h:0};
function cross(r,gate,side=gate.side) {
  r.me.s=gate.s+.1;
  r.me.side=side;
  advance(r,dt,gate.s-.1,hit);
}
{
  const r=start(speed), q=r.challenge;
  r.countdown=0;
  r.me.car.v=25;
  cross(r,speed.gates[0]);
  assert(!r.complete && q.score===1);
  r.me.car.v=10;
  cross(r,speed.gates[1]);
  assert(q.repeat);
  recover(r);
  assert(!q.repeat && q.next===1 && q.faults===1 && r.me.s<=speed.gates[1].s-170);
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
  cross(r,slalom.gates[0]);
  cross(r,slalom.gates[0]);
  assert.equal(r.challenge.score,1);
  for(let i=1;i<=slalom.misses+1;i++) cross(r,slalom.gates[i],7.4);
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
  assert.equal(r.challenge.score,0,'cannot re-pass a missed car');
  o=r.field[2];
  approach(-6); approach(0); approach(6);
  assert.equal(r.challenge.score,1);
  approach(-6); approach(0); approach(6);
  assert.equal(r.challenge.score,1);
}
{
  const r=start(slide);
  Object.assign(r.me.car,{v:17,vx:17,vz:0,h:0});
  advance(r,dt,-6,hit);
  r.me.car.vz=7;
  advance(r,dt,-6,null);
  advance(r,dt,-4,hit);
  assert.equal(r.challenge.score,0,'straight, off-course and backwards should not count');
  r.me.s=1;
  advance(r,dt,.8,hit);
  const points=r.challenge.score;
  assert(points>0);
  r.me.s=.8;
  advance(r,dt,.6,hit);
  assert.equal(r.challenge.score,points,'no farming the same road twice');
  r.challenge.score=slide.target;
  advance(r,dt,.7,hit);
  assert(!r.complete,'must also reach the finish');
}
{
  const r=start(express);
  r.me.car.v=20;
  cross(r,express.gates[0]);
  assert.equal(r.challenge.limit,express.seconds+express.bonus);
  cross(r,express.gates[1],7.5);
  assert(r.complete && !r.challenge.won);
}

// A player can win before choosing a first car. Later wins modify only money.
function win(elapsed,dirty=false) {
  const r=start(speed);
  r.elapsed=elapsed;
  r.challenge.faults=Number(dirty);
  r.me.car.v=34;
  for(const gate of speed.gates) cross(r,gate);
  assert(r.challenge.won);
  award(r);award(r);
  return r.challenge;
}
localStorage.removeItem('crossroads-save-1');
const won=win(speed.gold);
assert.equal(won.medal,3);
assert.equal(won.receipt.bonus,5);
assert(won.receipt.newPaint && hasPaint('sedan',1) && !hasPaint('bike',1));
assert.equal(pendingCash(),30);
assert.equal(localStorage.getItem('crossroads-save-1'),null);
const player={money:60,saves:0,save(){this.saves++;}};
collect(player);collect(player);
assert.equal(player.money,90);
assert.equal(player.saves,1);
assert.equal(pendingCash(),0);
assert.equal(reward(speed.task,'bike',0).cash,speed.cash);
const data={money:121,bag:['tea'],type:'hatch',jobs:2,cars:{hatch:{paint:48,hurt:.18,fuel:11}},done:{post:4}};
localStorage.setItem('crossroads-save-1',JSON.stringify(data));
const again=win(speed.gold,true);
assert.equal(again.medal,2);
assert(!again.receipt.pb && !again.receipt.newPaint);
assert.equal(again.receipt.cash,Math.ceil(speed.cash/3));
assert.equal(reward(speed.task,'sedan',0).medal,3);
assert.deepEqual(JSON.parse(localStorage.getItem('crossroads-save-1')),{...data,money:121+again.receipt.cash});
useSlot(2);
assert(!hasPaint('sedan',1));
assert.equal(reward(speed.task,'sedan',0).best,undefined);
localStorage.setItem('crossroads-save-2',JSON.stringify({...data,money:77}));
assert.equal(win(speed.deadline,true).medal,1);
assert.equal(load(2).money,77+speed.cash);
assert.equal(load(1).money,121+again.receipt.cash);
forget(2);
assert.equal(reward(speed.task,'sedan',0).best,undefined);
win(speed.gold);
assert.equal(pendingCash(),30);
useSlot(1);
assert.equal(pendingCash(),0);
assert.equal(reward(speed.task,'sedan',0).best,speed.gold);
resetRewards();
assert.equal(reward(speed.task,'sedan',0).best,undefined);
localStorage.setItem('crossroads-challenges-3',JSON.stringify({best:{'speed-sedan':5},pending:7}));
assert(reward(speed.task,'sedan',1,3).unlocked);
assert.equal(reward(speed.task,'sedan',0,3).best,undefined);
assert.equal(pendingCash(3),7);
console.log('Timeout, invalid progress, resets, unlocks, payouts, bests and save preservation passed');
