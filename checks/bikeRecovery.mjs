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
  // Put the downed bike against a real terrace sill, on the side it fell on.
  const fixture=await page.evaluate(()=>{
    const {me,car:c}=__game.state.player;
    const wall=__game.WALLS.find(([x,z,X,Z])=>x>14 && z>190 && z<240 && Math.abs(X-x-2.58)<.001 && Math.abs(Z-z-.62)<.001);
    const [x,z,X]=wall;
    const cx=(x+X)/2;
    const saved={cx:c.cx,cz:c.cz,h:c.h};
    Object.assign(c,{cx,cz:z-.425,h:c.fell>0?0:Math.PI,v:0,vx:0,vz:0,twist:0});
    Object.assign(me,{x:cx-1.5,z:z-2.4,h:Math.PI/2,face:Math.PI/2,vx:0,vz:0});
    Object.assign(__game.state.ride,{look:Math.PI/2,yaw:0,pitch:-.3});
    return {saved,z,cx};
  });
  await page.waitForTimeout(700);
  const gap=await page.evaluate(({z,cx})=>{
    const c=__game.state.player.car;
    const g=c.m.grp;
    let max=-Infinity, minY=Infinity;
    for(const mesh of g.children) {
      if(!mesh.isMesh || !mesh.visible) continue;
      const pos=mesh.geometry.getAttribute('position'), m=mesh.matrixWorld.elements;
      for(let i=0;i<pos.count;i++) {
        max=Math.max(max,m[2]*pos.getX(i)+m[6]*pos.getY(i)+m[10]*pos.getZ(i)+m[14]);
        minY=Math.min(minY,m[1]*pos.getX(i)+m[5]*pos.getY(i)+m[9]*pos.getZ(i)+m[13]);
      }
    }
    return {gap:z-max,drift:Math.hypot(c.cx-cx,c.cz-z+.425),minY,ground:c.y};
  },fixture);
  console.log('Terrace clearance',gap);
  await shot('sill');
  assert(gap.drift<.03 && gap.gap>=0 && gap.gap<.13);
  assert(Math.abs(gap.minY-gap.ground)<.02);
  await page.evaluate(({z,cx})=>{
    const {me,car}=__game.state.player;
    car.cx+=3;
    Object.assign(me,{x:cx,z:z-.29,h:-Math.PI/2,face:-Math.PI/2});
    Object.assign(__game.state.ride,{look:-Math.PI/2,yaw:0,pitch:0});
  },fixture);
  await page.waitForTimeout(450);
  await shot('corner');
  assert(await page.evaluate(z=>{
    const {x,y,z:depth}=__game.camera.position;
    return depth<z && y>2 && y<2.5 && Number.isFinite(x);
  },fixture.z));
  await page.evaluate(saved=>{
    Object.assign(__game.state.player.car,saved);
    __game.state.ride.look=saved.h;
  },fixture.saved);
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
  // Dismount alongside a kerb with the rider's exit on the pavement.
  // In the live junction passing traffic can block the exit or move the bike.
  await page.evaluate(()=>{
    Object.assign(__game.state.player.car,{cx:36,cz:6.98,h:Math.PI,v:0,vx:0,vz:0,twist:0});
    __game.state.ride.look=Math.PI;
  });
  await page.waitForFunction(()=>Math.abs(__game.state.player.car.m.grp.position.x-36)<.1);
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
