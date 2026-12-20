// Repeat the same camera path through the central junction with seeded traffic.
// GAME=http://127.0.0.1:5187/ node checks/intersection.mjs
import assert from 'node:assert/strict';
import {open} from '../tests/browser.mjs';

const phone=process.env.PHONE==='1';
const {browser,page,errors}=await open({phone,width:phone?844:1280,height:phone?390:720});
try {
  await page.waitForSelector('#load',{state:'detached'});
  await page.click('#watch');
  await page.evaluate(()=>{
    const {state}=__game, {cars,sky3}=__sim;
    // Freeze the other actors for a comparable rendering workload across builds.
    state.speed=0;
    sky3.hour=13;
    sky3.rain=sky3.wantRain=0;
    const who=cars.find(c=>c.type==='sedan' && c.s<c.path.stopS);
    Object.assign(who,{cx:-2,cz:45,h:-Math.PI/2});
    state.ride={role:'car',who,inside:true,yaw:0,pitch:0,idle:9,fov:64,h:who.h,swap:false};
  });
  await page.waitForTimeout(2000);
  for(const inside of [true,false]) {
    const result=await page.evaluate(async inside=>{
      const {renderer,scene,cars,peds}=__sim, {ride}=__game.state;
      ride.inside=inside;
      const render=renderer.render, samples=[];
      let calls=0,triangles=0,cpu=0,prev;
      renderer.render=function(s,c){
        const start=performance.now();
        render.call(this,s,c);
        if(s===scene) {
          calls+=this.info.render.calls;
          triangles+=this.info.render.triangles;
          cpu+=performance.now()-start;
        }
      };
      try {
        for(let i=-20;i<120;i++){
          ride.who.cz=36-Math.max(0,i)*.45;
          const now=await new Promise(requestAnimationFrame);
          if(i>=0) samples.push({ms:now-prev,cpu,calls,triangles});
          prev=now;
          calls=triangles=cpu=0;
        }
      } finally { renderer.render=render; }
      const avg=k=>+(samples.reduce((n,s)=>n+s[k],0)/samples.length).toFixed(2);
      samples.sort((a,b)=>a.ms-b.ms);
      return {inside,cars:cars.length,peds:peds.length,ms:avg('ms'),p95:samples[113].ms.toFixed(1),
        renderMs:avg('cpu'),calls:avg('calls'),triangles:avg('triangles'),endZ:__game.camera.position.z};
    },inside);
    console.log(result);
    assert(result.calls>0 && result.endZ<0);
  }
  // Resume traffic on a real path. Exercise switching cameras while the
  // rear mirror and the wet-road pass both use the scene.
  const live=await page.evaluate(async()=>{
    const {state}=__game, {cars,sky3,renderer}=__sim;
    const who=cars.filter(c=>c!==state.ride.who && c.type==='sedan' && c.v>1 && c.s<c.path.stopS)
      .sort((a,b)=>Math.hypot(a.cx,a.cz)-Math.hypot(b.cx,b.cz))[0];
    const start=[who.cx,who.cz];
    Object.assign(state.ride,{who,inside:true,h:who.h});
    state.speed=1;
    Object.assign(sky3,{hour:22,rain:1,wantRain:1});
    const frame=renderer.info.render.frame;
    for(let i=0;i<90;i++) {
      if(i===30 || i===60) state.ride.inside=!state.ride.inside;
      await new Promise(requestAnimationFrame);
      if(renderer.getRenderTarget() || __sim.scene.scale.y!==1 || !renderer.shadowMap.autoUpdate)
        throw Error('Leaked mirror state');
      for(const c of cars) {
        const det=c.m.grp.children[1], ext=det?.userData.exterior;
        if(ext && c.path && c!==state.ride.who && !c.cockpit && !ext.pane.visible)
          throw Error('Traffic window still hidden');
      }
    }
    return {frames:renderer.info.render.frame-frame,moved:Math.hypot(start[0]-who.cx,start[1]-who.cz)};
  });
  console.log('Rain at night',live);
  assert(live.moved>0 && live.frames>90);
  assert.deepEqual(errors,[]);
} finally {await browser.close();}
