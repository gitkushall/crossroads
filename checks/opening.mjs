// GAME=http://localhost:5174/ node checks/opening.mjs
import assert from 'node:assert/strict';
import { open } from '../tests/browser.mjs';

for(const phone of [false,true]) {
  const {browser,page,errors}=await open({width:phone?844:1280,height:phone?390:720,phone});
  try {
    const click=s=>phone?page.tap(s):page.click(s);
    const back=()=>phone?click('#start section:not([hidden]) .home-back'):page.keyboard.press('Escape');
    const frame=()=>page.evaluate(()=>__sim.renderer.info.render.frame);
    const fit=async()=>{
      const overflow=await page.locator('#start').evaluate(e=>[e.scrollWidth-innerWidth,e.scrollHeight-innerHeight]);
      assert.deepEqual(overflow,[0,0]);
    };
    await page.waitForSelector('#load',{state:'detached'});
    await page.waitForSelector('#street-views .current');
    await fit();
    const idle=await frame();
    // A background button must never also fire a live city camera shortcut.
    for(const id of ['night-view','day-view','dusk-view']) {
      const before=await page.locator('#street-views .current').getAttribute('src');
      await click('#'+id);
      await page.waitForFunction(old=>document.querySelector('#street-views .current')?.getAttribute('src')!==old,before);
      assert(await page.isVisible('#enter-city'));
    }
    assert.equal(await frame(),idle);
    await click('#open-tuning');
    await click('#tuning [value="medium"]');
    await page.fill('#menu-volume','45');
    await page.dispatchEvent('#menu-volume','input');
    assert.deepEqual(await page.evaluate(()=>[__game.state.quality,document.querySelector('#volume').value]),['medium','45']);
    await back();
    await click('#guide-open');
    assert.match(await page.innerText('#guide dl'),phone?/Left stick/:/W A S D/);
    await fit();
    await click('#guide .presets button:nth-child(2)');
    assert.match(await page.innerText('#guide dl'),/Reset vehicle/);
    await click('#guide .presets button:nth-child(3)');
    assert.match(await page.innerText('#guide dl'),/Music volume/);
    await back();
    await click('#enter-city');
    if(!phone) {
      await page.keyboard.press('ArrowDown');
      assert.equal(await page.evaluate(()=>document.activeElement.id),'race');
    }
    await click('#race');
    await click('#start-race');
    await page.waitForFunction(()=>__game.state.race?.me.car.m.kit?.name==='CR 01');
    if(!phone) {
      await page.keyboard.down('w');
      await page.keyboard.press('ArrowUp');
      await page.waitForFunction(()=>__game.state.race.me.car.v>1,null,{timeout:15000});
      await page.keyboard.down('Alt');
      await page.keyboard.up('w');
      await page.keyboard.up('Alt');
      await page.waitForFunction(()=>__game.state.race.me.car.gasPedal<.1,null,{timeout:5000});
    }
    await click('#race-pause');
    await click('#race-edit');
    await back();
    await click('#challenges');
    assert(await page.isVisible('#start-challenge'));
    await back();
    await back();
    await click('#watch');
    await page.waitForFunction(n=>__sim.renderer.info.render.frame>n,await frame());
    await click('#again');
    await click('#enter-city');
    await click('#roam');
    await click('#slotList .go');
    await click('#play');
    await page.waitForFunction(()=>!!__game.state.player);
    assert.deepEqual(errors,[]);
    console.log(phone?'Touch':'Desktop','opening, graphics, modes and live city passed');
  } finally {
    await browser.close();
  }
}
