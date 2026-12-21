import * as T from 'three';
import { sky3 } from '../../shared/state.js';
import { WET, reflective } from './environment.js';
import { glowTex } from './textures.js';
import { rot, PI } from '../../shared/layout.js';
import { parks, fitPlot, localDistance, LOCAL_SIDE } from '../../shared/island.js';
import { WALLS, post } from '../../shared/solids.js';
import { GB, UCYL, tex } from '../core/build.js';
import { MAT, LOT_MATS, addMesh } from './materials.js';
import { LAMP_MAT, LAMPS } from './furniture.js';

const iron=0x24393e, limestone=0xd5c8b1, copper=0x48796f, timber=0x995839;
const sphere=new T.SphereGeometry(1,8,5), cone=new T.ConeGeometry(1,1,12);
const palettes=[
  [0xa74d45,0xf2dec0,0x613739],[0x236659,0xeee0c7,0x305859],
  [0x444f73,0xd9d8cd,0x403d50],[0xb76a36,0xdfcdab,0x45505b]
];
let refreshClock;
export function updateDistricts() { refreshClock?.(); }

// Eight shop windows and enamel street plates share one texture.
function arcadeAtlas() {
  const names=['HART & CO.','BAY VIEW','THE CRESCENT','GARDEN MEWS','CROWN HOUSE','THE ARCADE','PIER COURT','HARBOUR ROW'];
  const map=tex(2048,2048,g=>{
    for(let i=0;i<8;i++){
      g.save();g.translate((i%4)*512,Math.floor(i/4)*512);
      const dark=['#223945','#313341','#193f37','#45252b'][i%4];
      const glass=g.createLinearGradient(0,0,512,512);
      glass.addColorStop(0,'#293841');glass.addColorStop(.53,i%3?'#756854':'#52666b');glass.addColorStop(1,dark);
      g.fillStyle=glass;g.fillRect(0,0,512,512);
      for(let j=0;j<4;j++) {
        const y=213+j*84;
        for(let l=0;l<22;l++){
          const height=23+(j*73+l*3+i*2)%41;
          g.fillStyle=['#cc8c54','#613637','#e2bd89','#b4b399','#667960','#926343'][(j*l+i+l)%6];
          g.fillRect(18+l*22,y-height,17,height);
          g.fillStyle='#eadaba';g.fillRect(19+l*22,y-height+6,15,3);
        }
        g.fillStyle=dark;g.fillRect(0,y,512,11);
      }
      for(const x of [120,390]){
        g.strokeStyle=dark;g.lineWidth=4;g.beginPath();g.moveTo(x,0);g.lineTo(x,110);g.stroke();
        const glow=g.createRadialGradient(x,120,5,x,120,165);
        glow.addColorStop(0,'#fff3bc');glow.addColorStop(1,'#ffb76600');
        g.fillStyle=glow;g.fillRect(x-165,0,330,290);
        g.fillStyle=dark;g.beginPath();g.arc(x,115,29,PI,2*PI);g.fill();
      }
      g.fillStyle='#b4def433';g.beginPath();g.moveTo(100,0);g.lineTo(350,0);g.lineTo(108,512);g.lineTo(0,512);g.lineTo(0,273);g.fill();
      g.fillStyle=dark;g.fillRect(247,0,18,512);g.fillRect(0,68,512,12);
      g.restore();
      const y=1024+i*128;
      g.fillStyle=dark;g.fillRect(0,y,1024,128);
      g.strokeStyle='#d3bc86';g.lineWidth=4;g.strokeRect(9,y+8,1006,112);
      g.fillStyle='#f6e9ce';g.textAlign='center';g.font='bold 72px Georgia';g.fillText(names[i],512,y+88,940);
    }
    ['SOUTH QUAY','EAST QUAY','NORTH QUAY','WEST QUAY'].forEach((title,i)=>{
      const y=1024+256*i;
      g.fillStyle='#164941';g.fillRect(1024,y,1024,256);
      g.lineWidth=7;g.strokeStyle='#faf3da';g.strokeRect(1034,y+10,1004,236);
      g.fillStyle='#fff';g.font='bold 78px Arial';g.fillText('↑  '+title,1536,y+104);
      g.fillStyle='#ffdc70';g.font='bold 66px Arial';g.fillText(parks[i].name+'  ←',1536,y+203);
    });
  });
  return new T.MeshStandardMaterial({map,roughness:.39,metalness:.18,emissiveMap:map,emissive:0xffe0ad});
}

