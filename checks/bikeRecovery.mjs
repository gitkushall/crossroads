import assert from 'node:assert/strict';
import {open} from '../tests/browser.mjs';

const {browser,page,errors}=await open();
try {
  await page.waitForSelector('#load',{state:'detached'});
  for(const button of ['#enter-city','#roam','#play']) await page.click(button);
  await page.waitForFunction(()=>__game.state.player?.mode==='drive');
  await page.waitForTimeout(2500);
  await page.evaluate(()=>{
    const {car}=__game.state.player;
    Object.assign(car,{cx:0,cz:0,h:0,vx:17,vz:0,v:17,twist:0,bank:0});
    __game.PARKED.push({cx:5,cz:0,L:5,W:2,h:Math.PI/2});
  });
  await page.waitForFunction(()=>__game.state.player.me.down,null,{timeout:4000});
  await page.evaluate(()=>{__game.PARKED.pop();});
  const shot=async name=>{
    if(process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+name+'.jpg'});
  };
  await page.waitForFunction(()=>__game.state.player.me.tumble<1.7);
  await shot('down');
  await page.waitForFunction(()=>__game.state.player.me.tumble<.45);
  await shot('rise');
  await page.waitForFunction(()=>!__game.state.player.me.fallen);
  const checkDown=async()=>assert(await page.evaluate(()=>{
    const {me,car}=__game.state.player;
    return Math.abs(car.m.grp.rotation.x)>1 && me.m.B[3].children.some(o=>o.name==='Bike helmet');
  }));
  await checkDown();
  await shot('up');
  await page.evaluate(()=>{
    const {me,car:c}=__game.state.player;
    Object.assign(me,{x:c.cx-Math.sin(c.h),z:c.cz+Math.cos(c.h),vx:0,vz:0});
  });
  await page.keyboard.press('e');
  await page.waitForFunction(()=>__game.state.player.busy);
  await page.waitForTimeout(250);
  await checkDown();
  await page.waitForFunction(()=>__game.state.player.me.seat?.u>.09);
  await shot('lift');
  await page.waitForFunction(()=>__game.state.player.mode==='drive'&&!__game.state.player.busy);
  assert(await page.evaluate(()=>Math.abs(__game.state.player.car.m.grp.rotation.x)<.3));
  await page.keyboard.press('e');
  await page.waitForFunction(()=>__game.state.player.me.seat?.u<.32);
  await shot('remove');
  await page.waitForFunction(()=>__game.state.player.mode==='walk'&&!__game.state.player.busy);
  assert(await page.evaluate(()=>!!__game.state.player.car.m.grp.getObjectByName('Bike helmet')));
  await shot('park');
  await page.keyboard.press('e');
  await page.waitForFunction(()=>__game.state.player.mode==='drive'&&!__game.state.player.busy);
  assert.deepEqual(errors,[]);
  console.log('Crash, helmet, approach, lift, parking and remount passed');
} finally {await browser.close();}
