// Sport bike in vehicle space (+X forward). Share the chassis and rider
// geometry across the grid and the garage display.
import * as T from 'three';
import { VT } from '../../shared/vehicles.js';
import { GB, UP } from '../core/build.js';
import { MAT } from '../world/materials.js';
import { HEAD, TAIL_OFF, IND_OFF, paintMat, smooth } from './carModels.js';

const {wx,R}=VT.bike;
const black=0x191e26, rubber=0x232630, alloy=0x929da8, steel=0x535f6c;
const leather=0x303444, ivory=0xf8f4e5, gold=0xe6a334, blue=0x436a88;
const ball=new T.SphereGeometry(1,18,12);
const dot=(b,colour,x,y,z,a,h,w,angle=0)=>b.put(ball,x,y,z,0,a,h,w,colour,0,angle);
function tube(b,colour,start,end,r,tip=r) {
  const a=new T.Vector3(...start), d=new T.Vector3(...end).sub(a);
  const length=d.length(), mid=a.addScaledVector(d,.5);
  const rot=new T.Quaternion().setFromUnitVectors(UP,d.normalize());
  b.add(new T.CylinderGeometry(tip,r,length,12),
    new T.Matrix4().compose(mid,rot,new T.Vector3(1,1,1)),colour);
}
// Elliptical cross-sections define the swept fairings, seat and fuel tank.
function skin(b,colour,rings) {
  const shape=rings.map(([x,y,h,w])=>Array.from({length:20},(_,i)=>{
    const t=i*Math.PI/10;
    return [x,y+h*Math.cos(t),w*Math.sin(t)];
  }));
  const uv=[[0,0],[0,1],[1,1],[1,0]];
  for(let k=1;k<shape.length;k++) for(let i=0;i<20;i++) {
    const p=shape[k-1],q=shape[k],j=(i+1)%20;
    b.quad(p[i],p[j],q[j],q[i],uv,colour);
  }
}
function wheel(back) {
  const b=new GB(), tyre=back?.091:.071;
  b.add(new T.TorusGeometry(R-tyre,tyre,12,36),new T.Matrix4(),rubber);
  b.add(new T.TorusGeometry(.211,.018,8,36),new T.Matrix4(),black);
  tube(b,alloy,[0,0,-.108],[0,0,.108],.047);
  for(let j=0;j<6;j++) {
    const a=j*Math.PI/3;
    for(const s of [-1,1]) tube(b,steel,[.036*Math.cos(a),.036*Math.sin(a),0],
      [.21*Math.cos(a+s*.21),.21*Math.sin(a+s*.21),0],.016,.009);
  }
  for(const s of [-1,1]) {
    b.add(new T.TorusGeometry(.211,.004,6,36),new T.Matrix4().makeTranslation(0,0,s*.018),gold);
    const r=back?.108:.147;
    b.add(new T.RingGeometry(r-.038,r,32),new T.Matrix4().makeTranslation(0,0,s*.055).multiply(
      new T.Matrix4().makeRotationY(s<0?Math.PI:0)),alloy);
    for(let j=0;j<6;j++) {
      const a=j*Math.PI/3;
      tube(b,steel,[0,0,s*.055],[r*Math.cos(a),r*Math.sin(a),s*.055],.008);
    }
  }
  return b.build();
}
function makeParts() {
  const body=new GB(), trim=new GB(), tail=new GB(), head=new GB(), signals=[new GB(),new GB()];
  const rider=new GB(), stripes=new GB(), hands=new GB();
  // Graphite frame and engine, exposed swingarm, rear shock and chain.
  dot(trim,black,-.01,.49,0,.315,.255,.19);
  tube(trim,steel,[-.08,.49,-.202],[-.08,.49,.202],.135);
  tube(trim,gold,[-.47,.39,0],[-.31,.71,0],.055);
  for(let i=0;i<6;i++) tube(trim,black,[-.46+i*.021,.42+i*.042,-.01],
    [-.45+i*.021,.44+i*.042,-.01],.065);
  for(let i=0;i<5;i++) trim.box(.088,.49+i*.034,0,.19,.012,.406,steel);
  skin(body,0xffffff,[[-.36,.29,.008,.04],[-.15,.32,.105,.188],[.22,.36,.16,.225],
    [.33,.55,.257,.248],[.43,.713,.19,.219],[.5,.79,.035,.065]]);
  skin(body,0xffffff,[[-.30,.752,.01,.01],[-.11,.81,.127,.18],[.12,.847,.16,.223],
    [.28,.866,.109,.154],[.35,.83,.01,.01]]);
  // High tail, stepped saddle, cowl and the smoked flyscreen.
  skin(body,0xffffff,[[-.984,.905,.008,.025],[-.771,.862,.076,.142],
    [-.47,.765,.095,.154],[-.22,.715,.074,.162],[0,.69,.008,.01]]);
  skin(trim,black,[[-.82,.926,.006,.06],[-.59,.883,.052,.14],[-.45,.824,.048,.165],
    [-.20,.786,.052,.167],[-.10,.815,.01,.095]]);
  skin(body,0xffffff,[[.32,.83,.017,.03],[.48,.848,.134,.225],[.69,.885,.131,.211],
    [.87,.884,.079,.164],[.931,.865,.009,.068]]);
  skin(trim,0x273c50,[[.408,1.158,.006,.108],[.515,1.105,.049,.154],[.711,.982,.044,.151],[.8,.94,.004,.075]]);
  trim.box(.412,1.014,0,.07,.105,.255,black);
  trim.box(.374,1.021,0,.01,.068,.212,blue);
  for(let i=0;i<10;i++) trim.box(.367,1.049,-.09+i*.02,.008,.009,.015,i<7?0x66edfa:0xff862c);
  const guard=new T.TorusGeometry(.281,.087,14,30,2.3);
  // Only keep the outer arch, above the rubber.
  const pos=guard.getAttribute('position');
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i),y=pos.getY(i),r=Math.hypot(x,y);
    const radius=.343+(r-.281)*.3;
    pos.setXY(i,x*radius/r,y*radius/r);
  }
  body.add(guard,new T.Matrix4().makeTranslation(wx[0],R,0).multiply(new T.Matrix4().makeRotationZ(.47)),0xffffff);
  for(const s of [-1,1]) {
    const signal=signals[s===1?1:0];
    tube(trim,steel,[-.725,R,s*.112],[-.15,.45,s*.112],.042,.065);
    tube(trim,alloy,[-.24,.44,s*.159],[.39,.836,s*.153],.038,.056);
    tube(trim,steel,[.725,R,s*.096],[.61,.612,s*.096],.036);
    tube(trim,gold,[.61,.61,s*.096],[.455,1.018,s*.105],.031);
    trim.box(.61,.36,s*.086,.063,.129,.06,gold);
    tube(trim,black,[.442,1.002,s*.09],[.286,.958,s*.365],.019);
    tube(trim,steel,[.55,.986,s*.156],[.538,1.096,s*.33],.011);
    dot(trim,black,.53,1.096,s*.352,.049,.051,.086);
    dot(trim,blue,.49,1.096,s*.352,.012,.039,.068);
    tube(trim,black,[-.21,.436,s*.16],[-.21,.436,s*.299],.016);
    tube(trim,alloy,[-.914,.845,0],[-.904,.813,s*.183],.01);
    dot(signal,0xffffff,-.905,.812,s*.194,.027,.018,.037);
    dot(signal,0xffffff,.585,.873,s*.226,.043,.015,.018);
    dot(head,0xffffff,.866,.891,s*.099,.043,.025,.079,.17);
    dot(tail,0xffffff,-.946,.905,s*.035,.032,.021,.053);
    // Black and ivory side graphics.
    tube(trim,black,[.149,.42,s*.21],[.431,.827,s*.221],.043,.066);
    tube(trim,ivory,[.113,.369,s*.218],[.399,.715,s*.249],.011,.023);
    tube(trim,ivory,[-.78,.855,s*.142],[-.52,.781,s*.154],.011);
    for(let j=0;j<3;j++) tube(trim,steel,[.235,.51+j*.071,s*.253],[.321,.548+j*.071,s*.257],.009);
    // Tucked legs, moulded knee protectors and racing boots.
    const hip=[-.307,.901,s*.108],knee=[.051,.68,s*.245],ankle=[-.262,.524,s*.245];
    tube(rider,leather,hip,knee,.12,.087);
    dot(rider,black,...knee,.101,.106,.088);
    dot(stripes,0xffffff,.039,.695,s*.301,.068,.068,.035);
    tube(rider,leather,knee,ankle,.084,.056);
    tube(rider,black,[-.102,.59,s*.245],ankle,.083,.067);
    dot(rider,black,-.185,.486,s*.253,.144,.066,.065,.06);
    tube(rider,ivory,[-.31,.952,s*.225],[.013,.714,s*.321],.014);
    // Arms reach the clip-ons, with elbows out past the tank.
    const shoulder=[-.006,1.244,s*.171],elbow=[.071,1.016,s*.278],grip=[.307,.978,s*.302];
    tube(rider,leather,shoulder,elbow,.091,.064);
    dot(hands,black,...elbow,.072,.071,.072);
    tube(hands,leather,elbow,grip,.071,.046);
    tube(hands,ivory,[.16,1.003,s*.287],[.2,.995,s*.293],.066,.062);
    dot(hands,black,...grip,.079,.054,.058,-.1);
    dot(stripes,0xffffff,...shoulder,.09,.098,.091);
  }
  tube(trim,alloy,[-.14,.288,.145],[-.74,.54,.227],.044,.079);
  tube(trim,black,[-.43,.407,.184],[-.759,.551,.232],.071,.074);
  tube(trim,alloy,[-.728,.537,.23],[-.763,.553,.233],.076);
  tube(trim,black,[-.76,.551,.232],[-.775,.558,.233],.053);
  dot(rider,black,-.309,.911,0,.161,.113,.189);
  tube(rider,leather,[-.312,.914,0],[-.03,1.224,0],.147,.194);
  dot(rider,leather,-.075,1.212,0,.18,.158,.224,.52);
  dot(stripes,0xffffff,-.23,1.207,0,.076,.181,.169,.74);
  tube(rider,ivory,[-.284,1.015,0],[-.252,1.052,0],.17);
  // Helmet shell, chin bar, blue visor and centre stripe.
  tube(rider,black,[-.023,1.247,0],[.098,1.38,0],.107);
  dot(rider,ivory,.126,1.426,0,.166,.166,.145,-.12);
  dot(stripes,0xffffff,.118,1.429,0,.18,.169,.051,-.12);
  dot(rider,black,.189,1.422,0,.138,.089,.151,-.16);
  dot(rider,blue,.207,1.434,0,.13,.065,.149,-.16);
  dot(rider,ivory,.226,1.338,0,.096,.062,.122,.12);
  return {body:smooth(body.build()),trim:smooth(trim.build()),head:head.build(),tail:tail.build(),
    signals:signals.map(g=>g.build()),wheels:[wheel(false),wheel(true)],
    rider:rider.build(),stripes:stripes.build(),hands:hands.build()};
}
let parts;
export function motorbike(paint,withRider=true) {
  const g=parts??=makeParts(), grp=new T.Group();
  function add(geometry,material,parent=grp) {
    const mesh=new T.Mesh(geometry,material);
    mesh.castShadow=mesh.receiveShadow=true;
    parent.add(mesh);
    return mesh;
  }
  const body=add(g.body,paintMat(paint));
  add(g.trim,MAT.car);
  const tail=add(g.tail,TAIL_OFF), il=add(g.signals[0],IND_OFF), ir=add(g.signals[1],IND_OFF);
  const head=add(g.head,HEAD);
  const wheels=g.wheels.map((geo,i)=>{
    const wheel=add(geo,MAT.wheel);
    wheel.position.set(wx[i],R,0);
    return wheel;
  });
  const rider=new T.Group(); let hands;
  if(withRider) {
    grp.add(rider);
    add(g.rider,MAT.wheel,rider);
    add(g.stripes,body.material,rider);
    hands=add(g.hands,MAT.wheel);
  }
  return {grp,group:grp,body,head,tail,il,ir,wheels,rider,hands};
}
// The same helmet for somebody else's head: its middle at the origin, facing +x.
let shell;
export function helmet() {
  if(!shell) {
    const b=new GB();
    dot(b,ivory,0,0,0,.166,.166,.145,-.12);
    dot(b,0xff421f,-.008,.003,0,.18,.169,.051,-.12);
    dot(b,black,.063,-.004,0,.138,.089,.151,-.16);
    dot(b,blue,.081,.008,0,.13,.065,.149,-.16);
    dot(b,ivory,.1,-.088,0,.096,.062,.122,.12);
    shell=b.build();
  }
  const mesh=new T.Mesh(shell,MAT.wheel);
  mesh.castShadow=true;
  return mesh;
}