export function buildDistricts(building,tree) {
  const details=arcadeAtlas();
  const wash=new T.MeshBasicMaterial({map:glowTex,color:0xffbd69,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  const fountain=new T.MeshStandardMaterial({color:0x88cdda,roughness:.13,metalness:.28,transparent:true,opacity:.87,emissive:0x41c9eb});
  const glassLight=new T.MeshStandardMaterial({color:0x62a39e,roughness:.13,metalness:.46,transparent:true,opacity:.62,side:T.DoubleSide,emissive:0xffcb78});
  reflective.add(wash);
  const faces=tex(512,512,g=>{
    g.fillStyle='#fbeccd';g.fillRect(0,0,512,512);
    g.translate(256,256);g.fillStyle='#152c32';g.font='bold 50px Georgia';
    g.textBaseline='middle';g.textAlign='center';
    for(let i=0;i<60;i++){
      if(i%5===0) g.fillText(String(i/5||12),0,-181);
      g.fillRect(-3,-234,6,i%5===0?24:11);
      g.rotate(PI/30);
    }
  });
  const dial=faces.image.getContext('2d');
  const dialBase=dial.getImageData(0,0,512,512);
  let minute=-1;
  refreshClock=()=>{
    details.emissiveIntensity=.05+sky3.night*.78;
    wash.opacity=sky3.night*.48;
    fountain.emissiveIntensity=sky3.night*.72;
    glassLight.emissiveIntensity=sky3.night*.55;
    clock.emissiveIntensity=.25+sky3.night*2;
    tower.emissiveIntensity=sky3.night*.62;
    const m=Math.floor(sky3.hour*60);
    if(m===minute) return;
    minute=m;
    dial.putImageData(dialBase,0,0);
    for(const [cycle,length,w] of [[720,120,19],[60,163,11]]) {
      dial.save();dial.rotate(m*2*PI/cycle);
      dial.fillRect(-w/2,-length,w,length+24);dial.restore();
    }
    faces.needsUpdate=true;
  };
  const clock=new T.MeshStandardMaterial({map:faces,emissiveMap:faces,emissive:0x786444});
  const tower=new T.MeshStandardMaterial({emissive:0xffd598});
  refreshClock();
  for(const {k,name} of parks) {
    const [accent,trim,roof]=palettes[k], angle=k*PI/2;
    const panels=new GB();
    function art(x,y,z,w,h,dir,u,v,width,height) {
      function pos(dx,dy) {
        const [a,b]=rot(k,x+dir*dx,z);
        return [a,y+dy,b];
      }
      const a=(u+2)/2048,b=(u+width-2)/2048,t=1-(v+2)/2048,l=1-(v+height-2)/2048;
      panels.quad(pos(-w/2,-h/2),pos(w/2,-h/2),pos(w/2,h/2),pos(-w/2,h/2),[[a,l],[b,l],[b,t],[a,t]],0xffffff);
    }
    const stone=new GB(), grass=new GB(), paths=new GB(), lighting=new GB();
    function box(x,y,z,w,h,d,c,ry=0,b=stone) {
      const [a,f]=rot(k,x,z);b.box(a,y,f,w,h,d,c,angle+ry);
    }
    function obj(geo,x,y,z,w,h,d,c,rx=0,rz=0) {
      const [a,f]=rot(k,x,z);stone.put(geo,a,y,f,angle,w,h,d,c,rx,rz);
    }
    function slab(b,x,z,w,d,y=.023) {
      const v=[[x,z],[x,z+d],[x+w,z+d],[x+w,z]].map(([u,l])=>rot(k,u,l));
      b.quad(...v.map(([a,f])=>[a,y,f]),v.map(([a,f])=>[a/4,-f/4]),0xffffff);
    }
    function bounds(x,z,w,d) {
      const [a,b]=rot(k,x-w/2,z-d/2),[c,e]=rot(k,x+w/2,z+d/2);
      return [Math.min(a,c),Math.min(b,e),Math.max(a,c),Math.max(b,e)];
    }
    function solid(x,z,w,d) {WALLS.push(bounds(x,z,w,d));}
    function lamp(x,z) {
      const [a,f]=rot(k,x,z);
      if(localDistance(a,f)<LOCAL_SIDE) return;
      post(a,f,.17);obj(UCYL,x,2.25,z,.08,4.5,.08,iron);
      obj(UCYL,x,.35,z,.18,.7,.18,iron);
      obj(cone,x,5.18,z,.49,.48,.49,iron);
      box(x,4.7,z,.44,.58,.44,0xffffff,0,lighting);
      LAMPS.push([a,4.6,f,0]);
    }
    // Street-facing bay windows, recessed doors, chimney pots and cornices.
    // The larger wall/roof batches share the existing city's facade materials.
    function terrace(x,z,w,d,h,front) {
      const [x0,z0,x1,z1]=fitPlot(...bounds(x,z,w,d),LOCAL_SIDE+1.6);
      if(Math.min(x1-x0,z1-z0)<12) {
        tree(...rot(k,x,z),1);
        return;
      }
      [x,z]=rot(-k,(x0+x1)/2,(z0+z1)/2);
      [w,d]=k%2?[z1-z0,x1-x0]:[x1-x0,z1-z0];
      // The ground-floor stone course wraps 24 cm past the masonry.
      building(x0,z0,x1,z1,h,.24);
      const face=z+front*d/2;
      const variant=Math.abs(Math.round(x+z*7+3*k))%8;
      art(x,3.62,face+front*.63,5.5,.69,front,0,1024+128*variant,1024,128);
      box(x,3.62,face+front*.48,5.63,.79,.28,iron);
      for(const y of [.35,3.8,h-.4]) box(x,y,z,w+.48,.32,d+.48,trim);
      for(const s of [-1,1]) {
        box(x+s*(w/2-.3),h/2,face,.57,h,.43,trim);
        box(x+s*(w/2-2),h+1.1,z,1.4,2.2,.9,accent);
        for(const t of [-.36,.36]) obj(UCYL,x+s*(w/2-2)+t,h+2.42,z,.19,.64,.19,0x8a4935);
      }
      box(x,1.55,face,2.65,3.1,.34,trim);
      box(x,1.42,face+front*.19,2.12,2.84,.13,iron);
      for(const s of [-1,1]) box(x+s*.49,1.84,face+front*.27,.84,1.52,.05,0x517481);
      box(x,3.19,face+front*.63,3.25,.32,1.38,accent);
      for(let u=-w/2+2.3;u<w/2-1.5;u+=3.35) {
        if(Math.abs(u)<2.6) continue;
        box(x+u,1.91,face,2.36,2.32,.4,iron);
        art(x+u,1.91,face+front*.218,2.13,2.08,front,(variant%4)*512,Math.floor(variant/4)*512,512,512);
        if(h>11 && Math.abs(u)<7) {
          box(x+u,7.08,face+front*.42,2.7,.17,1.04,trim);
          box(x+u,8.06,face+front*.91,2.69,.09,.09,iron);
          for(let n=-3;n<=3;n++) box(x+u+n*.43,7.58,face+front*.91,.046,.97,.046,iron);
        }
        box(x+u,.72,face+front*.16,2.58,.18,.62,trim);
        solid(x+u,face+front*.16,2.58,.62);
        box(x+u,3.14,face+front*.5,2.5,.16,1.12,accent);
      }
      if(h<19) {
        for(const s of [-1,1]) {
          const [a,b]=rot(k,x,z+s*d*.25);
          stone.put(new T.BoxGeometry(1,1,1),a,h+1.38,b,angle,w+.24,.23,Math.hypot(d/2,2.8),roof,s*Math.atan2(2.8,d/2));
        }
      }
    }
    // Each sector owns its clockwise corner, avoiding overlapping lots.
    slab(paths,11.5,208,147,76);
    slab(paths,-158,208,146.5,76);
    slab(paths,159,160,125,124);
    slab(paths,111,160,48,48);
    slab(paths,-159,160,48,48);
    for(const sign of [-1,1]) {
      for(const z of [225,266]) {
        terrace(sign*31,z,36,29,14+((k+z)%4)*3,z>245?1:-1);
      }
      for(const x of [70,102,136]) {
        if(sign>0 && x!==136) continue;
        terrace(sign*x,265,26,34,11+((x+k)%4)*3.5,1);
        terrace(sign*x,226,26,28,14+(k%3)*3,-1);
      }
      terrace(sign*134,182,37,36,14+k*3,-1);
      slab(paths,sign>0?12:-256,308,244,46);
      for(let i=0;i<7;i++) {
        const x=sign*(31+i*34);
        if(i===2 || i===5) {
          slab(grass,x-15,309,30,44,.031);
          for(const dx of [-8,8]) tree(...rot(k,x+dx,331),.96);
          slab(paths,x-1.5,308,3,47,.042);
        } else terrace(x,329,30,35,10.5+((i+k)%3)*3.5,-1);
      }
      for(let u=36;u<260;u+=32) {
        lamp(sign*u,286);
        if(u>120) tree(...rot(k,sign*u,306),.93);
      }
    }
    for(let row=0;row<3;row++) for(let i=0;i<3;i++){
      const x=180+i*40,z=179+row*41;
      if(i===1 && row===1) {
        slab(grass,x-17,z-17,34,34,.031);
        for(const dx of [-10,10]) tree(...rot(k,x+dx,z),1.2);
      } else terrace(x,z,32,32,(k===1?28:14)+((i+row*3+k)%5)*3.5,row===0?-1:1);
    }
    // Garden promenades. Clear central axes connect the gates and the landmark.
    const x=93,z=245;
    slab(grass,55,210,72,72,.032);
    slab(paths,90,208,6,77,.041);
    slab(paths,52,242,79,6,.042);
    slab(paths,80,232,26,26,.043);
    for(const a of [-1,1]) for(const b of [-1,1]) {
      const u=x+22*a,v=z+22*b;
      tree(...rot(k,u,v),1.13);
      tree(...rot(k,u-7*a,v+6*b),.76);
      lamp(x+11*a,z+11*b);
      const bx=x+16*a,bz=z+4*b;
      solid(bx,bz,2.4,.8);
      for(const s of [-1,1]) box(bx+s*.91,.29,bz,.13,.55,.68,iron);
      for(let j=0;j<5;j++) box(bx,.55,bz-.3+j*.15,2.4,.09,.12,timber);
      for(let j=0;j<3;j++) box(bx,.74+j*.15,bz+.33*b,2.4,.13,.09,timber);
      const fx=x+6*a,fz=z+20*b;
      solid(fx,fz,3.2,13);
      box(fx,.17,fz,3.2,.34,13,limestone);
      box(fx,.36,fz,2.94,.11,12.74,0x604432);
      for(let j=0;j<21;j++) {
        const px=fx+Math.sin(j*1.93)*.8,pz=fz-5.9+j*.59;
        obj(sphere,px,.64,pz,.73,.42,.7,0x416e38);
        for(let n=0;n<3;n++) obj(sphere,px+.34*Math.cos(n*2),1,pz+.32*Math.sin(n*2),.17,.16,.17,[0xfcba47,0xe46c78,0xece1cb,0xb591d4][(k+j)%4]);
      }
    }
    const pools=new GB(), disc=new T.PlaneGeometry(1,1).rotateX(-PI/2);
    for(const [u,v] of [[0,-10],[10,0],[0,10],[-10,0]]) {
      const [a,b]=rot(k,x+u,z+v);
      pools.put(disc,a,.066,b,0,13,1,13,0xffffff);
      for(const side of [-1,1]) {
        const px=x+u+(u?0:side*3.3),pz=z+v+(v?0:side*3.3);
        post(...rot(k,px,pz),.12);
        obj(UCYL,px,.34,pz,.112,.65,.112,iron);
        box(px,.7,pz,.16,.195,.16,0xffffff,0,lighting);
        obj(UCYL,px,.81,pz,.124,.05,.124,iron);
      }
    }
    addMesh(pools.build(),wash,false,false);
    if(k===0) {
      solid(x,z,10.8,10.8);
      obj(UCYL,x,.31,z,5.4,.65,5.4,limestone);
      obj(UCYL,x,.66,z,5,.12,5,0x458e9a);
      for(let i=0;i<3;i++) {
        obj(UCYL,x,1+i*1.1,z,.42,1.4,.42,limestone);
        obj(UCYL,x,1.6+i*1.1,z,2.8-i*.85,.21,2.8-i*.85,limestone);
      }
      obj(sphere,x,4.38,z,.48,.48,.48,0xc39846);
      // Ballistic water jets with flowing highlights.
      const jets=new GB();
      for(let j=0;j<12;j++) {
        const arc=new T.QuadraticBezierCurve3(new T.Vector3(1,3.9,0),new T.Vector3(2.65,5.2,0),new T.Vector3(4.3,.64,0));
        jets.put(new T.TubeGeometry(arc,18,.056,6),x,0,z,j*PI/6,1,1,1,0xffffff);
      }
      const water=fountain;
      water.onBeforeCompile=shader=>{
        shader.uniforms.flow=WET.uTime;
        shader.vertexShader='varying float jet;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n jet=uv.x;');
        shader.fragmentShader='uniform float flow; varying float jet;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb+=.34*pow(.5+.5*sin(91.*jet-flow*45.),5.);');
      };
      addMesh(jets.build(),water,false,false);
    } else if(k===1) {
      solid(x,z,18,14);
      box(x,.41,z,18,.82,14,limestone);
      const [u,v]=rot(k,x,z);
      const glass=new T.CylinderGeometry(7,7,18,24,1,false,0,PI);
      glass.rotateZ(PI/2);glass.rotateX(-PI/2);glass.rotateY(angle);glass.translate(u,.8,v);
      addMesh(glass,glassLight,false,true);
      for(let i=-9;i<=9;i+=3) {
        const rib=new T.TorusGeometry(7,.12,5,24,PI).rotateY(PI/2);
        obj(rib,x+i,.8,z,1,1,1,copper,0,0);
      }
      for(let i=0;i<=12;i++) {
        const a=PI*i/12;
        box(x,.8+7*Math.sin(a),z+7*Math.cos(a),18,.11,.11,copper);
      }
      for(const side of [-1,1]) {
        const cap=new T.CircleGeometry(7,32,0,PI).rotateY(PI/2).rotateY(angle);
        const [a,b]=rot(k,x+9*side,z);
        cap.translate(a,.8,b);addMesh(cap,glassLight,false,true);
        for(let i=-6;i<=6;i+=2) {
          const h=Math.sqrt(49-i*i);
          box(x+9*side,.8+h/2,z+i,.12,h,.12,copper);
        }
      }
      for(let i=-7;i<=7;i+=3) {
        tree(...rot(k,x+i,z),.8);
        for(const s of [-1,1]) {
          box(x+i,1.2,z+s*3,2.6,1,2,timber);
          obj(sphere,x+i,2,z+s*3,1.38,.78,1.16,0x44732d);
        }
      }
    } else if(k===2) {
      solid(x,z,7,7);
      box(x,10,z,7,20,7,0x995e45);
      for(const y of [1,5,13,20,27]) box(x,y,z,8,.56,8,limestone);
      box(x,23.5,z,7,6.6,7,iron);
      const brick=tex(512,512,g=>{
        g.fillStyle='#cab39c';g.fillRect(0,0,512,512);
        for(let r=0;r<24;r++)for(let b=-1;b<10;b++) {
          g.fillStyle=['#8c4233','#a55943','#b8694e','#935341'][(b*23+r*7+28)%4];
          g.fillRect((b+r%2*.5)*51.2,r*512/24,49,19.5);
        }
      },[2,5]);
      tower.map=tower.emissiveMap=brick;
      for(let j=0;j<4;j++){
        const [a,b]=rot(k,x,z),f=new T.PlaneGeometry(5.9,5.9);
        f.translate(0,0,3.54);f.rotateY(j*PI/2);f.translate(a,23.5,b);addMesh(f,clock);
        const wall=new T.PlaneGeometry(6.88,19.7);
        wall.translate(0,0,3.506);wall.rotateY(j*PI/2);wall.translate(a,10,b);addMesh(wall,tower,true,true);
        for(const t of [-1,1]) {
          if(j<2) box(x+3.42*t,10,z+(j?3.43:-3.43),.49,20,.49,limestone);
          for(const y of [8.8,16.3]) {
            const [dx,dz]=rot(j,t*1.23,3.55);
            box(x+dx,y,z+dz,1.67,4.65,.21,limestone,j*PI/2);
            const [ox,oz]=rot(j,t*1.23,3.68);
            box(x+ox,y,z+oz,1.22,4.19,.14,iron,j*PI/2);
            for(let r=-4;r<=4;r++) box(x+ox,y+r*.42,z+oz,1.18,.08,.21,copper,j*PI/2);
          }
        }
        const [dx,dz]=rot(j,0,3.57);
        box(x+dx,2.35,z+dz,2.53,4.48,.21,limestone,j*PI/2);
        box(x+dx,2.23,z+dz,1.97,4.21,.32,timber,j*PI/2);
        box(x+dx,4.51,z+dz,3.18,.19,1.2,copper,j*PI/2);
      }
      obj(cone,x,32,z,5.6,10,5.6,copper);
      obj(sphere,x,37,z,.57,.57,.57,0xf0be57);
    } else {
      obj(UCYL,x,.04,z,8,.08,8,limestone);
      for(let i=1;i<=4;i++) obj(new T.TorusGeometry(i*1.6,.042,4,36).rotateX(PI/2),x,.081,z,1,1,1,accent);
      for(let i=0;i<12;i++){
        const u=x+6.8*Math.cos(i*PI/6),v=z+6.8*Math.sin(i*PI/6);
        post(...rot(k,u,v),.23);
        obj(UCYL,u,2.6,v,.17,5.2,.17,iron);
        obj(UCYL,u,4.75,v,.38,.5,.38,trim);
        obj(UCYL,u,.42,v,.34,.86,.34,trim);
        const a=(i+.5)*PI/6;
        box(x+6.56*Math.cos(a),4.86,z+6.56*Math.sin(a),.19,.48,3.62,iron,a);
        for(let j=-2;j<=2;j++)
          box(x+6.56*Math.cos(a)+j*.52*Math.sin(a),4.42,z+6.56*Math.sin(a)-j*.52*Math.cos(a),.14,.53,.14,trim,a);
      }
      for(let i=0;i<48;i++) {
        const a=i*PI/24;
        box(x+6.7*Math.cos(a),4.13-.2*Math.sin(i*PI/4),z+6.7*Math.sin(a),.14,.18,.14,0xffffff,0,lighting);
      }
      obj(cone,x,6.7,z,8.3,3.65,8.3,copper);
      obj(sphere,x,8.7,z,.38,.38,.38,0xedbc57);
    }
    const sign=tex(512,112,g=>{
      g.fillStyle='#194438';g.fillRect(0,0,512,112);g.strokeStyle='#e0bd71';g.lineWidth=4;g.strokeRect(7,7,498,98);
      g.fillStyle='#fff6dc';g.textAlign='center';g.font='bold 53px Georgia';g.fillText(name,256,75,480);
    });
    const board=new T.PlaneGeometry(4.8,1.05);
    const [sx,sz]=rot(k,99,283);board.rotateY(angle);board.translate(sx,1.45,sz);
    addMesh(board,new T.MeshStandardMaterial({map:sign,side:T.DoubleSide}));
    for(const t of [97,101]) {post(...rot(k,t,283),.12);box(t,.92,283,.16,1.84,.16,iron);}
    // Quay direction signs face drivers approaching the seafront.
    box(-9.96,3,266,.14,6,.14,iron);
    post(...rot(k,-9.96,266),.09);
    box(-9.96,5.24,266,4.88,1.29,.12,iron);
    art(-9.96,5.24,265.925,4.8,1.2,-1,1024,1024+256*k,1024,256);
    addMesh(panels.build(),details,false,true);
    addMesh(stone.build(),MAT.static,true,true);
    addMesh(paths.build(),LOT_MATS.paver,false,true);
    addMesh(grass.build(),LOT_MATS.grass,false,true);
    addMesh(lighting.build(),LAMP_MAT,false,false);
  }
}
