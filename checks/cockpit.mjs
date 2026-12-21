import assert from 'node:assert/strict';
import { open, begin } from '../tests/browser.mjs';

const {browser,page,errors}=await open({width:1200,height:720});
try {
  page.on('console',m=>{if(m.text().includes('Shader Error')) errors.push(m.text());});
  await page.waitForSelector('#load',{state:'detached'});
  for(const selector of ['#enter-city','#roam','#play']) await page.click(selector);
  await page.waitForFunction(()=>__game.state.player?.mode==='drive');
  for(const type of ['hatch','sedan','suv','pickup','van','taxi','kestrel','vortex']){
    await begin(page,type,0x9c2022,'street');
    const view=async (name,yaw=0,pitch=0,hour=14)=>{
      await page.evaluate(([yaw,pitch,hour])=>{
        Object.assign(__sim.sky3,{hour,wantRain:0,rain:0});
        Object.assign(__game.state.ride,{inside:true,yaw,pitch,idle:0});
      },[yaw,pitch,hour]);
      await page.waitForFunction(t=>__game.state.view.from==='driver' && __game.state.hidden?.type===t,type);
      await page.waitForTimeout(700);
      assert.ok(await page.evaluate(()=>__game.camera.matrixWorld.elements.every(Number.isFinite)));
      if(process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+type+name+'.jpg',quality:94});
    };
    await view('');
    if(type==='hatch'||type==='sedan') {
      await view('-left',-.55,-.08);
      await view('-dash',.17,-.49);
      await view('-night',0,0,23);
    }
    if(type==='sedan') await view('-grip',0,-.42);
    if(type==='vortex'){
      await page.setViewportSize({width:844,height:390});
      await view('-wide');
      await page.evaluate(()=>Object.assign(__sim.sky3,{rain:1,wantRain:1}));
    }
    if(type==='sedan'||type==='vortex'){
      for(const [key,sign] of [['a',-1],['d',1]]){
        await page.evaluate(()=>Object.assign(__game.state.ride,{pitch:-.42,idle:0}));
        await page.keyboard.down(key);
        await page.waitForFunction(sign=>__game.state.player.car.steer*sign>.32,sign,{timeout:5000});
        await page.waitForTimeout(300);
        const tilt=await page.evaluate(()=>{
          const g=__game.state.player.car.m.grp;
          const wheel=g.getObjectByName('Steering wheel');
          const arms=['left','right'].map(side=>g.getObjectByName('Forearm '+side));
          const wrists=arms.map((o,i)=>{
            const hand=wheel.getObjectByName(i?'Right hand':'Left hand');
            const end=o.localToWorld(o.position.clone().set(0,1,0));
            return end.distanceTo(hand.getWorldPosition(o.position.clone()));
          });
          return {angle:wheel.rotation.x,reach:arms.map(o=>o.scale.y),wrists};
        });
        // The wrist stays at the same distance from the rim as the grip rolls.
        assert.ok(tilt.angle*sign>.8 && tilt.reach.every(r=>r>.1 && r<.8) && tilt.wrists.every(d=>d>.07 && d<.08),JSON.stringify(tilt));
        if(process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+type+'-'+key+'.jpg',quality:95});
        await page.keyboard.up(key);
        await page.waitForFunction(()=>Math.abs(__game.state.player.car.steer)<.01);
      }
    }
    console.log(type,'driver view OK');
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close();}
