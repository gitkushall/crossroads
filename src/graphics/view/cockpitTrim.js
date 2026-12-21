import * as T from 'three';
import { pillow } from '../core/build.js';

const I=new T.Matrix4(), seal=0x101216, nickel=0xa6afb8;
const curve=points=>new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
function welt(batch,points,r,color,n=20) {
  batch.add(new T.TubeGeometry(curve(points),n,r,6,false),I,color);
}

// Rounded, variable-section windscreen surround, flared into the dash and roof.
export function surround({cloth,soft,xf,tf,top,roof,hw,tw,s,liner}) {
  const p=[],idx=[],rubber=[],piping=[];
  const along=new T.Vector3(-tf,roof-top,0).normalize();
  const across=new T.Vector3(along.y,-along.x,0);
  for(let i=0;i<=20;i++) {
    const t=i/20, foot=(1-t)**9, crown=t**7, bow=Math.sin(t*Math.PI);
    const centre=new T.Vector3(xf-tf*t-.012+.021*bow,top-.036+(roof-top+.045)*t,
      s*(hw+(tw-hw)*t-.022+.009*bow));
    const width=.033+.035*foot+.024*crown, depth=.023+.017*foot+.008*crown;
    const edge=(a,b)=>{
      const v=centre.clone().addScaledVector(across,width*a);
      v.z+=depth*b;
      return v.toArray();
    };
    rubber.push(edge(.77,-s*.62));
    piping.push(edge(-.76,-s*.63));
    for(let j=0;j<16;j++){
      const theta=j*Math.PI/8;
      p.push(...edge(Math.cos(theta),Math.sin(theta)));
      if(i===20) continue;
      const a=i*16+j,b=i*16+(j+1)%16;
      idx.push(a,a+16,b,b,a+16,b+16);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  cloth.add(geo,I,liner);
  welt(soft,rubber,.006,seal);
  welt(soft,piping,.004,0x313438);
  // Continue the weather strip into the headliner and over the door sill.
  const end=xf-tf;
  welt(soft,[[end-.39,roof-.027,s*(tw-.043)],[end-.08,roof-.027,s*(tw-.043)],
    [end+.006,roof-.022,s*(tw-.018)]],.006,seal);
  welt(soft,[[xf-.005,top-.009,s*(hw-.03)],[xf-.14,top+.002,s*(hw-.039)],
    [xf-.37,top+.005,s*(hw-.043)],[xf-.69,top+.004,s*(hw-.043)]],.009,seal);
}

// The lip follows the cluster, then sweeps back towards each door.
export function dashDetail({soft,metal,gloss,dx,xf,top,hw,ez,accent}) {
  // Seal the painted window sill and curve it into the lower windscreen.
  for(const s of [-1,1]){
    soft.put(pillow(1.62,.035,.076,.016),xf-.8,top-.008,s*(hw-.004),0,1,1,1,seal);
    welt(soft,[[xf-.083,top+.01,s*(hw-.03)],[xf-.037,top+.012,s*(hw-.06)],
      [xf-.022,top+.009,s*(hw-.14)],[xf-.022,top+.009,0]],.009,seal);
  }
  const hood=[];
  for(let i=0;i<=32;i++){
    const a=i*Math.PI/32;
    hood.push([dx-.076+.038*Math.cos(a)**2,top-.045+.151*Math.sin(a),ez+.217*Math.cos(a)]);
  }
  welt(soft,hood,.0045,seal,36);
  welt(metal,hood.map(([x,y,z])=>[x-.0015,y+.002,z]),.0012,nickel,36);
  for(const s of [-1,1]) {
    const z=s*(hw-.127);
    // Circular side demister, concentric bezel and recessed vanes.
    const base=dx+.153;
    const disc=new T.CylinderGeometry(.047,.047,.006,32);
    gloss.add(disc,new T.Matrix4().makeTranslation(base,top+.031,z),seal);
    metal.put(new T.TorusGeometry(.047,.002,6,36),base,top+.034,z,0,1,1,1,nickel,Math.PI/2);
    for(let k=-3;k<=3;k++) soft.box(base+k*.011,top+.035,z,.004,.004,
      2*Math.sqrt(.045**2-(k*.011)**2),0x41464c);
    const line=[[dx+.047,top+.022,s*(hw-.063)],[dx+.095,top+.032,s*(hw-.052)],
      [dx+.197,top+.028,s*(hw-.052)],[xf-.063,top+.006,s*(hw-.056)]];
    welt(soft,line,.002,accent);
  }
  // The polished trim wraps around the passenger side and returns to the screen.
  const arc=[[dx-.019,top-.072,.15],[dx-.028,top-.072,.28],
    [dx-.036,top-.055,hw*.61],[dx-.031,top-.046,hw-.19],[dx-.021,top-.065,hw-.059]];
  welt(soft,arc,.012,seal,30);
  welt(metal,arc.map(([x,y,z])=>[x-.011,y+.002,z]),.003,nickel,30);
  // Recess the defroster grille along the base of the glass.
  for(let k=0;k<3;k++){
    const x=xf-.048-k*.013;
    soft.box(x,top+.003+k*.001,0,.008,.004,1.26*hw,seal);
  }
}

// A rounded aperture keeps the reflection inside the rim, including at oblique angles.
export function aperture(w,h,r) {
  const shape=new T.Shape(),x=w/2,y=h/2;
  shape.moveTo(-x+r,-y);
  shape.lineTo(x-r,-y); shape.quadraticCurveTo(x,-y,x,-y+r);
  shape.lineTo(x,y-r); shape.quadraticCurveTo(x,y,x-r,y);
  shape.lineTo(-x+r,y); shape.quadraticCurveTo(-x,y,-x,y-r);
  shape.lineTo(-x,-y+r); shape.quadraticCurveTo(-x,-y,-x+r,-y);
  const g=new T.ShapeGeometry(shape,6),uv=g.attributes.uv;
  for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)/w+.5,uv.getY(i)/h+.5);
  return g;
}

