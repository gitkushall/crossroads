import assert from 'node:assert/strict';
import { settleBike } from '../src/graphics/cars/bikeClearance.js';
import { clearDistance } from '../src/graphics/view/clearance.js';
import { WALLS, PARKED, post } from '../src/shared/solids.js';

function fall(side) {
  const bike={rotation:{x:1.25*side},position:{x:0,y:0,z:0}};
  settleBike({cx:0,cz:0,h:0},bike);
  const roll=bike.rotation.x;
  const mirror=bike.position.z+1.12*Math.sin(roll)+side*.44*Math.cos(roll);
  return {mirror,roll};
}
const at=[0,1.35,0], eye={x:0,y:2.2,z:3.4};
assert.equal(clearDistance(at,eye),3.4);
for(const side of [-1,1]) {
  assert.equal(fall(side).roll,1.25*side);
  const face=.425*side;
  WALLS.push([-5,Math.min(face,side*5),5,Math.max(face,side*5)]);
  const {mirror,roll}=fall(side);
  assert(side*mirror<.425 && side*roll>.3);
  assert.equal(fall(-side).roll,-1.25*side);
  assert(clearDistance(at,{...eye,z:eye.z*side})<.425);
  assert.equal(clearDistance(at,{...eye,z:-eye.z*side}),3.4);
  WALLS.pop();
}
PARKED.push({cx:0,cz:1.7,L:4,W:2,h:0});
assert(fall(1).mirror<.7);
assert(clearDistance(at,eye)<.7);
PARKED.pop();
post(.53,1,.15);
assert(fall(1).mirror<.85);
assert(clearDistance([.53,1.35,0],{...eye,x:.53})<.85);
console.log('Both fall directions, wall, parked vehicle and pole clearance passed');
