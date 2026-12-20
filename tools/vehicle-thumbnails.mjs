// Bake the game's own showroom meshes once, keeping nine extra WebGL draws
// out of the lobby. Run against a built preview with GAME set.
import {open} from '../tests/browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
const {browser,page:p}=await open({width:1280,height:720});
try {
  await p.waitForSelector('#load',{state:'detached'});
  for(const id of ['#enter-city','#roam','#slotList .go']) await p.click(id);
  const images=await p.evaluate(async()=>{
    const renderer=__sim.renderer, draw=renderer.render, bay=document.querySelector('#display-bay');
    const shots={},width=384,height=224;
    const canvas=document.createElement('canvas');
    canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d');
    let stage,camera,bakeTarget;
    renderer.render=function(s,c){
      if(this.getRenderTarget()&&!bakeTarget)bakeTarget=this.getRenderTarget().clone();
      if(!this.getRenderTarget() && s.children.some(m=>m.material?.uniforms?.reflection)){
        stage=s;camera=c;
      }
      return draw.call(this,s,c);
    };
    const paint={hatch:0xc61c23,sedan:0xe4e7ed,suv:0x16777c,pickup:0xaf2940,van:0x88a5bb,taxi:0xf2c200,bike:0xff421f,kestrel:0x286cd4,vortex:0xfc6524};
    for(const [type,colour] of Object.entries(paint)){
      Object.assign(bay.dataset,{type,paint:colour});
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      const car=stage.children.find(o=>o.isGroup&&o.children[0]?.material?.transparent);
      const floor=stage.children.find(o=>o.material?.uniforms?.reflection);
      const cam=camera.clone();
      cam.clearViewOffset();cam.aspect=width/height;cam.fov=25;cam.updateProjectionMatrix();
      const range=type==='bike'?3.9:type==='pickup'||type==='van'?8.7:type==='hatch'?6.8:7.8;
      cam.position.set(.62*range,range*.29+.8,-.785*range);
      cam.lookAt(0,type==='bike'?.61:type==='van'?1.04:.78,0);
      const old=stage.background;
      const room=stage.children.find(o=>o.isGroup&&o!==car);
      const rotation=car.rotation.y;
      stage.background=null;floor.visible=false;room.visible=false;car.children[0].visible=false;car.rotation.y=0;
      const prior=renderer.getClearColor(old.clone()), alpha=renderer.getClearAlpha();
      const buffer=new Uint8Array(width*height*4);
      // Capture a clone of the preview's reflection target.
      const out=bakeTarget;
      out.setSize(width,height);
      renderer.setRenderTarget(out);renderer.setClearColor(0,0);
      draw.call(renderer,stage,cam);
      renderer.readRenderTargetPixels(out,0,0,width,height,buffer);
      renderer.setRenderTarget(null);renderer.setClearColor(prior,alpha);
      stage.background=old;room.visible=true;floor.visible=true;car.children[0].visible=true;car.rotation.y=rotation;
      const data=ctx.createImageData(width,height);
      for(let i=0;i<width*height;i++){
        const j=(height-1-Math.floor(i/width))*width+i%width;
        for(let k=0;k<3;k++)data.data[i*4+k]=255*(buffer[j*4+k]/255)**.45;
        data.data[i*4+3]=buffer[j*4+3];
      }
      ctx.putImageData(data,0,0);
      shots[type]=canvas.toDataURL('image/webp',.92).split(',')[1];
    }
    return shots;
  });
  await mkdir('public/vehicles',{recursive:true});
  for(const [name,bytes] of Object.entries(images))
    await writeFile('public/vehicles/'+name+'.webp',Buffer.from(bytes,'base64'));
} finally {await browser.close();}