export function wheelTrim(wb,wm,R,sport) {
  const leather=0x202328,thread=sport?0xc95232:0x81858b;
  wb.put(new T.TorusGeometry(R,.017,16,80),0,0,0,Math.PI/2,1,1,1,leather);
  // Recessed inner seam with short diagonal stitches around the leather wrap.
  wb.put(new T.TorusGeometry(R-.012,.0014,6,80),-.012,0,0,Math.PI/2,1,1,1,seal);
  const stitch=new T.CylinderGeometry(.00085,.00085,.006,5,1,true);
  for(let i=0;i<120;i++){
    const a=i*Math.PI/60;
    const m=new T.Matrix4().makeRotationX(a);
    m.multiply(new T.Matrix4().makeTranslation(-.0126,R-.012,0));
    m.multiply(new T.Matrix4().makeRotationZ(.76)).multiply(new T.Matrix4().makeRotationX(1.06));
    wb.add(stitch,m,thread);
  }
  if(sport) wb.put(new T.TorusGeometry(R,.0178,12,5,.083).rotateZ(Math.PI/2-.0415),
    0,0,0,Math.PI/2,1,1,1,thread);
  // Swept spokes and inset switch pods on each side of the airbag.
  for(const s of [-1,1]){
    welt(wb,[[.002,-.013,s*.042],[.007,-.009,s*.105],[.003,-.001,s*(R-.009)]],.021,leather,10);
    welt(wm,[[-.014,-.032,s*.045],[-.012,-.026,s*.115],[-.01,-.009,s*(R-.009)]],.004,nickel,12);
    wb.put(pillow(.018,.042,.066,.008),-.013,-.004,s*.103,0,1,1,1,seal);
    for(let j=-1;j<=1;j++){
      const z=s*(.103+j*.019);
      wb.put(pillow(.006,.024,.016,.002),-.023,-.004,z,0,1,1,1,0x383b40);
      wm.box(-.0265,-.004,z,.001,.0015,.008,nickel);
      if(j===1) wm.box(-.0265,-.004,z,.001,.008,.0015,nickel);
    }
    welt(wb,[[.005,-.04,s*.036],[.006,-.107,s*.019],[0,-R+.009,s*.023]],.013,leather);
    welt(wm,[[-.009,-.04,s*.034],[-.008,-.104,s*.018],[-.008,-R+.01,s*.022]],.004,nickel);
  }
  wb.put(new T.SphereGeometry(1,36,18),-.006,-.006,0,0,.033,.066,.078,0x292c31);
  wm.put(new T.TorusGeometry(.021,.002,8,36),-.039,-.005,0,Math.PI/2,1,1,1,nickel);
  for(let j=-1;j<=1;j++) wm.put(pillow(.003,.018,.004,.001),-.04,-.005,j*.008,0,1,1,1,nickel,.34);
}
