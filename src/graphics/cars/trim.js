import * as T from 'three';
import { GB, pillow } from '../core/build.js';

// Details share the original body batches and follow the existing wheelbase.
export function commercialTrim(det,t,c) {
  const end=-c.L/2, side=c.W/2;
  if(t==='truck') {
    const x=end+.004;
    det.box(x,2.025,0,.052,2.88,c.W-.11,0xabb1b2);
    for(const sign of [-1,1]) {
      const z=sign*(side/2-.01);
      det.box(x-.029,2.025,z,.022,2.77,side-.102,0xd0d3ce);
      det.box(x-.064,2,z,.045,2.63,.04,0x545b61);
      det.box(x-.089,1.31,z-sign*.12,.045,.06,.31,0x373a3c);
      for(const y of [.83,1.97,3.19]) {
        det.box(x-.043,y,sign*(side-.14),.05,.068,.25,0x636a6b);
        det.box(x-.083,y,z,.024,.102,.073,0x939693);
      }
      for(let j=0;j<7;j++)
        det.box(end+.42+j*.79,.635,sign*(side+.018),.76,.063,.015,j%2?0xf1ede0:0xc14830);
      for(const y of [.86,3.33]) det.box(end+2.9,y,sign*(side+.018),5.64,.04,.012,0x939992);
      det.box(x-.061,3.38,sign*(side-.23),.041,.062,.21,0xb64023);
      det.box(x-.04,.56,sign*.62,.055,.065,.64,0xcd442f);
      det.box(c.L/2-.48,1.96,sign*(side+.16),.15,.42,.17,0x272729);
      det.box(c.L/2-.48,2.13,sign*side,.05,.046,.41,0x383635);
    }
    det.box(x,.38,0,.16,.16,c.W-.14,0x3b4144);
    det.box(x-.092,.4,0,.022,.14,.53,0xffc941);
  } else if(t==='bus') {
    for(const sign of [-1,1]) {
      for(let j=-5;j<=5;j++) det.box(j,2.25,sign*(side+.024),.057,1.052,.025,0x292931);
      det.box(0,2.58,sign*(side+.024),11.46,.033,.027,0x252932);
      det.box(0,1.58,sign*(side+.014),11.4,.065,.017,0xc4c1ae);
      if(sign===1) for(const x of [4.62,.13]) {
        det.box(x,1.48,side+.036,1.15,2.32,.036,0x1a2025);
        for(const w of [-.26,.26]) det.box(x+w,1.54,side+.066,.456,2.09,.023,0x35434b);
      }
    }
    det.box(end-.035,.67,0,.055,.14,.49,0xf4b634);
    for(let j=0;j<5;j++) det.box(end-.016,.96+j*.09,0,.054,.047,1.5,0x272931);
  }
}

const sphere=new T.SphereGeometry(1,10,7).toNonIndexed();
const trimCache=new Map();
export const glazing=new T.MeshStandardMaterial({
  color:0x364c57,metalness:.36,roughness:.095,envMapIntensity:1.65,
  transparent:true,opacity:.62,depthWrite:false
});

export function occupiedTrim(type,c,id,detail,display=false) {
  const key=detail.id+'-'+(display?'display':id===null?'empty':id%4);
  if(trimCache.has(key)) return trimCache.get(key);
  const b=new GB(), top=.24+c.hb, mid=c.co+(c.tr-c.tf)*.5;
  const seat=mid-.19, h=top+c.ch*.49;
  const skin=[0xb07552,0xd9ac88,0x754836,0xa66d49][id%4];
  const wool=[0x49646b,0x864e49,0x354669,0x6a614c][id%4];
  const ell=(x,y,z,w,t,d,color)=>b.put(sphere,x,y,z,0,w,t,d,color);
  b.box(c.co,top+.004,0,c.cl-.1,.028,c.W-.27,0x21262b);
  for(const sign of [-1,1]) {
    const z=sign*c.W*.214;
    if(display) {
      b.put(pillow(.135,.39,.436,.06),seat,h-.19,z,0,1,1,1,0x252731,0,.15);
      b.put(pillow(.131,.146,.254,.048),seat-.025,h+.061,z,0,1,1,1,0x32333b);
      if(sign<0) {
        b.put(new T.TorusGeometry(.153,.018,8,32),mid+.39,top+.092,z,Math.PI/2,1,1,1,0x10121a);
        b.box(mid+.39,top+.092,z,.046,.045,.3,0x22232a);
      }
      continue;
    }
    ell(seat,h-.11,z,.089,.212,.227,0x242629);
    ell(seat,h+.042,z,.077,.109,.131,0x27272a);
    if(id===null || (sign>0 && id%4!==1)) continue;
    ell(mid-.028,h-.174,z,.153,.207,.225,wool);
    ell(mid,h+.012,z,.103,.132,.093,skin);
    ell(mid-.014,h+.079,z,.108,.079,.1,0x302622);
    ell(mid+.098,h+.015,z,.023,.025,.017,skin);
  }
  b.add(detail,new T.Matrix4());
  const geometry=b.build();
  trimCache.set(key,geometry);
  return geometry;
}
