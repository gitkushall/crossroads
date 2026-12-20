// Exercise the actual key bindings and vehicle physics without scenery.
import assert from 'node:assert/strict';
import { state, cars, peds, WALLS, input } from '../tests/headless.mjs';
import { drive, freeCar } from '../src/gameplay/player/playerCar.js';

WALLS.length=cars.length=peds.length=0;
for(const type of ['hatch','bike']) for(const dir of [-1,1]) {
  cars.length=0;
  const c=freeCar(type,0,100,100,0);
  state.player={car:c,mode:'drive'};
  const press=side=>input.test.press(side===1?'signR':'signL');
  function step(turn,frames=1) {
    for(let i=0;i<frames;i++) drive(c,1/60,{turn});
  }
  press(dir);
  step(dir,35); step(0,60);
  assert.equal(c.sign,dir,'steering while stopped');
  press(-dir);
  assert.equal(c.sign,-dir,'switch direction');
  press(-dir);
  assert.equal(c.sign,0,'manual cancellation');
  press(dir);
  c.vx=c.v=7;
  step(-dir,12); step(0,35);
  assert.equal(c.sign,dir,'opposite steering correction');
  const start=c.h;
  step(dir,15); step(0,40);
  assert.equal(c.sign,dir,'partial turn');
  for(let i=0;i<180 && (c.h-start)*dir<1.35;i++) {
    step(dir);
    assert.equal(c.sign,dir,'while turning');
  }
  assert((c.h-start)*dir>=1.35,'turn reached the exit');
  step(0,18);
  assert.equal(c.sign,dir,'briefly releasing steering');
  step(0,70);
  assert.equal(c.sign,0,'automatic cancellation on straightening');
  console.log(type,dir<0?'left':'right','passed');
}
