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
    await click('#roam');
    await click('#slotList .go');
    await p.waitForTimeout(750);
    if(process.env.SHOTS) await p.screenshot({path:process.env.SHOTS+(phone?'touch-lobby':'lobby')+'.jpg',quality:95});
    await click('#browse button:last-child');
    assert.equal(await p.textContent('#vehicle-name'),'Saloon');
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
    await click('#customise');
    for(const n of [8,9]) {
      await select(n);
      assert(await p.isDisabled('#play'));
      await p.waitForTimeout(220);
      if(process.env.SHOTS) await p.screenshot({path:process.env.SHOTS+(phone?'touch':'desk')+n+'.jpg',quality:94});
    }
    await select(3);
    assert(await p.isDisabled('#play'));
    assert.equal(await saved(),null);
    await select(1);
    await click('#keep-car');
    const left=phone?40:15;
    assert.equal((await saved()).money,left);
    assert((await saved()).cars.bike);
    await click('#pickPaint button:nth-child(2)');
    assert.equal((await saved()).money,left);
    await click('#keep-car');
    assert.equal((await saved()).money,left-15);
    assert.equal((await saved()).cars.hatch.paint,finishes[0].paints[1]);
    await click('#garage-menu .home-back');
    await p.evaluate(()=>{
      const s=JSON.parse(localStorage.getItem('crossroads-save-1'));
      s.money=200;
      Object.assign(s.cars.hatch,{hurt:.25,fuel:3});
      localStorage.setItem('crossroads-save-1',JSON.stringify(s));
    });
    await click('#slotList .go');
    await click('#customise');
    await select(2);
    await click('#finishes button:last-child');
    await p.waitForTimeout(400);
    if(process.env.SHOTS) await p.screenshot({path:process.env.SHOTS+(phone?'phone':'desktop')+'.jpg',quality:95});
    assert(await p.locator('#play').evaluate(b=>b.getBoundingClientRect().bottom<=innerHeight));
    await click('#play');
    await p.waitForFunction(()=>__game.state.player?.car?.type==='sedan');
    await p.waitForTimeout(500);
    const s=await saved();
    assert.equal(s.money,105);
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
      assert.equal(after.money,105);
      assert.equal(after.cars.hatch.hurt,.25);
      assert.equal(after.cars.sedan.paint,s.cars.sedan.paint);
    }
    // Seed only this isolated test profile. Buy both, reload and switch for free.
    await p.evaluate(()=>{const P=__game.state.player; P.money=6100; P.save();});
    const reopen=async()=>{
      await p.reload();
      await p.waitForSelector('#load',{state:'detached'});
      for(const sel of ['#enter-city','#roam','#slotList .go','#customise']) await click(sel);
    };
    await reopen();
    await select(8);
    await click('#keep-car');
    assert.equal((await saved()).money,4850);
    await select(9);
    await click('#play');
    await p.waitForFunction(()=>__game.state.player?.car?.type==='vortex');
    assert.equal((await saved()).money,50);
    await reopen();
    await select(8);
    await click('#play');
    await p.waitForFunction(()=>__game.state.player?.car?.type==='kestrel');
    assert.equal((await saved()).money,50);
    assert((await saved()).cars.vortex);
    assert.deepEqual(errors,[]);
    console.log(phone?'Touch':'Desktop','garage passed');
  } finally { await browser.close(); }
}
