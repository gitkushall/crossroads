import * as T from 'three';
import { streetHeight } from '../../shared/island.js';
import { VT } from '../../shared/vehicles.js';
import { state } from '../../shared/state.js';
import { scene } from '../core/renderer.js';
import { GB, tex } from '../core/build.js';

// Each marker is local to the road tangent, so the painted area and the
// playable opening have the same centre, angle and width.
function marker(course,gate) {
  const {s,side,width,depth,label}=gate, p=course.at(s,side);
  const root=new T.Group(), bars=new GB();
  root.position.set(p.x,streetHeight(p.x,p.z)+.06,p.z);
  root.rotation.y=-p.h;
  const hot=0xff6832, white=0xffefc8, ink=0x0d192b;
  for(const sign of [-1,1]) {
    const z=sign*(width/2+.12);
    bars.box(0,2,z,.24,4,.24,ink);
    for(let i=0;i<7;i++) bars.box(0,.3+i*.56,z,.27,.34,.27,i%2?white:hot);
    if(depth) bars.box(depth/2,0,z,depth,.02,.24,hot);
  }
  bars.box(0,0,0,.42,.02,width,hot);
  bars.box(0,4,0,.16,.12,width+.48,hot);
  if(depth) {
    bars.box(depth,0,0,.42,.02,width,hot);
    for(let x=2;x<depth;x+=3) for(const sign of [-1,1])
      bars.box(x,0,sign*(width/2-.65),1.5,.02,.95,white);
    const floor=new T.Mesh(new T.PlaneGeometry(depth,width),
      new T.MeshBasicMaterial({color:hot,opacity:.33,transparent:true,depthWrite:false}));
    floor.rotation.x=-Math.PI/2; floor.position.x=depth/2;
    root.add(floor);
  }
  root.add(new T.Mesh(bars.build(),new T.MeshBasicMaterial({vertexColors:true})));
  const banner=tex(512,128,g=>{
    g.fillStyle='#0d192b';g.fillRect(0,0,512,128);
    g.fillStyle='#ff773e';g.fillRect(0,118,512,10);
    g.fillStyle='#fff5df';g.font='italic 900 82px system-ui';g.textAlign='center';
    g.fillText(label,256,91,465);
  });
  const sign=new T.Mesh(new T.PlaneGeometry(5,1.25),new T.MeshBasicMaterial({map:banner}));
  sign.rotation.y=-Math.PI/2;
  sign.position.set(-.14,4.26,0);
  root.add(sign);
  return root;
}

// A scored slide leaves a narrow ribbon under each rear contact patch.
// Use one bounded geometry for the run, even with lots of short slides.
function skidMarks(car) {
  const axle=VT[car.type].wx[1], wheels=car.type==='bike'?[0]:[-car.W*.4,car.W*.4];
  const geo=new T.BufferGeometry(), vertices=new T.BufferAttribute(new Float32Array(18*2048),3);
  geo.setAttribute('position',vertices);
  geo.setDrawRange(0,0);
  const rubber=new T.Mesh(geo,new T.MeshBasicMaterial({color:0x17161a,transparent:true,
    opacity:.6,side:T.DoubleSide,depthWrite:false}));
  rubber.frustumCulled=false;
  group.add(rubber);
  let start, n=0;
  return sliding=>{
    if(!sliding) {start=null;return;}
    const a=Math.cos(car.h), b=Math.sin(car.h);
    const end=wheels.map(side=>[-.1,.1].map(delta=>{
      const x=car.cx+axle*a-(side+delta)*b, z=car.cz+axle*b+(side+delta)*a;
      return [x,streetHeight(x,z)+.038,z];
    }));
    if(start) {
      if(n+6*wheels.length>vertices.count) n=0;
      const d=Math.hypot(start[0][0][0]-end[0][0][0],start[0][0][2]-end[0][0][2]);
      if(d<.12) return;
      if(d<3.5) for(let i=0;i<wheels.length;i++) {
        const [l,r]=start[i], [u,v]=end[i];
        for(const point of [l,r,u,r,u,v]) vertices.setXYZ(n++,...point);
      }
      vertices.needsUpdate=true;
      geo.setDrawRange(0,Math.max(n,geo.drawRange.count));
    }
    start=end;
  };
}

