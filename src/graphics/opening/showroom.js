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
import { finishOf, finishes } from '../../shared/finishes.js';
import { glazing, occupiedTrim } from '../cars/trim.js';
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
  const resolution=new T.Vector2(), clear=new T.Color();
  const floor=new T.Mesh(new T.PlaneGeometry(200,200),new T.ShaderMaterial({
    uniforms:{reflection:{value:mirror.texture},resolution:{value:resolution}},
    vertexShader:`
      varying vec2 ground;
      void main(){
        ground=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D reflection;
      uniform vec2 resolution;
      varying vec2 ground;
      void main(){
        float r=length(ground);
        float light=exp(-.044*r*r);
        vec2 q=ground/1.3+.5;
        vec2 seam=abs(fract(q)-.5)/max(fwidth(q),vec2(.0001));
        float tile=smoothstep(.1,1.3,min(seam.x,seam.y));
        vec3 floorColour=mix(vec3(.067,.098,.157),vec3(.48,.55,.63),light);
        floorColour-=.092*light*(1.-tile);
        vec2 uv=gl_FragCoord.xy/resolution;
        vec2 d=vec2(.0012,.002);
        vec4 m=texture2D(reflection,uv)*.4;
        m+=.15*(texture2D(reflection,uv+d)+texture2D(reflection,uv-d)
          +texture2D(reflection,uv+vec2(d.x,-d.y))+texture2D(reflection,uv-vec2(d.x,-d.y)));
        floorColour=mix(floorColour,sqrt(m.rgb),.4*light*m.a);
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
  glass.opacity=.81;
  const paintwork=paintMat(0xffffff).clone();
  Object.assign(paintwork,{clearcoat:1,clearcoatRoughness:.065,metalness:.57,roughness:.18,envMapIntensity:.74});
  const lamps=HEAD.clone();
  lamps.emissiveIntensity=1.6;
  const liner=new T.CylinderGeometry(1,1,1,36,1,true,Math.PI/2,Math.PI).rotateX(Math.PI/2);
  const felt=new T.MeshStandardMaterial({color:0x030406,side:T.DoubleSide});
  function model(type) {
    if(type==='bike') {
      const entry=motorbike(0xffffff,false);
      models.set(type,entry);
      return entry;
    }
    const g=type==='sedan'?sportSaloon():CARGEO[type], v=VT[type], group=new T.Group();
    const body=new T.Mesh(g.body,paintMat(0xffffff));
    const detail=g.glass?occupiedTrim(type,v,null,g.bare,true):g.bare;
    if(g.glass) group.add(new T.Mesh(g.glass,glass));
    group.add(body,new T.Mesh(detail,MAT.car),new T.Mesh(g.head,lamps),
      new T.Mesh(g.tail,TAIL_ON),new T.Mesh(g.il,IND_OFF),new T.Mesh(g.ir,IND_OFF));
    for(const x of v.wx) for(const side of [-1,1]) {
      const wheel=alloy();
      wheel.scale.setScalar(v.R);
      wheel.position.set(x,v.R,side*(v.W/2-.12));
      if(side<0) wheel.rotation.y=Math.PI;
      group.add(wheel);
      if(type!=='sedan' && type!=='bus') {
        const well=new T.Mesh(liner,felt);
        well.scale.set(v.R+.055,v.R+.055,.52);
        well.position.set(x,v.R,side*(v.W/2-.326));
        group.add(well);
      }
    }
    if(type==='bus') raceBus(group,1);
    const kit=type==='sedan'?raceSaloon():null;
    if(kit) group.add(kit);
    const entry={group,body,kit};
    models.set(type,entry);
    return entry;
  }

  let angle=0, drag, current, previous='';
  function turn(delta) {
    angle=(angle+delta+360)%360;
    area.setAttribute('aria-valuenow',Math.floor(angle));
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
  return function display(force) {
    const {type,paint}=bay.dataset;
    const racing=!!bay.closest('.race-config,.challenge-config');
    const id=[type,paint,racing,angle,innerWidth,innerHeight,title.scrollTop].join('/');
    if(!force && previous===id) return;
    previous=id;
    const v=VT[type], entry=models.get(type) || model(type);
    if(current!==entry) {
      if(current) car.remove(current.group);
      car.add(entry.group);
      current=entry;
    }
    if(entry.kit) entry.kit.visible=racing || finishOf(+paint)===finishes[2];
    paintwork.color.copy(paintMat(+paint).color);
    entry.body.material=finishOf(+paint)===finishes[0]?paintwork:paintMat(+paint);
    shadow.scale.set(v.L*1.42,v.W*1.57,1);
    car.rotation.y=angle*Math.PI/180;
    const rect=area.getBoundingClientRect();
    const height=type==='bus'?1.76:type==='bike'?.61:.54*(.24+v.hb+v.ch);
    const span=type==='bus'?14.5:type==='bike'?2.98:6.7;
    floor.scale.setScalar(span/6.7);
    const focal=innerHeight/(2*Math.tan(camera.fov*Math.PI/360));
    const range=Math.max(span*focal/rect.width,Math.max(height*2.95,span*.57)*focal/rect.height);
    camera.position.set(.62*range,height+.215*range,-.785*range);
    camera.lookAt(0,height,0);
    camera.setViewOffset(innerWidth,innerHeight,(innerWidth-rect.width)/2-rect.left,
      (innerHeight-rect.height)/2-rect.top,innerWidth,innerHeight);
    const exposure=renderer.toneMappingExposure;
    const background=stage.background, target=renderer.getRenderTarget(), alpha=renderer.getClearAlpha();
    renderer.getClearColor(clear);
    renderer.getDrawingBufferSize(resolution);
    const scale=Math.min(.65,1200/resolution.x,800/resolution.y);
    mirror.setSize(Math.max(1,Math.round(resolution.x*scale)),Math.max(1,Math.round(resolution.y*scale)));
    try {
      stage.background=null;
      floor.visible=shadow.visible=false;
      car.scale.y=-1;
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
