import { raceSaloon } from '../cars/raceSaloon.js';
import { raceBus } from '../cars/raceBus.js';
import { motorbike } from '../cars/motorbike.js';
import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { VT } from '../../shared/vehicles.js';
import { renderer } from '../core/renderer.js';
import { CARGEO, HEAD, TAIL_OFF, IND_OFF, WHEEL_GEO, paintMat } from '../cars/carModels.js';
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
  stage.environment=pmrem.fromScene(studio,.025).texture;
  studio.dispose();
  const key=new T.DirectionalLight(0xffefe1,1.7), rim=new T.DirectionalLight(0xa4ceff,2.1);
  key.position.set(5,7,-3);
  rim.position.set(-5,3,4);
  stage.background=new T.Color(0x111928);
  stage.add(car,key,rim,new T.HemisphereLight(0xd9ecff,0x695649,.52));

  // A continuous sweep under the car, with a fine inlaid turntable ring.
  const floor=new T.Mesh(new T.PlaneGeometry(200,200),new T.ShaderMaterial({
    vertexShader:`
      varying vec2 ground;
      void main(){
        ground=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 ground;
      void main(){
        float r=length(ground);
        float ring=1.-smoothstep(.005,.005+fwidth(r),abs(r-3.22));
        vec3 floorColour=mix(vec3(.067,.098,.157),vec3(.34,.4,.47),exp(-.038*r*r));
        floorColour+=.14*ring;
        gl_FragColor=vec4(floorColour,1.);
      }`
  }));
  floor.rotation.x=-Math.PI/2;
  stage.add(floor);
  const shadow=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 q; void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 q; void main(){vec2 d=q*q;gl_FragColor=vec4(.012,.017,.026,.97*exp(-4.*dot(d,d)));}`
  }));
  shadow.rotation.x=-Math.PI/2;
  shadow.position.y=.01;
  car.add(shadow);
  const glass=glazing.clone();
  glass.envMapIntensity=.23;
  glass.roughness=.21;
  glass.opacity=.58;
  const lamps=HEAD.clone();
  lamps.emissiveIntensity=.5;
  function model(type) {
    if(type==='bike') {
      const entry=motorbike(0xffffff,false);
      models.set(type,entry);
      return entry;
    }
    const g=CARGEO[type], v=VT[type], group=new T.Group();
    const body=new T.Mesh(g.body,paintMat(0xffffff));
    const detail=g.glass?occupiedTrim(type,v,null,g.bare):g.bare;
    if(g.glass) group.add(new T.Mesh(g.glass,glass));
    group.add(body,new T.Mesh(detail,MAT.car),new T.Mesh(g.head,lamps),
      new T.Mesh(g.tail,TAIL_OFF),new T.Mesh(g.il,IND_OFF),new T.Mesh(g.ir,IND_OFF));
    for(const x of v.wx) for(const side of [-1,1]) {
      const wheel=new T.Mesh(WHEEL_GEO,MAT.wheel);
      wheel.scale.setScalar(v.R);
      wheel.position.set(x,v.R,side*(v.W/2-.12));
      if(side<0) wheel.rotation.y=Math.PI;
      group.add(wheel);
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
      bay.querySelector('#vehicle-size').textContent=v.L.toFixed(2)+' m long  ·  '+v.W.toFixed(2)+' m wide';
    }
    if(entry.kit) entry.kit.visible=racing;
    entry.body.material=paintMat(+paint);
    shadow.scale.set(v.L*1.42,v.W*1.57,1);
    car.rotation.y=angle*Math.PI/180;
    const rect=area.getBoundingClientRect();
    const height=type==='bus'?1.76:type==='bike'?.61:.54*(.24+v.hb+v.ch);
    const span=type==='bus'?14.5:type==='bike'?2.98:6.7;
    floor.scale.setScalar(span/6.7);
    const focal=innerHeight/(2*Math.tan(camera.fov*Math.PI/360));
    const range=Math.max(span*focal/rect.width,Math.max(height*2.95,span*.57)*focal/rect.height);
    camera.position.set(.55*range,height+.245*range,-.835*range);
    camera.lookAt(0,height,0);
    camera.setViewOffset(innerWidth,innerHeight,(innerWidth-rect.width)/2-rect.left,
      (innerHeight-rect.height)/2-rect.top,innerWidth,innerHeight);
    const exposure=renderer.toneMappingExposure;
    renderer.toneMappingExposure=.9;
    renderer.render(stage,camera);
    renderer.toneMappingExposure=exposure;
  };
}
