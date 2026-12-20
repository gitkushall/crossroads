import assert from 'node:assert/strict';
import {open} from '../tests/browser.mjs';
import {finishes} from '../src/shared/finishes.js';

for(const phone of [false,true]) {
  const {page:p,browser,errors}=await open({phone,width:phone?844:1280,height:phone?390:720});
  try {
    p.on('console',m=>{if(m.text().includes('Shader Error'))errors.push(m.text());});
    const click=s=>phone?p.tap(s):p.click(s);
    const saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('crossroads-save-1')));
    const select=n=>click('#pickCar button:nth-child('+n+') strong');
    await p.waitForSelector('#load',{state:'detached'});
    if(phone) await p.evaluate(()=>localStorage.setItem('crossroads-challenges',
      JSON.stringify({best:{},medals:{},pending:25})));
    await click('#enter-city');
    await click('#roam'); // a new player goes straight to the vehicles; the save cards come once there is a save
    await p.waitForTimeout(750);
    if(process.env.SHOTS) await p.screenshot({path:process.env.SHOTS+(phone?'touch-lobby':'lobby')+'.jpg',quality:95});
    const preview=t=>click('#catalogue [data-model="'+t+'"]');
    const back=()=>click('#garage-menu .home-back');
    assert.equal(await p.textContent('#vehicle-name'),'Motorbike');
    assert.equal(await p.locator('#catalogue img').count(),9);
    assert(await p.locator('#catalogue img').evaluateAll(list=>list.every(img=>img.naturalWidth)));
    assert.equal(await p.locator('#catalogue small:visible').count(),8);
    if(!phone) {
      await p.keyboard.press('ArrowLeft');
      assert.equal(await p.getAttribute('#catalogue button:focus','data-model'),'vortex');
      await p.keyboard.press('ArrowRight');
      assert.equal(await p.textContent('#vehicle-name'),'Motorbike');
      assert.equal(await saved(),null);
    }
    await click('#browse > button:last-child');
    await click('#browse > button:last-child');
    assert.equal(await p.textContent('#vehicle-name'),'Saloon');
    assert.equal(await p.locator('#garage-spec [role=meter]:visible').count(),4);
    assert.equal(await p.getAttribute('[role=meter][aria-label="Top speed"]','aria-valuenow'),'145');
    await click('#orbit');
    await p.waitForTimeout(300);
    if(process.env.SHOTS) await p.screenshot({path:process.env.SHOTS+(phone?'touch-saloon':'saloon')+'.jpg',quality:95});
    assert.equal(await p.getAttribute('#orbit','aria-pressed'),'false');
    const frame=()=>p.evaluate(()=>__sim.renderer.info.render.frame);
    const frozen=await frame();
    await p.waitForTimeout(180);
    assert.equal(await frame(),frozen);
    await p.locator('#turntable').press('ArrowLeft');
    await p.waitForFunction(n=>__sim.renderer.info.render.frame>n,frozen);
    await click('#orbit');
    const moving=await frame();
    await p.waitForFunction(n=>__sim.renderer.info.render.frame>n+2,moving);
    for(const t of ['kestrel','vortex','suv']) {
      await preview(t);
      assert(await p.isHidden('#play'));
      assert(await p.isDisabled('#keep-car'));
    }
    assert.equal(await saved(),null);
    await click('#customise');
    assert.deepEqual(await p.locator('#pickCar button:visible strong').allTextContents(),['Motorbike']);
    const original=await p.getAttribute('#display-bay','data-paint');
    assert.equal(await p.textContent('#finishes button:first-child'),'Gloss');
    await click('#finishes button:first-child');
    assert(await p.isVisible('#play'));
    await click('#finishes button:last-child');
    await click('#finishes button:first-child');
    assert.equal(await p.getAttribute('#display-bay','data-paint'),original);
    await click('#pickPaint button:first-child');
    await click('#pickPaint button:nth-child(4)');
    assert(await p.isVisible('#play'));
    assert.equal(await saved(),null);
    await back();
    await preview('hatch');
    await click('#keep-car');
    assert.equal(await p.locator('#catalogue small:visible').count(),7);
    await click('#customise');
    assert.deepEqual(await p.locator('#pickCar button:visible strong').allTextContents(),['Hatchback','Motorbike']);
    const left=phone?40:15;
    assert.equal((await saved()).money,left);
    assert((await saved()).cars.bike);
    await click('#pickPaint button:nth-child(2)');
    assert.equal((await saved()).money,left);
    await click('#keep-car');
    assert.equal((await saved()).money,left-15);
    assert.equal((await saved()).cars.hatch.paint,finishes[0].paints[1]);
    await back();
    await back();
    await p.evaluate(()=>{
      const s=JSON.parse(localStorage.getItem('crossroads-save-1'));
      s.money=200;
      Object.assign(s.cars.hatch,{hurt:.25,fuel:3});
      localStorage.setItem('crossroads-save-1',JSON.stringify(s));
    });
    await click('#slotList .go');
    assert.equal(await p.getAttribute('[role=meter][aria-label="Condition"]','aria-valuenow'),'75');
    assert.equal(await p.getAttribute('[role=meter][aria-label="Fuel"]','aria-valuenow'),'38');
    if(process.env.SHOTS) await p.screenshot({path:process.env.SHOTS+(phone?'touch-stats':'stats')+'.jpg',quality:95});
    await click('#customise');
    await click('#receipt button');
    const repairOnly=await p.textContent('#keep-car');
    await click('#pickPaint button:first-child');
    assert.match(await p.textContent('#garage-help'),/Paint \$15 \+ repair/);
    await click('#receipt button:last-child');
    assert.equal(await p.textContent('#keep-car'),repairOnly);
    assert.equal(await p.textContent('#receipt button'),'Undo repair');
    await click('#receipt button');
    assert(await p.isVisible('#play'));
    assert.equal((await saved()).money,200);
    await back();
    await preview('sedan');
    await click('#keep-car');
    await click('#customise');
    await click('#finishes button:last-child');
    await p.waitForTimeout(400);
    if(process.env.SHOTS) await p.screenshot({path:process.env.SHOTS+(phone?'phone':'desktop')+'.jpg',quality:95});
    await click('#keep-car');
    assert(await p.locator('#play').evaluate(b=>b.getBoundingClientRect().bottom<=innerHeight));
    await click('#play');
    await p.waitForFunction(()=>__game.state.player?.car?.type==='sedan');
    await p.waitForTimeout(500);
    const s=await saved();
    assert.equal(s.money,90);
    assert.equal(s.cars.hatch.fuel,3);
    assert.equal(s.cars.sedan.paint,finishes[2].paints[0]);
    assert(await p.evaluate(()=>!!__game.state.player.car.m.kit));
    if(!phone) {
      await p.evaluate(()=>{
        const {car,me}=__game.state.player, g=__game.GARAGES[0];
        Object.assign(car,{cx:g.x,cz:g.z,v:0});
        Object.assign(me,{x:g.x+4.8,z:g.z});
      });
      await p.keyboard.press('e');
      await p.waitForFunction(()=>__game.state.player.shopping?.garage);
      await p.evaluate(()=>__game.game.buy(__game.state.player.menu.findIndex(([name])=>name.startsWith('Your Hatchback'))));
      const after=await saved();
      assert.equal(after.type,'hatch');
      assert.equal(after.money,90);
      assert.equal(after.cars.hatch.hurt,.25);
      assert.equal(after.cars.sedan.paint,s.cars.sedan.paint);
    }
    // Seed only this isolated test profile. Buy both, reload and switch for free.
    await p.evaluate(()=>{const P=__game.state.player; P.money=6100; P.save();});
    const reopen=async()=>{
      await p.reload();
      await p.waitForSelector('#load',{state:'detached'});
      for(const sel of ['#enter-city','#roam','#slotList .go']) await click(sel);
    };
    await reopen();
    await preview('kestrel');
    await click('#keep-car');
    assert.equal((await saved()).money,4850);
    await preview('vortex');
    await click('#keep-car');
    await click('#play');
    await p.waitForFunction(()=>__game.state.player?.car?.type==='vortex');
    assert.equal((await saved()).money,50);
    await reopen();
    await click('#customise');
    await select(8);
    await click('#play');
    await p.waitForFunction(()=>__game.state.player?.car?.type==='kestrel');
    assert.equal((await saved()).money,50);
    assert((await saved()).cars.vortex);
    if(phone) {
      await p.evaluate(()=>{
        const player=__game.state.player;
        for(const t of ['pickup','taxi','van','suv']) player.cars[t]={paint:0x8e1717,hurt:0};
        player.save();
      });
      await p.setViewportSize({width:568,height:320});
      await reopen();
      await p.waitForTimeout(300);
      if(process.env.SHOTS) await p.screenshot({path:process.env.SHOTS+'small-lobby.jpg'});
      await click('#customise');
      await p.waitForTimeout(300);
      if(process.env.SHOTS) await p.screenshot({path:process.env.SHOTS+'small-garage.jpg'});
      assert.equal(await p.locator('#pickCar button:visible').count(),9);
      assert(await p.locator('#play').evaluate(b=>b.getBoundingClientRect().bottom<=innerHeight));
    }
    assert.deepEqual(errors,[]);
    console.log(phone?'Touch':'Desktop','garage passed');
  } finally { await browser.close(); }
}
