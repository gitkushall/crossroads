import * as T from 'three';
import { cars, state } from '../../shared/state.js';
import { VT } from '../../shared/vehicles.js';
import { glowTex } from '../world/textures.js';
import { CAR_CL } from './carModels.js';

// Share textures and hardware across dispatches, including the alternating LED banks.
const box = new T.BoxGeometry(), panel = new T.PlaneGeometry();
const bracket = new T.MeshStandardMaterial({color:0x26333d,metalness:.55});
const banks = [-1,1].map(() => new T.MeshStandardMaterial({color:0x103796,emissive:0x266aff}));
const flare = new T.SpriteMaterial({map:glowTex,color:0x438aff,blending:T.AdditiveBlending,depthWrite:false});
const coachwork = new T.MeshStandardMaterial({color:0xf1f1e9,roughness:.32});
const decals = new Map();
function vinyl(service,rear) {
  const key = service + rear;
  if (decals.has(key)) return decals.get(key);
  const police = service === 'police', colour = police ? '#124499' : '#007548';
  const c=document.createElement('canvas');
  c.width=768; c.height=192;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#e7fa39'; ctx.fillRect(0,0,768,192);
  if (rear) {
    ctx.strokeStyle='#f2381f'; ctx.lineWidth=76;
    for(let y=-120;y<560;y+=144) {
      ctx.beginPath(); ctx.moveTo(0,y+260); ctx.lineTo(384,y); ctx.lineTo(768,y+260); ctx.stroke();
    }
  } else {
    ctx.fillStyle=colour;
    for(let i=0;i<6;i++) ctx.fillRect(i*128,(i%2)*96,128,96);
  }
  ctx.fillStyle='#fff';ctx.fillRect(136,48,496,96);
  ctx.fillStyle=colour;ctx.fillRect(141,53,486,86);
  ctx.fillStyle='white';ctx.textAlign='center';ctx.font='900 80px Arial,sans-serif';
  ctx.fillText(service.toUpperCase(),384,125,451);
  const map=new T.CanvasTexture(c);map.encoding=T.sRGBEncoding;map.anisotropy=4;
  const mat=new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.19,roughness:.36});
  decals.set(key,mat);
  return mat;
}
export function dressService(c) {
  const v=VT[c.type], police=c.service==='police', belt=CAR_CL+v.hb;
  const roof=belt+v.ch+.015, x=police ? v.co : .29;
  function part(geo,mat,px,y,z,w,h,d=1) {
    const m=new T.Mesh(geo,mat);
    m.scale.set(w,h,d); m.position.set(px,y,z); c.m.grp.add(m);
    return m;
  }
  if (!police) {
    // Enclose the treatment bay behind the cab.
    part(box,coachwork,-1.33,belt+.46,0,2.43,1.02,1.86);
    part(box,bracket,-2.551,belt+.46,0,.017,.974,.016);
    part(panel,vinyl(c.service,true),-2.56,belt+.44,0,1.76,.47).rotation.y=-Math.PI/2;
    for (const s of [-1,1]) {
      part(panel,vinyl(c.service,false),-1.33,belt+.45,s*.937,2.35,.49).rotation.y=s>0?0:Math.PI;
      part(box,banks[s<0?0:1],-2.56,belt+.84,s*.72,.045,.085,.24);
    }
  }
  const glows=c.m.beacons=[];
  part(box,bracket,x,roof+.025,0,.23,.05,1.24);
  for(const s of [-1,1]) {
    const bank=banks[s<0?0:1];
    for(let i=0;i<4;i++) part(box,bank,x,roof+.093,s*(.105+i*.145),.22,.088,.136);
    part(box,bank,c.L/2+.017,v.hf-.25,s*.24,.015,.065,.12);
    const glow=new T.Sprite(flare);
    glow.position.set(x,roof+.118,s*.45); glow.scale.setScalar(1.6);
    c.m.grp.add(glow); glows.push(glow);
    // Keep the reflective strips between wheel arches, under the handles.
    part(panel,vinyl(c.service,false),0,belt-(police ? .354:.46),s*(v.W/2+.006),
      police ? 1.81:2.34,police ? .315:.5).rotation.y=s>0?0:Math.PI;
  }
  part(panel,vinyl(c.service,true),-v.L/2-.008,belt-(police ? .157:.257),0,
    police ? .75:.91,police ? .19:.29).rotation.y=-Math.PI/2;
}
export function drawServiceLights() {
  const cycle=state.blinkT*1.46%1;
  for(let i=0;i<2;i++) {
    const phase=cycle-i*.5;
    const on=phase>=0 && phase<.36 && (phase<.14 || phase>.22);
    banks[i].emissiveIntensity=on?3.6:.06;
    for(const car of cars) if(car.m?.beacons) car.m.beacons[i].visible=on;
  }
}
