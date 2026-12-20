import assert from 'node:assert/strict';
import {state,game,start,WALLS} from '../tests/headless.mjs';
import {dent,mend,power} from '../src/gameplay/player/damage.js';
import {load,backup,restoreBackup,forget} from '../src/gameplay/player/save.js';
import {garageMenu} from '../src/gameplay/player/garage.js';
import {drive} from '../src/gameplay/player/playerCar.js';

for(const type of ['bike','hatch','kestrel','vortex']) {
  const c={type,h:0};
  mend(c);
  const hit=speed=>dent(c,1,.5,-1,0,speed);
  hit(3);
  assert.equal(c.hurt,0);
  assert.equal(c.dents.length,0);
  for(let i=1;i<=6;i++) {
    state.blinkT+=1;
    hit(9);
    state.blinkT+=.05;
    hit(24);
    hit(33);
    assert(Math.abs(c.hurt-Math.min(1,i*.18))<1e-6);
    if(i<=2) assert.equal(power(c),1);
    if(i<6) assert(power(c)>0);
  }
  assert.equal(power(c),0);
  mend(c);
  assert.equal(power(c),1);
  assert.equal(c.pull,0);
  hit(24);
  assert.equal(c.hurt,.18);
}
console.log('Low speed, repeated contacts, six major hits and repair passed');
start();
const player=game.play('hatch',0x8e1717);
const buy=name=>{
  const item=garageMenu(player,()=>{},()=>{}).find(([label])=>label.startsWith(name));
  assert(item,name);
  item[2]();
};
player.money=6100;
buy('Buy: Vortex');
assert.equal(player.money,1300);
buy('Buy: Kestrel');
assert.equal(player.money,50);
buy('Your Vortex');
assert.equal(player.money,50);
assert.equal(player.car.type,'vortex');
game.quit();
const file=backup();
forget();
assert(restoreBackup(file));
assert(load().cars.vortex && load().cars.kestrel && load().cars.hatch);
console.log('Mechanic, free swap and backup round-trip passed');
WALLS.length=0;
for(const type of ['kestrel','vortex']) {
  const P=game.play(type,1);
  const c=P.car;
  assert.equal(c.type,type);
  Object.assign(c,{cx:75,cz:0,h:0});
  for(let i=0;i<240;i++) drive(c,1/60,{gas:1,turn:0});
  assert(c.v>12 && Number.isFinite(c.cz),JSON.stringify([c.cx,c.cz,c.v,c.hurt]));
  console.log(type,'after 4 seconds',Math.round(c.v*3.6),'km/h');
  game.quit();
}
