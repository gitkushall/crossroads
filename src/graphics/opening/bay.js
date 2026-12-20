import * as T from 'three';
import { GB, tex, pillow } from '../core/build.js';
import avenue from './avenue.webp';

// A separate room for the Free Roam lobby. Batch the architecture, furniture
// and lights so the orbit doesn't have to render a second city.
export function buildBay(redraw) {
  const room=new T.Group(), shell=new GB(), lights=new GB();
  const metal=0x303842, ink=0x131922, signal=0xff6228, white=0xeaf5ff;
  const box=(...args)=>shell.box(...args);
  const glow=(...args)=>lights.box(...args);
  box(0,4.55,0,15,.18,12,0x616c79);
  for(const s of [-1,1]) {
    box(0,2.25,s*5.95,15,4.5,.16,0x434d59);
    box(0,.12,s*5.8,15,.24,.15,ink);
    box(0,4.24,s*5.38,15,.45,1.15,metal);
    glow(0,4.01,s*4.87,14.85,.09,.16,white);
    glow(0,.23,s*5.7,14.85,.026,.04,0xff8844);
    for(const x of [-6.8,-4.25,4.25,6.8]) {
      box(x,2.1,s*5.68,.48,4.2,.5,ink);
      glow(x,2.2,s*5.42,.052,3.35,.03,white);
    }
    for(let j=-11;j<=11;j++) box(j*.345,2.1,s*5.79,.31,3.7,.13,0x262e39);
    box(s*6.14,4.25,0,.22,.39,10,metal);
    glow(s*6.14,4.04,0,.15,.04,9.8,white);
    for(const z of [-3,-1.5,0,1.5,3]) {
      box(s*2.4,4.38,z,4.1,.23,.31,ink);
      glow(s*2.4,4.24,z,3.95,.07,.22,white);
    }
  }
  // Glazed street frontage, with the actual Harbour Island streetscape.
  const street=new T.TextureLoader().load(avenue,redraw);
  street.encoding=T.sRGBEncoding;
  const view=new T.Mesh(new T.PlaneGeometry(19,10.7),new T.MeshBasicMaterial({map:street,toneMapped:false}));
  view.rotation.y=-Math.PI/2;
  view.position.set(8,2.25,0);
  room.add(view);
  for(let i=-3;i<=3;i++) box(7.18,2.25,i*1.94,.16,4.5,.1,metal);
  for(const y of [.15,3.49,4.36]) box(7.18,y,0,.16,.16,12,metal);
  box(7.14,.09,0,.32,.18,12,ink);
  for(const z of [-.13,.13]) box(7.06,1.1,z,.06,.65,.055,0xabb4ba);
  // Panel sign and an illuminated service door on the opposite side.
  const sign=tex(1024,256,g=>{
    g.fillStyle='#19222f';g.fillRect(0,0,1024,256);
    g.transform(1,0,-.19,1,34,0);
    g.fillStyle='#ff692f';
    for(let i=0;i<3;i++) g.fillRect(52+i*36,58,25,110);
    g.fillStyle='#fff6e4';g.font='900 116px Arial';g.fillText('CROSSROADS',188,158,795);
    g.fillStyle='#b8c4d2';g.font='bold 31px Arial';g.fillText('H A R B O U R    I S L A N D      /      W O R K S',190,212);
  });
  const plaque=new T.Mesh(new T.PlaneGeometry(5.2,1.3),new T.MeshBasicMaterial({map:sign,toneMapped:false}));
  plaque.position.set(0,2.47,-5.66);
  room.add(plaque);
  const other=plaque.clone();other.position.z=5.66;other.rotation.y=Math.PI;room.add(other);
  box(-7.35,2.25,0,.2,4.5,12,metal);
  for(let i=0;i<22;i++) box(-7.21,.12+i*.17,0,.12,.157,7,0x596372);
  for(const s of [-1,1]) {
    box(-7,2,s*3.68,.55,4,.35,signal);
    glow(-6.71,2,s*3.68,.03,3.5,.085,white);
    // Low bench, upholstered cushions and planters beside the windows.
    if(s===1) for(const z of [2.1,2.9,3.7]) {
      shell.put(pillow(.76,.17,.79,.07),6.32,.46,z,0,1,1,1,0x844932);
      shell.put(pillow(.16,.53,.79,.075),6.61,.73,z,0,1,1,1,0x995236);
    }
    if(s===1) box(6.32,.32,2.9,.67,.12,2.48,ink);
    box(6.32,.15,2.9+s*.98,.58,.3,.08,metal);
    const x=5.95,z=s*4.78;
    box(x,.33,z,.72,.66,.72,ink);
    box(x,.61,z,.73,.035,.73,signal);
    const leaf=new T.SphereGeometry(1,7,5);
    for(let i=0;i<20;i++){
      const a=2.4*i;
      shell.put(leaf,x+.18*Math.sin(a),1.05+.2*Math.sin(i),z+.18*Math.cos(a),a,
        .102,.55,.044,i%2?0x316453:0x58804a,.24+(i%5)*.17);
    }
    // Workshop cabinets and a slatted tool wall.
    box(-5.59,.5,s*5.05,1.77,1,.75,ink);
    box(-5.59,1.04,s*5.05,1.86,.09,.81,0xadb8bf);
    for(let i=0;i<5;i++){
      box(-5.59,.17+i*.18,s*4.66,1.66,.157,.045,signal);
      box(-5.59,.214+i*.18,s*4.63,1.46,.023,.035,metal);
    }
    for(let i=0;i<10;i++)box(-5.59,1.36+.155*i,s*5.68,2.06,.134,.18,0x252b33);
    glow(-5.59,2.98,s*5.42,2,.04,.25,white);
  }
  room.add(new T.Mesh(shell.build(),new T.MeshStandardMaterial({vertexColors:true,roughness:.64,metalness:.2})),
    new T.Mesh(lights.build(),new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})));
  return room;
}
