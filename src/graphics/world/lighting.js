import { mobile } from '../core/quality.js';
import * as T from 'three';
import { smooth01 } from '../../shared/layout.js';
import { VT } from '../../shared/vehicles.js';
import { PARKED } from '../../shared/solids.js';
import { cars, peds, shops, sky3, state } from '../../shared/state.js';
import { camera, renderer, scene } from '../core/renderer.js';

const buildings = [];
export function registerBuilding(x0,z0,x1,z1,h) {
  buildings.push(new T.Box3(new T.Vector3(x0,0,z0),new T.Vector3(x1,h,z1)));
}

// Red stores building occlusion, green and blue store warm and cool retail spill.
// One atlas covers the playable district and follows sloping ground in the shader.
export const district = {value:null}, nightLight = {value:0};
function bakeDistrict() {
  const canvas=document.createElement('canvas');
  const size=mobile ? 1024 : 2048;
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#000'; ctx.fillRect(0,0,size,size);
  ctx.setTransform(size/800,0,0,size/800,size/2,size/2);
  for (const {min,max} of buildings) {
    ctx.fillStyle='#ff0000'; ctx.shadowColor='#ff0000'; ctx.shadowBlur=mobile ? 5 : 10;
    ctx.fillRect(min.x,min.z,max.x-min.x,max.z-min.z);
    ctx.shadowBlur=2;
    ctx.fillRect(min.x,min.z,max.x-min.x,max.z-min.z);
  }
  ctx.shadowBlur=0; ctx.globalCompositeOperation='lighter';
  for(const s of shops) {
    ctx.save(); ctx.translate(s.x,s.z); ctx.rotate(Math.atan2(-s.nx,s.nz));
    ctx.scale(s.half*1.38,4.8);
    const g=ctx.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,s.trade===1 ? '#0000e0' : '#00e000');
    g.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=g; ctx.fillRect(-1,-1,2,2); ctx.restore();
  }
  const map=new T.CanvasTexture(canvas);
  map.flipY=false;
  district.value=map;
}

// Soft contact footprints are batched in one draw, independent of sun direction.
let contacts;
const stamp=new T.Object3D();
function buildContacts() {
  const plane = new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const mat=new T.ShaderMaterial({
    transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-1,
    vertexShader:`
      varying vec2 coord;
      varying float strength, vehicle;
      void main(){
        coord=uv*2.-1.;
        float lengthX=length(instanceMatrix[0].xyz);
        vec4 world=instanceMatrix*vec4(position,1.);
        vehicle=step(2.,lengthX);
        strength=mix(.34,.54,vehicle)*(1.-smoothstep(65.,155.,distance(cameraPosition,world.xyz)));
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:`
      varying vec2 coord;
      varying float strength, vehicle;
      void main(){
        vec2 q=coord*coord;
        float d=mix(dot(coord,coord),dot(q,q),vehicle);
        gl_FragColor=vec4(.014,.018,.031,strength*(1.-smoothstep(0.,.97,d))*exp(-d*(1.55-vehicle)));
      }`
  });
  contacts=new T.InstancedMesh(plane,mat,PARKED.length+640);
  contacts.instanceMatrix.setUsage(T.DynamicDrawUsage);
  contacts.frustumCulled=false;
  contacts.renderOrder=-1;
  scene.add(contacts);
}
function drawContacts() {
  let n=0;
  function place(x,y,z,h,l,w) {
    if(n>=contacts.instanceMatrix.count || (x-camera.position.x)**2+(z-camera.position.z)**2>155**2) return;
    stamp.position.set(x,y,z); stamp.scale.set(l,1,w); stamp.rotation.y=-h;
    stamp.updateMatrix(); contacts.setMatrixAt(n++,stamp.matrix);
  }
  for(const c of cars) {
    const pos=c.m.grp.position;
    if(c.type==='bike' && c===state.player?.car) {
      // Project the shadow under the banked chassis, not the upright axle line.
      const lean=Math.sin(c.m.grp.rotation.x), dx=-Math.sin(c.h), dz=Math.cos(c.h);
      const y=pos.y-.08*(1-Math.cos(c.m.grp.rotation.x))+.01;
      place(pos.x+.54*lean*dx,y,pos.z+.54*lean*dz,c.h,2.45,.85+Math.abs(lean));
      for(const wheel of c.m.wheels) {
        const a=wheel.position.x, b=wheel.position.y*lean;
        place(pos.x+a*dz+b*dx,y+a*Math.sin(c.m.grp.rotation.z),pos.z-a*dx+b*dz,c.h,.68,.32+.4*Math.abs(lean));
      }
      continue;
    }
    if(c.cockpit && c.wheelY && c.type!=='bike') {
      const v=VT[c.type], co=Math.cos(c.h), si=Math.sin(c.h);
      for(let i=0;i<4;i++) {
        const x=v.wx[i>>1], z=(i%2?1:-1)*(c.W/2-.12);
        place(pos.x+co*x-si*z,c.wheelY[i]+.012,pos.z+si*x+co*z,c.h,2.35*v.R,1.4*v.R);
      }
    }
    if(pos.y<.3) place(pos.x,.026+Math.max(0,c.y||0),pos.z,c.h,c.L*1.24,c.W*1.54);
  }
  for(const c of PARKED) place(c.cx,.041,c.cz,c.h,c.L*1.24,c.W*1.54);
  for(const p of peds) {
    const pos=p.m.grp.position;
    place(pos.x,pos.y+.009,pos.z,p.h,.91*p.size,.68*p.size);
  }
  contacts.count=n; contacts.instanceMatrix.needsUpdate=true;
}

const ray=new T.Ray(), direction=new T.Vector3();
let untilSample=0, sheltered=false, exposure;
export function initLighting(reflective) {
  bakeDistrict(); buildContacts(); reflective.add(contacts.material);
}
export function lightFrame(dt,sunDir) {
  drawContacts();
  const {hour,night,rain}=sky3;
  nightLight.value=night;
  const dawn=smooth01(4.6,6.1,hour)*(1-smooth01(6.3,9.3,hour));
  const altitude=smooth01(3,85,camera.position.y);
  const fog=(1-.55*dawn)*(1-.52*rain);
  scene.fog.near=(35+175*altitude)*fog;
  scene.fog.far=(mobile ? 205+515*altitude : 310+590*altitude)*fog;
  // Sample the direct light at the eye and a few metres ahead. Walking into
  // shade opens the exposure more slowly than returning to direct sunlight.
  untilSample-=dt;
  if(untilSample<=0) {
    untilSample=.12;
    camera.getWorldDirection(direction);
    ray.origin.copy(camera.position).addScaledVector(direction,2.4);
    ray.direction.copy(sunDir).normalize();
    sheltered=buildings.some(box=>ray.intersectsBox(box));
  }
  const inside=state.ride?.inside && state.ride.role==='car';
  const shade=sheltered ? (1-night)*(1-rain)*(1-altitude) : 0;
  const target=.98+.32*night+.21*shade+.055*rain+(inside ? .055 : 0);
  if(exposure===undefined) exposure=target;
  exposure+=(target-exposure)*(1-Math.exp(-dt*(target>exposure ? 1.25 : 3.4)));
  renderer.toneMappingExposure=exposure;
}