// One live instrument for the rider camera. Other bikes use the baked dial.
let dial, display, previousSpeed;
export function bikeDisplay(m,speed,riding) {
  if(!riding) {
    if(dial?.parent===m.grp) m.grp.remove(dial);
    return;
  }
  if(!dial) {
    const canvas=document.createElement('canvas');
    canvas.width=384; canvas.height=128;
    display=canvas.getContext('2d');
    const map=new T.CanvasTexture(canvas);
    dial=new T.Mesh(new T.PlaneGeometry(.222,.08),new T.MeshBasicMaterial({map,toneMapped:false}));
    dial.position.set(.358,1.022,0);
    dial.rotation.y=-Math.PI/2;
  }
  if(dial.parent!==m.grp) m.grp.add(dial);
  const value=Math.round(Math.abs(speed)*3.6);
  if(previousSpeed===value) return;
  previousSpeed=value;
  display.fillStyle='#0d1826';display.fillRect(0,0,384,128);
  display.fillStyle='#fffcf4';display.font='italic bold 93px system-ui';
  display.textAlign='right';display.fillText(value,232,112);
  display.fillStyle='#aad9ee';display.font='bold 36px system-ui';
  display.fillText('km/h',350,108);
  for(let i=0;i<24;i++) {
    display.fillStyle=i>value/6.5?'#24374a':i>18?'#ff611c':'#42efde';
    display.fillRect(13+i*15,8,12,17);
  }
  dial.material.map.needsUpdate=true;
}
