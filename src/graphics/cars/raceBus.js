import * as T from 'three';
import { GB, tex } from '../core/build.js';
import { MAT } from '../world/materials.js';

// Keep the city fleet stock. Race buses share one set of trim and a sheet of
// numbers, with the player wearing 01 in the showroom and on every grid.
let details, markings;
const numbers=new Map();
function makeTrim() {
  const b=new GB();
  for(const [x,l,w] of [[1.6,2.6,1.8],[-3.4,2.2,1.6]]) {
    b.box(x,3.688,0,l-.21,.025,w-.25,0x393e48);
    for(let i=-7;i<=7;i++) b.box(x+i*.123,3.71,0,.052,.04,w-.2,0x858b92);
  }
  for(const s of [-1,1]) {
    b.box(-5.992,1.32,s*.95,.035,.44,.15,0x451421);
    b.box(-6.014,1.38,s*.95,.02,.15,.136,0xf04b34);
    b.box(-6.014,1.21,s*.95,.02,.058,.135,0xe8e9e2);
    b.box(5.15,2.65,s*1.39,.64,.052,.26,0x292f3a);
    b.box(5.43,2.44,s*1.491,.13,.39,.17,0x292f3a);
    b.box(5.36,2.44,s*1.491,.012,.344,.159,0x647689);
    b.box(4.76,1.014,s*1.293,1.56,.145,.025,0x202534);
    for(let j=0;j<9;j++) b.box(-4.91,.73+j*.069,s*1.295,1.20,.039,.017,0x222331);
  }
  b.box(0,3.3,0,11.05,.035,.67,0x2d3342);
  b.box(6.02,.55,0,.08,.126,1.95,0x232738);
  b.box(-6.01,.46,0,.075,.092,1.97,0x232738);
  details=b.build();
  const map=tex(1024,1024,g=>{
    g.fillStyle='#121929'; g.fillRect(0,0,1024,1024);
    for(let i=0;i<13;i++) {
      const y=i*76;
      g.fillStyle='#ffb64a';g.fillRect(0,y+2,106,72);
      g.textAlign='center';g.font='italic 1000 69px system-ui';
      g.fillStyle='#121929';g.fillText(String(i+1).padStart(2,'0'),51,y+63,91);
      g.fillStyle='#fff9e3';g.font='italic 1000 61px system-ui';
      g.fillText('CROSSROADS',357,y+59,442);
      for(let k=0;k<18;k++) for(let j=0;j<4;j++) if((j+k)%2===0)
        g.fillRect(595+18*k,y+2+18*j,18,18);
    }
  });
  markings=new T.MeshStandardMaterial({map,roughness:.45,side:T.DoubleSide});
}
export function raceBus(group,n) {
  if(!details) makeTrim();
  if(!numbers.has(n)) {
    const b=new GB();
    function decal(x,y,z,dx,dz,h,from,to) {
      const v=1-((n-1)*76+3)/1024,w=v-70/1024,u=from/1024,U=to/1024;
      b.quad([x-dx,y+h,z-dz],[x-dx,y-h,z-dz],[x+dx,y-h,z+dz],[x+dx,y+h,z+dz],
        [[u,v],[u,w],[U,w],[U,v]],0xffffff);
    }
    decal(6.049,3.006,0,0,-.925,.156,0,588);
    decal(-6.023,2.30,0,0,.88,.244,0,588);
    for(const s of [-1,1]) {
      decal(-1.48,1.064,s*1.30,s*.57,0,.392,0,106);
      decal(1.741,1.178,s*1.30,s*.951,0,.222,119,588);
      decal(-.01,3.014,s*1.297,s*5.54,0,.104,596,912);
      decal(-4.966,1.436,s*1.299,s*.632,0,.099,596,912);
    }
    numbers.set(n,b.build());
  }
  group.add(new T.Mesh(details,MAT.car),new T.Mesh(numbers.get(n),markings));
}
