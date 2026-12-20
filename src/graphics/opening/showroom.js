import { raceSaloon } from '../cars/raceSaloon.js';
import { raceBus } from '../cars/raceBus.js';
import { motorbike } from '../cars/motorbike.js';
import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { VT } from '../../shared/vehicles.js';
import { renderer } from '../core/renderer.js';
import { CARGEO, HEAD, TAIL_ON, IND_OFF, paintMat } from '../cars/carModels.js';
import { sportSaloon } from '../cars/sport.js';
import { alloy } from './alloy.js';
import { buildBay } from './bay.js';
import { mobile } from '../core/quality.js';
import { state } from '../../shared/state.js';
import { tex } from '../core/build.js';
import { finishOf, finishes } from '../../shared/finishes.js';
import { glazing } from '../cars/trim.js';
import { hollowBody } from '../cars/doors.js';
import { interiorCopy } from '../view/cabin.js';
import { MAT } from '../world/materials.js';
import { pmrem } from '../world/environment.js';

// The display borrows the game's models. Nothing here enters the traffic simulation.
export function showroom() {
  const title=document.querySelector('#start');
  const bay=document.querySelector('#display-bay'), area=document.querySelector('#turntable');
  const stage=new T.Scene(), camera=new T.PerspectiveCamera(27,1,.1,250);
  const car=new T.Group(), models=new Map();
  const studio=new RoomEnvironment();
  for(const side of [-1,1]) {
    const strip=new T.Mesh(new T.PlaneGeometry(11,.48),new T.MeshBasicMaterial({
      color:new T.Color(6,6,6),side:T.DoubleSide
    }));
    strip.position.set(0,3.6,side*4);
    strip.lookAt(0,0,0);
    studio.add(strip);
  }
  stage.environment=pmrem.fromScene(studio,.012).texture;
  studio.dispose();
  const key=new T.DirectionalLight(0xffefe1,1.7), rim=new T.DirectionalLight(0xa4ceff,2.1);
  key.position.set(5,7,-3);
  rim.position.set(-5,3,4);
  stage.background=new T.Color(0x111928);
  stage.add(car,key,rim,new T.HemisphereLight(0xd9ecff,0x695649,.52));

  // Mirror only the preview model, at reduced resolution and only on a redraw.
  const mirror=new T.WebGLRenderTarget(1,1);
  const resolution=new T.Vector2(), clear=new T.Color(), lobby={value:0};
  const floor=new T.Mesh(new T.PlaneGeometry(200,200),new T.ShaderMaterial({
    uniforms:{reflection:{value:mirror.texture},resolution:{value:resolution},lobby},
    vertexShader:`
      varying vec2 ground;
      void main(){
        ground=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D reflection;
      uniform float lobby;
      uniform vec2 resolution;
      varying vec2 ground;
      void main(){
        float r=length(ground);
        float light=exp(-.044*r*r);
        vec2 q=ground/mix(1.3,1.,lobby)+.5;
        vec2 seam=abs(fract(q)-.5)/max(fwidth(q),vec2(.0001));
        float tile=smoothstep(.1,1.3,min(seam.x,seam.y));
        vec3 floorColour=mix(vec3(.067,.098,.157),vec3(.48,.55,.63),light);
        floorColour=mix(floorColour,vec3(.45,.49,.53)+.28*light,lobby);
        floorColour-=.12*max(light,lobby)*(1.-tile);
        vec2 uv=gl_FragCoord.xy/resolution;
        vec2 d=vec2(.0012,.002);
        vec4 m=texture2D(reflection,uv)*.4;
        m+=.15*(texture2D(reflection,uv+d)+texture2D(reflection,uv-d)
          +texture2D(reflection,uv+vec2(d.x,-d.y))+texture2D(reflection,uv-vec2(d.x,-d.y)));
        floorColour=mix(floorColour,sqrt(m.rgb),(.4*light+.23*lobby)*m.a);
        gl_FragColor=vec4(floorColour,1.);
      }`
  }));
  floor.rotation.x=-Math.PI/2;
  stage.add(floor);
  const shadow=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 q; void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 q; void main(){vec2 d=q*q;gl_FragColor=vec4(.012,.017,.026,.9*exp(-4.*dot(d,d)));}`
  }));
  shadow.rotation.x=-Math.PI/2;
  shadow.position.y=.01;
  car.add(shadow);
  const glass=glazing.clone();
  glass.color.setHex(0x101b26).convertSRGBToLinear();
  glass.envMapIntensity=.32;
  glass.roughness=.09;
  glass.opacity=.34;
  const paintwork=paintMat(0xffffff).clone();
  Object.assign(paintwork,{clearcoat:1,clearcoatRoughness:.065,metalness:.57,roughness:.18,envMapIntensity:.74});
  const lamps=HEAD.clone();
  lamps.emissiveIntensity=1.6;
  const liner=new T.CylinderGeometry(1,1,1,36,1,true,Math.PI/2,Math.PI).rotateX(Math.PI/2);
  const felt=new T.MeshStandardMaterial({color:0x030406,side:T.DoubleSide});
  const falloff=tex(128,128,g=>{
    const glow=g.createRadialGradient(64,64,0,64,64,64);
    glow.addColorStop(0,'#fff');
    glow.addColorStop(.24,'#ffffff80');
    glow.addColorStop(.6,'#ffffff22');
    glow.addColorStop(1,'#ffffff00');
    g.fillStyle=glow; g.fillRect(0,0,128,128);
  });
  const halo=new T.SpriteMaterial({map:falloff,color:0xff1809,blending:T.AdditiveBlending,
    transparent:true,opacity:.7,depthWrite:false,toneMapped:false});
  const contact=new T.Mesh(new T.PlaneGeometry(1,.82).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({map:falloff,transparent:true,color:0,depthWrite:false}));
  function model(type) {
    if(type==='bike') {
      const entry=motorbike(0xffffff,false);
      models.set(type,entry);
      return entry;
    }
    const g=type==='sedan'?sportSaloon():CARGEO[type], v=VT[type], group=new T.Group();
    const body=new T.Mesh(g.body,paintMat(0xffffff));
    if(g.glass) group.add(interiorCopy(type),new T.Mesh(g.glass,glass));
    group.add(body,new T.Mesh(g.bare,MAT.car),new T.Mesh(g.head,lamps),
      new T.Mesh(g.tail,TAIL_ON),new T.Mesh(g.il,IND_OFF),new T.Mesh(g.ir,IND_OFF));
    for(const x of v.wx) for(const side of [-1,1]) {
      const wheel=alloy();
      wheel.scale.setScalar(v.R);
      wheel.position.set(x,v.R,side*(v.W/2-.12));
      if(side<0) wheel.rotation.y=Math.PI;
      group.add(wheel);
      const shade=contact.clone();
      shade.position.set(x,.014,wheel.position.z);
      group.add(shade);
      if(!['sedan','kestrel','vortex','bus'].includes(type)) {
        const well=new T.Mesh(liner,felt);
        // Only as deep as the tyre: any deeper and it shows through the cabin windows.
        well.scale.set(v.R+.055,v.R+.055,.26);
        well.position.set(x,v.R,side*(v.W/2-.196));
        group.add(well);
      }
    }
    const rear=new T.Group();
    for(const s of [-1,1]){
      const lamp=new T.Sprite(halo);
      lamp.scale.set(.84,.58,1);
      lamp.position.set(-v.L/2-.065,type==='sedan'?.72:v.lt,s*(v.W/2-.33));
      rear.add(lamp);
    }
    group.add(rear);
    if(type==='bus') raceBus(group,1);
    const kit=type==='sedan'?raceSaloon():null;
    if(kit) group.add(kit);
    const entry={group,body,kit,rear,cabin:!!g.glass};
    models.set(type,entry);
    return entry;
  }

  let angle=0, drag, current, previous='';
  let room,last=0,nextFrame=0,orbit=.63;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const pause=()=>document.getElementById('orbit');
  function turn(delta) {
    const open=bay.closest('.lobby');
    if(open) {
      orbit-=delta*Math.PI/180;
      if(pause().getAttribute('aria-pressed')==='true') pause().click();
    } else angle=(angle+delta+360)%360;
    area.setAttribute('aria-valuenow',Math.floor(open?((-orbit*180/Math.PI)%360+360)%360:angle));
  }
  area.onpointerdown=e=>{
    if(e.button!==0) return;
    area.setPointerCapture(e.pointerId);
    drag=e.clientX;
  };
  area.onpointermove=e=>{
    if(drag==null || !area.hasPointerCapture(e.pointerId)) return;
    turn((e.clientX-drag)*270/area.clientWidth);
    drag=e.clientX;
  };
  area.onlostpointercapture=()=>{drag=null;};
  area.onkeydown=e=>{
    if(e.key==='ArrowLeft' || e.key==='ArrowRight') {
      e.preventDefault();
      turn(e.key==='ArrowLeft'?-15:15);
    }
  };
  bay.querySelectorAll('.rotate-car > button').forEach((b,i)=>b.onclick=()=>turn(i?30:-30));
  // as: draw this instead of what the menu shows, to prepare its shaders behind the loading screen.
  return function display(force,as) {
    const {type,paint}=as || bay.dataset;
    const racing=!as && !!bay.closest('.race-config,.challenge-config');
    const open=as ? as.open : !racing && !!bay.closest('.lobby');
    const now=performance.now();
    if(document.hidden && !force) return;
    const low=state.quality==='low';
    if(open && !as && !motion.matches && pause().getAttribute('aria-pressed')==='true') {
      if(now>=nextFrame) {
        const interval=1000/(low?12:mobile?15:24);
        nextFrame=Math.max(nextFrame+interval,now+interval*.5);
        orbit-=Math.min(now-last,100)*.000109;
        last=now;
      }
    } else { last=now; nextFrame=now; }
    const id=[type,paint,racing,open,orbit,angle,innerWidth,innerHeight,title.scrollTop,state.quality].join('/');
    if(!force && previous===id) return;
    previous=id;
    const v=VT[type], entry=models.get(type) || model(type);
    if(current!==entry) {
      if(current) car.remove(current.group);
      car.add(entry.group);
      current=entry;
    }
    if(entry.kit) entry.kit.visible=racing || finishOf(+paint)===finishes[2];
    if(entry.rear) entry.rear.visible=open && Math.sin(orbit)>.08;
    paintwork.color.copy(paintMat(+paint).color);
    const skin=finishOf(+paint)===finishes[0]?paintwork:paintMat(+paint);
    entry.body.material=entry.cabin?hollowBody(type,skin):skin;
    shadow.scale.set(v.L*1.42,v.W*1.57,1);
    if(open && !room) {
      room=buildBay(()=>{previous='';});
      stage.add(room);
    }
    if(room) room.visible=open;
    lobby.value=open?1:0;
    car.rotation.y=open?0:angle*Math.PI/180;
    const height=type==='bus'?1.76:type==='bike'?.61:.54*(.24+v.hb+v.ch);
    const span=type==='bus'?14.5:type==='bike'?2.98:6.7;
    floor.scale.setScalar(open?1:span/6.7);
    camera.fov=open?59:27;
    const focal=innerHeight/(2*Math.tan(camera.fov*Math.PI/360));
    if(open){
      const distance=Math.max(type==='bike'?3.7:Math.max(5.55,v.L*1.07),v.L*1.52*focal/innerWidth);
      room.scale.setScalar(Math.max(1,distance/5.85));
      camera.position.set(-Math.sin(orbit)*distance,height+distance*.25,Math.cos(orbit)*distance);
      camera.lookAt(0,height+.33,0);
      camera.clearViewOffset();
      camera.aspect=innerWidth/innerHeight;
      camera.updateProjectionMatrix();
    } else {
      const rect=area.getBoundingClientRect();
      const range=Math.max(span*focal/rect.width,Math.max(height*2.95,span*.57)*focal/rect.height);
      camera.position.set(.62*range,height+.215*range,-.785*range);
      camera.lookAt(0,height,0);
      camera.setViewOffset(innerWidth,innerHeight,(innerWidth-rect.width)/2-rect.left,
        (innerHeight-rect.height)/2-rect.top,innerWidth,innerHeight);
    }
    const exposure=renderer.toneMappingExposure;
    const background=stage.background, target=renderer.getRenderTarget(), alpha=renderer.getClearAlpha();
    renderer.getClearColor(clear);
    renderer.getDrawingBufferSize(resolution);
    // Only downsample the blurred floor pass. Keep the car and UI sharp.
    const budget=low?.5:mobile||state.quality==='medium'?.75:1;
    const scale=budget*Math.min(.65,1200/resolution.x,800/resolution.y);
    mirror.setSize(Math.max(1,Math.round(resolution.x*scale)),Math.max(1,Math.round(resolution.y*scale)));
    try {
      stage.background=null;
      floor.visible=shadow.visible=false;
      car.scale.y=-1;
      if(open) room.scale.y*=-1;
      key.position.y*=-1;
      rim.position.y*=-1;
      renderer.setRenderTarget(mirror);
      renderer.setClearColor(0,0);
      renderer.render(stage,camera);
    } finally {
      renderer.setRenderTarget(target);
      renderer.setClearColor(clear,alpha);
      stage.background=background;
      floor.visible=shadow.visible=true;
      car.scale.y=1;
      if(open) room.scale.y*=-1;
      key.position.y*=-1;
      rim.position.y*=-1;
    }
    try {
      renderer.toneMappingExposure=.76;
      renderer.render(stage,camera);
    } finally {
      renderer.toneMappingExposure=exposure;
    }
  };
}
