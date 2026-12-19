// node checks/neighbourhoods.mjs
import assert from 'node:assert/strict';
import { state, cars, peds, WALLS, seed } from '../tests/headless.mjs';
import { neighbourhoodTrips } from '../src/neighbourhoods.js';
import { streets, localDistance, roadDistance, streetDistance } from '../src/shared/island.js';
import { HALF, CURB_HEIGHT } from '../src/shared/layout.js';
import { walkingSurface, ground } from '../src/shared/ground.js';
import { stepSignal } from '../src/gameplay/traffic/signals.js';
import { stepCars } from '../src/gameplay/traffic/sim.js';
import { stepPeds } from '../src/gameplay/people/walking.js';
import { routeTo } from '../src/graphics/view/directions.js';
import { post, postsNear } from '../src/shared/solids.js';

// The headless fixture has rectangular stand-ins for a different city.
WALLS.length=0;
seed(31);
for(const street of streets) {
  const {at,len,name}=street;
  for(const d of [0,len]) {
    const {x,z}=at(d);
    assert(roadDistance(x,z)<.01,name+' must connect at both ends');
  }
  for(let d=14;d<len-14;d+=.5) {
    const {x,z}=at(d);
    assert(localDistance(x,z)<.01);
    assert(ground(x,z)<.05);
    for(const side of [-5,5]) {
      const p=at(d,side);
      assert.equal(walkingSurface({...p,size:1}),CURB_HEIGHT,name+' pavement');
    }
  }
  const a=at(16),b=at(len-16);
  const line=routeTo(b.x,b.z,true).path(a.x,a.z);
  assert(line.length>len/2 && line.every(([x,z])=>localDistance(x,z)<4),name+' GPS');
}
state.race={};
neighbourhoodTrips();
assert.equal(cars.length+peds.length,0);
state.race=null;
neighbourhoodTrips();
assert.equal(cars.length,streets.length);
assert.equal(peds.length,2*streets.length);
const grid=cars.slice(), walkers=peds.map(p=>({p,x:p.x,z:p.z}));
for(const street of streets) {
  assert(grid.some(c=>c.local.street===street));
  assert.equal(walkers.filter(({p})=>p.street===street).length,2);
}
// Disable new trips and let the original cars drive through both types of exit.
state.trafficMul=state.crowdMul=0;
const dt=1/30;
for(let i=0;i<35/dt;i++) {
  const positions=cars.map(c=>[c,c.cx,c.cz]);
  neighbourhoodTrips();
  stepSignal(dt);
  stepCars(dt);
  stepPeds(dt);
  state.blinkT+=dt;
  for(const [c,x,z] of positions) {
    assert(Math.hypot(c.cx-x,c.cz-z)<1,'teleport on joining traffic');
    if(c.local) assert(streetDistance(c.cx,c.cz)<HALF,'driver off the road');
  }
}
for(const c of grid) assert(!c.local,'failed to rejoin traffic');
for(const {p,x,z} of walkers) {
  assert(Math.hypot(p.x-x,p.z-z)>22,p.street.name+' walker stuck');
  assert(localDistance(p.x,p.z)>4,p.street.name+' walker off pavement');
}
console.log('All six streets connect, route, carry traffic and support moving pedestrians.');

// A driver should stop for someone in the lane, then move when they clear it.
cars.length=peds.length=0;
state.race={};
neighbourhoodTrips();
state.race=null;
state.trafficMul=1;
neighbourhoodTrips();
state.trafficMul=0;
const car=cars[0], obstacle={vx:0,vz:0};
const stop=car.s+21;
car.path.at(stop,obstacle);
peds.push(obstacle);
function advance(seconds) {
  for(let i=0;i<seconds/dt;i++) {
    neighbourhoodTrips();
    stepCars(dt);
    state.blinkT+=dt;
  }
}
advance(7);
assert(car.s<stop && car.v<.2,'failed to wait for a pedestrian');
peds.length=0;
advance(5);
assert(car.s>stop,'failed to resume after a pedestrian cleared the road');
console.log('Driver stopped and resumed on a curved street.');

// The same destination must work from a near start, a long detour and
// a return trip, even if the player's starting cell isn't traversable.
for(const driving of [true,false]) {
  const route=routeTo(0,0,driving);
  const near=route.path(0,7);
  for(const start of [[-270,120],[372,360],[21,-60]]) {
    const path=route.path(...start);
    assert.deepEqual(path[0],start);
    assert.deepEqual(path.at(-1),route.end);
    for(let i=2;i<path.length;i++)
      assert(Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1])<=Math.SQRT2);
  }
  assert.deepEqual(route.path(0,7),near);
}
const count=postsNear(-.2,0).length;
post(.1,-.1,.15);
assert.equal(postsNear(-.2,0).length,count+1,'new pole in adjacent cell must be visible');
assert(!postsNear(-5,0).some(p=>p.x===.1 && p.z===-.1));
console.log('GPS rerouting and new obstacle visibility passed.');
