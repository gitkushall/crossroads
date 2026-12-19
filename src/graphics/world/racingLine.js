import * as T from 'three';
import { streetHeight } from '../../shared/island.js';
import { state } from '../../shared/state.js';
import { scene } from '../core/renderer.js';
import { GB, tex } from '../core/build.js';

let active, group;
export function drawCircuit() {
  const course=state.race?.course;
  if(active===course) return;
  if(group) {
    scene.remove(group);
    for(const m of group.children) {
      m.geometry.dispose();
      m.material.map?.dispose();
      m.material.dispose();
    }
    group=null;
  }
  active=course;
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

  // Closer chevrons lead into each bend. Amber marks the braking zone.
  for(let s=5;s<course.len-4;) {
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