let active, group, marks;
const markers=new Map();
function dispose(root) {
  root.traverse(m=>{
    if(!m.isMesh) return;
    m.geometry.dispose();
    m.material.map?.dispose();
    m.material.dispose();
  });
}
function updateGates(r) {
  const {next,spec}=r.challenge;
  for(const [index,mesh] of markers) if(index<next) {
    group.remove(mesh);dispose(mesh);markers.delete(index);
  }
  // Never draw a later lap's checkpoint on top of this one, and keep
  // the canvas textures for only the next three gates on the GPU.
  for(let i=next;i<Math.min(next+3,spec.gates.length);i++) {
    const gate=spec.gates[i], near=gate.s-r.me.s<360;
    if(near && !markers.has(i)) {
      const mesh=marker(r.course,gate);
      group.add(mesh);markers.set(i,mesh);
    }
    if(markers.has(i)) markers.get(i).visible=near;
  }
}
function clearCircuit() {
  if(group) {
    scene.remove(group);
    dispose(group);
    group=null;
  }
  markers.clear();marks=null;active=null;
}
// Returning directly to the showroom skips the city draw loop.
document.addEventListener('racechange',()=>{if(active && active!==state.race) clearCircuit();});
export function drawCircuit() {
  const {course,challenge}=state.race || {};
  if(active===state.race) {
    if(marks) marks(challenge.sliding);
    if(challenge) updateGates(state.race);
    return;
  }
  clearCircuit();
  active=state.race;
  if(!course) return;
  group=new T.Group();
  scene.add(group);
  const decals=new GB(), gantry=new GB(), points=course.at(0);
  const add=(batch,material)=>{
    const mesh=new T.Mesh(batch.build(),material);
    group.add(mesh);
    return mesh;
  };
  const dark=0x101a29, cream=0xfff8e5, orange=0xff652d;
  if(challenge) {
    if(challenge.spec.id==='slide') marks=skidMarks(state.race.me.car);
    updateGates(state.race);
  } else {
    // The first straight of every layout faces east.
    const {x,z}=points;
    for(let i=0;i<24;i++) for(let j=0;j<3;j++)
      decals.box(x+(j-1)*.56,.032,z+(i-11.5)*.56,.56,.01,.56,(i+j)%2?cream:dark);
    for(const sign of [-1,1]) {
      gantry.box(x,2.55,z+sign*7.45,.55,5.1,.55,dark);
      for(let i=0;i<4;i++) gantry.box(x,.5+i*.65,z+sign*7.45,.57,.32,.57,orange);
    }
    gantry.box(x,5.45,z,.55,1.23,15.5,dark);
    gantry.box(x,4.84,z,.6,.08,15.5,orange);
    add(gantry,new T.MeshStandardMaterial({vertexColors:true})).castShadow=true;
    const banner=tex(1024,128,g=>{
      g.fillStyle='#111b2a';g.fillRect(0,0,1024,128);
      g.fillStyle='#fff5df';g.textAlign='center';g.font='italic 900 84px system-ui';
      g.fillText('CROSSROADS',512,94,630);
      for(const a of [12,862]) for(let i=0;i<5;i++) for(let j=0;j<4;j++)
        if((i+j)%2===0) g.fillRect(a+i*30,4+j*30,30,30);
    });
    const sign=new T.Mesh(new T.PlaneGeometry(9.6,1.15),new T.MeshBasicMaterial({map:banner}));
    sign.rotation.y=-Math.PI/2;
    sign.position.set(x-.29,5.47,z);
    group.add(sign);
  }

  // Closer chevrons lead into each bend. Amber marks the braking zone.
  for(let s=5;s<course.len-4;) {
    // Keep the centreline clear through the slalom but guide each corner.
    if(challenge?.spec.id==='slalom' && course.turn(s).distance>48) {
      s+=6; continue;
    }
    const bend=course.turn(s), turn=bend.distance<=0;
    const tint=turn?0xff923a:bend.distance<43?0xffb535:0x19eddd;
    const p=course.at(s), a=Math.cos(p.h), b=Math.sin(p.h);
    const pt=(u,v)=>{
      const x=p.x+u*a-v*b,z=p.z+u*b+v*a;
      return [x,.047+streetHeight(x,z),z];
    };
    for(const side of [-1,1]) {
      const v=[pt(.92,0),pt(-.24,side*.95),pt(-.9,side*.95),pt(.28,0)];
      if(side>0) v.reverse();
      decals.quad(...v,[[0,0],[0,1],[1,1],[1,0]],tint);
    }
    s+=turn?3.4:bend.distance<43?5:9;
  }
  add(decals,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
}
