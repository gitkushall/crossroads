// Controlled third-person checks. Use an empty browser profile and an actual kerb.
import assert from 'node:assert/strict';
import { open, begin } from '../tests/browser.mjs';
const {browser,page,errors}=await open({width:1060,height:640});
try {
  await page.waitForSelector('#load',{state:'detached'});
  for (const selector of ['#enter-city','#roam','#play']) await page.click(selector);
  await page.waitForFunction(()=>__game.state.player?.mode==='drive');
  await page.waitForTimeout(1300);
  const snap=async name=>{
    await page.waitForTimeout(650);
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+name+'.jpg',quality:94});
  };
  for (const type of ['sedan','pickup','vortex','bike']) {
    await begin(page,type,0xab1831);
    await page.evaluate(()=>{
      const {me,car}=__game.state.player;
      Object.assign(car,{cx:36,cz:6.98,h:0,vx:0,vz:0,v:0});
      Object.assign(me,{x:36,z:10,h:-Math.PI/2,face:-Math.PI/2,vx:0,vz:0});
      Object.assign(__game.state.ride,{inside:false,look:-Math.PI/2,pitch:0});
      Object.assign(__sim.sky3,{hour:14,rain:0,wantRain:0});
    });
    await page.waitForTimeout(950);
    const aim=async (look,x,z,pitch=0)=>{
      await page.evaluate(([look,x,z,pitch])=>{
        const {me}=__game.state.player;
        Object.assign(me,{x,z,h:look,face:look,vx:0,vz:0});
        Object.assign(__game.state.ride,{inside:true,look,pitch});
      },[look,x,z,pitch]);
    };
    await aim(-Math.PI/2,36,10.7,-.18);
    await snap(type+'-side');
    const parked=await page.evaluate(()=>{
      const c=__game.state.player.car;
      const bases=name=>{
        const batch=__sim.scene.getObjectByName(name), a=batch.instanceMatrix.array;
        return Array.from({length:batch.count},(_,i)=>{
          const j=16*i;
          return a[j+13]-Math.hypot(a[j],a[j+1],a[j+2]);
        });
      };
      return {tyres:bases('Player tyres'),rims:bases('Player rims'),
        z:c.m.grp.position.z,height:c.m.grp.position.y-.08*(1-Math.cos(c.roll))};
    });
    const expected=type==='bike'?[]:[0,.15,0,.15];
    for(const bases of [parked.tyres,parked.rims]){
      assert.equal(bases.length,expected.length,type);
      bases.forEach((y,i)=>assert.ok(Math.abs(y-expected[i])<.002,type+' wheel '+i+' at '+y));
    }
    if(type==='bike') {
      assert.ok(Math.abs(parked.height)<.002,'Bike lifts before reaching kerb');
      assert.ok(parked.z+.091<7 && parked.z>=6.86,'Rear sidewall must clear kerb');
    }
    await aim(-.65,32.4,9.9,-.18);
    await snap(type+'-back');
    await page.evaluate(()=>{__sim.sky3.hour=23;});
    await snap(type+'-night');
    await aim(-2.5,39.6,9.9,-.18);
    await snap(type+'-front');
    assert.ok(await page.evaluate(()=>{
      const {parked,head,tail}=__game.state.player.car.m;
      return __sim.sky3.night>.25 && parked && !head.material.emissiveIntensity && !tail.material.emissiveIntensity;
    }),type+' parked lamps');
    console.log(type,'kerb and parked lamps OK');
  }
  await begin(page,'sedan',0xab1831,'street');
  await page.evaluate(()=>{__sim.sky3.hour=23; __game.state.ride.inside=true;});
  await snap('cockpit');
  const tail=await page.evaluate(()=>{
    const {car,mode}=__game.state.player;
    if(mode!=='drive'||car.m.parked||!car.m.head.material.emissiveIntensity) return null;
    return car.m.tail.material.emissiveIntensity;
  });
  assert.ok(tail>0,'Night driving lights');
  await page.keyboard.down('Space');
  await page.waitForFunction(before=>__game.state.player.car.m.tail.material.emissiveIntensity>before,tail,{timeout:5000});
  await page.keyboard.up('Space');
  await page.waitForFunction(before=>__game.state.player.car.m.tail.material.emissiveIntensity<=before,tail,{timeout:5000});
  console.log('Night driving and brake release OK');
  assert.deepEqual(errors,[]);
} finally {await browser.close();}
