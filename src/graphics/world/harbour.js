import * as T from 'three';
import { coast, QUAY, CORNER, OUTER } from '../../shared/island.js';
import { rot } from '../../shared/layout.js';
import { post, WALLS } from '../../shared/solids.js';
import { GB, UCYL, tex } from '../core/build.js';
import { MAT, LOT_MATS, addMesh } from './materials.js';
import { LAMPS, LAMP_MAT } from './furniture.js';
import { WET, reflective } from './environment.js';

function water() {
  const sea=new T.MeshStandardMaterial({color:0x337f91,roughness:.27,metalness:.19});
  sea.onBeforeCompile=s=>{
    s.uniforms.tide=WET.uTime;
    s.vertexShader='varying vec2 seaPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n seaPos=position.xz;');
    s.fragmentShader='varying vec2 seaPos; uniform float tide;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`
      vec2 p=seaPos;
      float t=tide;
      float swell=sin(dot(p,vec2(.9,2.7))+t*1.6+sin(p.x*.58));
      float wave=sin(dot(p,vec2(-2.4,4.2))-t*2.+swell);
      float chop=sin(p.x*7.2+p.y*9.6+t*3.1+wave);
      float calm=1.-smoothstep(45.,290.,length(cameraPosition.xz-p));
      normal=normalize(normal+mat3(viewMatrix)*vec3(wave*.08+chop*.042,0.,swell*.13+wave*.04)*calm);
      vec2 d=abs(p);
      float shore=max(max(d.x,d.y)-${QUAY}.0,min(d.x,d.y)-${CORNER}.0);
      diffuseColor.rgb+=vec3(.065,.16,.13)*exp(-abs(shore)*.076);
      diffuseColor.rgb+=vec3(.29)*smoothstep(.5,1.,swell*.7+wave*.35)*exp(-abs(shore)*.8);
    `);
  };
  reflective.add(sea);
  addMesh(new T.PlaneGeometry(3100,3100).rotateX(-Math.PI/2).translate(0,-1.55,0),sea,false,true);
}

export function buildHarbour(tree) {
  water();
  const land=new T.ShapeGeometry(new T.Shape(coast.map(([x,z])=>new T.Vector2(x,-z))));
  land.rotateX(-Math.PI/2);land.translate(0,-.055,0);
  const uv=land.attributes.uv;
  for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)/10,uv.getY(i)/10);
  addMesh(land,MAT.ground,false,true);
  const stone=new GB(), lights=new GB(), paving=new GB(), lawn=new GB();
  const signs=new GB();
  const letters=tex(2048,512,g=>{
    ['SOUTH','EAST','NORTH','WEST'].forEach((name,i)=>{
      const y=i*128;
      g.fillStyle='#133447';g.fillRect(0,y,2048,128);
      g.lineWidth=4;g.strokeStyle='#fdf8de';g.strokeRect(12,y+8,2024,112);
      g.textAlign='center';g.fillStyle='#fff7de';
      g.font='bold 68px sans-serif';g.fillText(name+' QUAY     /     VEHICLE FERRY',770,y+88);
      g.fillStyle='#f5bd42';g.fillRect(1480,y+13,550,102);
      g.fillStyle='#192831';g.font='bold 54px sans-serif';g.fillText('PERMIT ONLY',1755,y+84);
    });
  });
  const steel=0x24414b, chalk=0xece6d2, red=0xbc3c30;
  for(let k=0;k<4;k++) {
    const box=(b,x,y,z,w,h,d,c)=>{const [a,f]=rot(k,x,z);b.box(a,y,f,w,h,d,c,k*Math.PI/2);};
    function slab(b,x,z,w,d,y) {
      const v=[[x,z],[x,z+d],[x+w,z+d],[x+w,z]].map(([u,l])=>rot(k,u,l));
      b.quad(...v.map(([a,f])=>[a,y,f]),v.map(([a,f])=>[a/5,-f/5]),0xffffff);
    }
    // Quay wall, coping, handrails and promenade along each exposed edge.
    function rail(x,z,length,vertical=false) {
      function span(t,y,w,h,d,c) {
        box(stone,x+(vertical?0:t),y,z+(vertical?t:0),vertical?d:w,h,vertical?w:d,c);
      }
      span(length/2,-1,length,2.35,.65,0x706c64);
      span(length/2,.19,length,.16,.75,0xb8b2a4);
      for(const h of [.58,1.08]) span(length/2,h,length,.065,.065,steel);
      const n=Math.ceil(length/3);
      for(let i=0;i<=n;i++) span(i*length/n,.68,.104,.93,.104,steel);
    }
    for(const s of [-1,1]) {
      rail(s<0?-CORNER:10,QUAY,CORNER-10);
      rail(s*CORNER,CORNER,QUAY-CORNER,true);
      slab(paving,s<0?-CORNER:10,QUAY-12,CORNER-10,12,.022);
      slab(paving,s<0?-CORNER:CORNER-8,CORNER,8,QUAY-CORNER-12,.022);
      slab(lawn,s<0?-309:260,309,49,51,.009);
      for(let i=0;i<6;i++) tree(...rot(k,s*(265+7*i),i%2?353:315),.87);
      for(let i=0;i<10;i++) {
        const x=s*(32+i*25);
        tree(...rot(k,x,OUTER-10),.91);
        for(const z of [OUTER+10,QUAY-7]) {
          const [a,f]=rot(k,x,z);
          post(a,f,.14);
          box(stone,x,3,z,.13,6,.13,steel);
          box(stone,x,6,z,.68,.14,.68,steel);
          box(lights,x,5.76,z,.38,.38,.38,0xffffff);
          LAMPS.push([a,5.5,f,0]);
        }
      }
    }
    // A garden path from the coast road to the promenade.
    for(const s of [-1,1]) {
      slab(paving,s*280-1.6,307,3.2,54,.026);
      slab(paving,s<0?-309:260,332,49,3,.027);
      for(const u of [52,94,136,178,220,262]) {
        const bx=s*u, bz=QUAY-5;
        for(const dx of [-.76,.76]) {
          box(stone,bx+dx,.27,bz,.11,.54,.54,steel);
          box(stone,bx+dx,.69,bz-.26,.08,.53,.08,steel);
        }
        for(let j=0;j<4;j++) box(stone,bx,.54,bz-.19+.14*j,2,.075,.12,0x915637);
        for(let j=0;j<2;j++) box(stone,bx,.73+j*.16,bz-.28,2,.135,.07,0x915637);
        const [a,b]=rot(k,bx,bz);
        WALLS.push([a-(k%2?.32:1),b-(k%2?1:.32),a+(k%2?.32:1),b+(k%2?1:.32)]);
      }
    }
    const at=(u,h)=>{const [x,z]=rot(k,u,QUAY-3.06);return [x,h,z];};
    const v=1-k/4;
    signs.quad(at(9.9,6.33),at(-9.9,6.33),at(-9.9,7.48),at(9.9,7.48),
      [[0,v-.25],[1,v-.25],[1,v],[0,v]],0xffffff);
    // Covered ferry loading bays conceal traffic entering and leaving the simulation.
    box(stone,0,-1,QUAY+18,20,1.88,42,0x625f59);
    box(stone,0,6.9,QUAY+18,20,1.25,42,0x506476);
    box(stone,0,3.1,QUAY+38,20,6.4,.6,0x151e24);
    for(const s of [-1,1]) {
      box(stone,s*9,3,QUAY+18,2,6.6,42,0x62686d);
      const [x,z]=rot(k,s*9,QUAY+17.5);
      WALLS.push([x-(k%2?20.5:1),z-(k%2?1:20.5),x+(k%2?20.5:1),z+(k%2?1:20.5)]);
      for(let i=0;i<4;i++) box(lights,s*4,6.1,QUAY+9*i,3,.15,.35,0xffffff);
      for(let i=0;i<6;i++) box(stone,s*9,i+.5,QUAY-3.04,1.85,.8,.11,i%2?0x242728:0xfec34a);
    }
    // Moored sailing boats beyond the seawall.
    for(let j=0;j<3;j++) {
      const x=-125+j*106+k*12,z=QUAY+24+(j+k)%3*14;
      if(Math.abs(x)<20) continue;
      box(stone,x,-1.22,z,8,.98,2.65,j%2?0x1c394c:chalk);
      box(stone,x,-.59,z,6.9,.29,2.32,chalk);
      box(stone,x,.03,z,2.9,1.04,1.98,0xc1d6d6);
      box(stone,x,4,z,.09,9.6,.09,steel);
      const sail=[[x,8.6],[x-3.9,.9],[x,.9]].map(([u,h])=>{const [a,b]=rot(k,u,z);return [a,h,b]});
      for(let i=0;i<2;i++) {
        stone.quad(...sail,sail[2],[[0,0],[1,0],[1,1],[1,1]],chalk);
        sail.reverse();
      }
    }
  }
  // The red and white harbour light marks the south-east garden.
  const x=OUTER-2,z=OUTER+39;
  post(x,z,3);
  for(let i=0;i<6;i++) stone.put(new T.CylinderGeometry(2.8-(i+1)*.2,2.8-i*.2,3,24),x,1.5+3*i,z,0,1,1,1,i%2?red:chalk);
  stone.put(UCYL,x,18,z,0,2.4,.42,2.4,steel);
  lights.put(UCYL,x,19.15,z,0,1.49,2.05,1.49,0xffedc2);
  for(let i=0;i<10;i++) stone.box(x+1.51*Math.sin(.628*i),19.15,z+1.51*Math.cos(.628*i),.11,2.13,.11,steel);
  stone.put(new T.ConeGeometry(2.1,1.55,20),x,20.95,z,0,1,1,1,red);
  // Gallery balustrade, shaded windows and a doorway facing the path.
  for(let i=0;i<20;i++) {
    const a=i*Math.PI/10;
    stone.box(x+2.23*Math.sin(a),18.68,z+2.23*Math.cos(a),.07,1.05,.07,steel);
  }
  stone.put(new T.TorusGeometry(2.23,.065,5,32),x,19.18,z,0,1,1,1,steel,Math.PI/2);
  stone.box(x,1.23,z-2.68,1.53,2.46,.35,steel);
  for(let i=0;i<4;i++) {
    const a=i*Math.PI/2, r=2.55-i*.2;
    stone.box(x-r*Math.sin(a),4.5+3*i,z-r*Math.cos(a),.7,1.3,.24,steel,a);
  }
  addMesh(signs.build(),new T.MeshStandardMaterial({map:letters,emissiveMap:letters,emissive:0x666666}),false,true);
  addMesh(stone.build(),MAT.static,true,true);
  addMesh(lights.build(),LAMP_MAT,false,false);
  addMesh(paving.build(),LOT_MATS.paver,false,true);
  addMesh(lawn.build(),LOT_MATS.grass,false,true);
}
