import * as T from 'three';
import { GB, pillow } from '../core/build.js';
import { VT } from '../../shared/vehicles.js';

const white=0xffffff, black=0x12151b, chrome=0xbac2cd, trim=0x303741;
const mix=(a,b,t)=>a+(b-a)*t;
const bump=(x,c,w)=>Math.exp(-((x-c)**2)/(w*w));
// Cubic interpolant through longitudinal body sections.
function spline(rows,x) {
  let i=0;
  while(i<rows.length-2 && x>rows[i+1][0]) i++;
  const a=rows[i],b=rows[i+1],p=rows[i-1]||a,q=rows[i+2]||b;
  const h=b[0]-a[0], t=Math.max(0,Math.min(1,(x-a[0])/h));
  return a[1]+t*t*(3-2*t)*(b[1]-a[1])+h*t*(1-t)*(
    (1-t)*(b[1]-p[1])/(b[0]-p[0])-t*(q[1]-a[1])/(q[0]-a[0]));
}
// One indexed patch with shared normals across the skin, split at panel edges.
function surface(b,n,m,point,colour=white,reverse=false) {
  const pos=[],idx=[];
  for(let i=0;i<=n;i++) for(let j=0;j<=m;j++) {
    pos.push(...point(i/n,j/m));
    if(i===n || j===m) continue;
    const a=i*(m+1)+j,c=a+m+1;
    if(reverse) idx.push(a,a+1,c,a+1,c+1,c);
    else idx.push(a,c,a+1,a+1,c,c+1);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setIndex(idx);geo.computeVertexNormals();
  b.add(geo,new T.Matrix4(),colour);
}
function line(b,points,r,colour=black,steps=12) {
  b.add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),steps,r,6),new T.Matrix4(),colour);
}
const cache=new Map();
export function sportSaloon(type='sedan') {
  if(cache.has(type)) return cache.get(type);
  const {wx,R,W,L,hb,ch,lh,lt}=VT[type], end=L/2;
  const vortex=type==='vortex', coupe=type!=='sedan';
  const waist=vortex
    ? [[-end,.856],[-2.16,.914],[-1.51,1.018],[-.51,.865],[.88,.824],[1.52,.839],[2.04,.623],[end,.544]]
    : coupe
    ? [[-end,.779],[-2.16,.88],[-1.51,.964],[-.51,.869],[.88,.851],[1.52,.834],[2.04,.739],[end,.63]]
    : [[-end,.827],[-2.16,.934],[-1.51,.981],[-.51,.91],[.88,.889],[1.52,.847],[2.04,.748],[end,.623]];
  const belt=x=>spline(waist,x);
  const arch=x=>Math.min(...wx.map(a=>Math.abs(x-a)));
  const width=x=>W/2-.045+.043*bump(arch(x),0,.56)-(vortex?.115:.154)*(Math.abs(x)/end)**12;
  function edge(x) {
    const d=arch(x), r=R+.039;
    return d<r?R+Math.sqrt(r*r-d*d):.188;
  }
  function sideAt(x,t) {
    const low=edge(x), high=belt(x), f=bump(arch(x),0,.53);
    const w=width(x)+.016*Math.sin(t*Math.PI)-.02*bump(t,.35,.18)*(1-f)
      -(coupe?.022:.05)*(1-t)**5-.024*t**8-(vortex?.067:0)*bump(x,-.4,.55)*bump(t,.54,.28)+.012*bump(t,.79,.055);
    return [x,mix(low,high,t),w];
  }
  // Roof skin clears the interior headliner, pillars and rear bench.
  const crown=.24+hb+ch;
  const roof=x=>spline([[-1.77,belt(-1.77)+.045],[-1.52,1.18+(crown-1.42)*.6],
    [-1.06,crown+.036],[-.48,crown+.065],[-.08,crown+.059],[.24,crown+.036],
    [.74,1.15+(crown-1.42)*.75],[1.15,belt(1.15)+.025]],x);
  const base=x=>belt(x)+.008;
  const roofWidth=x=>.715+(W-1.82)*.45+.067*(1-Math.min(1,(roof(x)-base(x))/.45));
  function windowPoint(x,t,s) {
    return [x,mix(base(x),roof(x)-.035,t),s*(mix(width(x)-.067,roofWidth(x),t)+.013*Math.sin(t*Math.PI))];
  }
  const body=new GB(), parts=new GB(), pane=new GB(), head=new GB(), tail=new GB(), indicators=[new GB(),new GB()];
  const xs=[];
  for(let i=0;i<=64;i++) {
    const x=mix(-end,end,i/64);
    if(arch(x)>R+.05) xs.push(x);
  }
  for(const a of wx) {
    for(let i=0;i<=26;i++) xs.push(a+(R+.03899)*Math.cos(Math.PI*i/26));
    xs.push(a-R-.044,a+R+.044);
  }
  xs.sort((a,b)=>a-b);
  const section=u=>xs[Math.round(u*(xs.length-1))];
  const count=xs.length-1;
  for(const s of [-1,1]) {
    surface(body,count,16,(u,t)=>{
      const [x,y,w]=sideAt(section(u),t);
      return [x,y,w*s];
    },white,s<0);
    // Tuck the sheet metal into the arch. The liner stays dark behind the tyre.
    surface(parts,count,1,(u,t)=>{
      const [x,y,w]=sideAt(section(u),0);
      return [x,y,s*(w-.29*t)];
    },black,s<0);
    for(const a of wx) {
      surface(parts,28,1,(u,t)=>[a+(R+.043)*Math.cos(u*Math.PI),R+(R+.043)*Math.sin(u*Math.PI),s*mix(.535,W/2-.033,t)],black,s>0);
      parts.put(new T.CircleGeometry(R+.04,32),a,R,.56*s,s<0?Math.PI:0,1,1,1,black);
    }
    // Deck, bonnet and shoulder roll in towards the cabin.
    surface(body,count,12,(u,t)=>{
      const x=section(u), w=width(x)-.024, v=t*Math.PI/2;
      const fluted=(vortex?.063:.025)*bump(x,1.54,.68)*bump(t,.44,.1);
      return [x,belt(x)+.033*Math.cos(v)+fluted,s*w*Math.sin(v)];
    },white,s>0);
    surface(pane,38,5,(u,t)=>windowPoint(mix(-1.67,1.055,u),t,s),white,s<0);
    // Glazed roof ends and a painted centre with a shallow transverse crown.
    for(const [lo,hi,b] of [[-1.77,-1.08,pane],[-1.08,.25,vortex?parts:body],[.25,1.15,pane]]) {
      surface(b,13,8,(u,t)=>{
        const x=mix(lo,hi,u);
        return [x,roof(x)-.035*t*t,s*t*roofWidth(x)];
      },b===parts?black:white,s>0);
    }
    for(const [lo,hi] of [[-1.77,coupe?-1.03:-1.37],[.98,1.15]]) {
      surface(body,8,5,(u,t)=>{
        const x=mix(lo,hi,u)+t*(lo<0?.29*u:-.12*(1-u));
        const p=windowPoint(x,t,s);p[2]+=.007*s;return p;
      },white,s<0);
    }
    const rail=Array.from({length:23},(_,i)=>windowPoint(mix(-1.75,1.14,i/22),1,s));
    line(body,rail,.032,white,36);
    line(parts,rail.map(([x,y,z])=>[x,y-.031,z+s*.002]),.012,black,30);
    line(parts,rail.map(([x])=>windowPoint(x,0,s)),.013,black,30);
    line(parts,rail.map(([x])=>{const [a,y,z]=windowPoint(x,0,s);return [a,y+.012,z+.004*s];}),.005,chrome,30);
    surface(parts,2,6,(u,t)=>{
      const p=windowPoint(-.41+.085*u-.08*t,t,s);p[2]+=.006*s;return p;
    },black,s<0);
    // Recessed door shuts, flush hardware, sill and mirror housings.
    for(const [x0,x1] of (coupe?[[ -.4,-.37],[.83,.89]]:[[-.4,-.37],[.83,.89],[-1.0,-1.31]])) {
      const points=[];
      for(let j=0;j<=11;j++) {
        const t=j/11, x=mix(x0,x1,t*t), [a,y,w]=sideAt(x,t);
        points.push([a,y,s*(w+.002)]);
      }
      line(parts,points,.005,black,20);
    }
    for(const x of (coupe?[-.25]:[-.25,-1.03])) {
      const [,y,w]=sideAt(x,.8);
      parts.put(pillow(.175,.029,.026,.013),x,y,s*(w+.005),0,1,1,1,chrome);
    }
    parts.put(pillow(2.03,.079,.119,.034),0,.19,s*(W/2-.087),0,1,1,1,black);
    line(parts,[[.73,.925,.785*s],[.699,.962,.9*s],[.67,.992,.965*s]],.026);
    body.put(pillow(.175,.099,.22,.046),.68,1.019,s*.991,-s*.18,1,1,1,white);
    parts.put(pillow(.019,.069,.175,.009),.598,1.016,s*.99,-s*.18,1,1,1,trim);
    parts.put(pillow(.157,.031,.208,.015),.68,.98,s*.991,-s*.18,1,1,1,black);
  }
  for(const d of [-1,1]) {
    const x=d*end,w=width(x);
    surface(body,16,22,(u,t)=>{
      const [a,y,z]=sideAt(x,t);
      return [a,y+.033*t*Math.sin(u*Math.PI),z*(u*2-1)];
    },white,d>0);
    parts.put(pillow(.076,.058,1.574,.026),x-.02*d,.187,0,0,1,1,1,black);
    for(const s of [-1,1]) {
      const front=d>0, y=coupe?(front?lh:lt):(front?.532:.706);
      parts.put(pillow(.055,.119,.463,.027),x,y,.507*s,0,1,1,1,black);
      const light=front?head:tail;
      const led=[[x+.031*d,y+.023,s*.306],[x+.031*d,y+.024,s*.546],[x+.03*d,y+.031,s*.692],[x+.03*d,y-.006,s*.711]];
      line(light,led,.017,white,10);
      line(light,led.map(([a,b,c])=>[a,b-.036,c]),.007,white,10);
      for(let i=0;i<3;i++) light.box(x+.029*d,y-.009,s*(.36+i*.047),.014,.034,.021,white);
      indicators[s<0?0:1].box(x+.031*d,y-.039,.578*s,.014,.014,.205,white);
      const z=front?.578:.53;
      parts.put(pillow(.048,.148,.285,.023),x,.327,s*z,0,1,1,1,black);
      for(let i=0;i<3;i++) parts.box(x+d*.025,.283+.042*i,s*z,.01,.009,.226,trim);
      const wrap=[[x,y+.03,w*s],[x-.075*d,y+.05,(width(x-.075*d)+.006)*s],[x-.255*d,y+.1,(width(x-.255*d)+.008)*s]];
      line(parts,wrap,.034,black);
      line(light,wrap.map(([a,b,c])=>[a,b+.012,c+.029*s]),.011,white);
    }
  }
  if(coupe) collectorTrim({body,parts,tail,end,W,belt,sideAt,vortex,lt});
  else {
    parts.put(pillow(.055,.237,.79,.026),end,.373,0,0,1,1,1,black);
    for(let i=-12;i<=12;i++) parts.box(end+.03,.376,i*.029,.016,.198,.009,trim);
    parts.box(end+.041,.437,0,.02,.067,.072,chrome,0,Math.PI/4);
    parts.put(pillow(.05,.13,1.39,.024),-end,.273,0,0,1,1,1,black);
    parts.box(-end-.015,.706,0,.027,.021,.62,0x8c141e);
    parts.box(-end-.01,.532,0,.028,.119,.435,0xf2b934);
  }
  parts.box(0,.186,0,2.2,.06,1.56,black);
  const bare=parts.build(), glass=pane.build();
  parts.add(glass,new T.Matrix4(),0x18232d);
  const model={body:body.build(),bare,glass,detail:parts.build(),head:head.build(),tail:tail.build(),il:indicators[0].build(),ir:indicators[1].build()};
  cache.set(type,model);
  return model;
}

function collectorTrim({body,parts,tail,end,W,belt,sideAt,vortex,lt}) {
  const carbon=0x192027, bright=0xc2cbcf;
  const pipe=new T.CylinderGeometry(1,1,1,20);
  // Undertray and exhausts sit inside the collision footprint.
  parts.put(pillow(.38,.072,W-.16,.034),end-.151,.16,0,0,1,1,1,carbon);
  parts.put(pillow(.15,.206,W-.34,.049),-end+.04,.257,0,0,1,1,1,carbon);
  parts.put(pillow(.054,.127,.455,.022),-end,.501,0,0,1,1,1,0xffba25);
  for(let i=-3;i<=3;i++) parts.box(-end,.207,.103*i,.19,.174,.018,black);
  for(const s of [-1,1]) {
    for(const z of (vortex?[.55]:[.48,.63])) {
      const r=vortex?.087:.062;
      parts.put(pipe,-end-.036,.27,z*s,0,r,.12,r,bright,0,Math.PI/2);
      parts.put(pipe,-end-.046,.27,z*s,0,r*.78,.116,r*.78,black,0,Math.PI/2);
    }
    parts.put(pillow(1.93,.098,.14,.025),0,.173,s*(W/2-.048),0,1,1,1,carbon);
  }
  if(vortex) {
    // Raised swan-neck wing, black roof, scalloped intakes and light bar.
    parts.put(pillow(.32,.054,2.01,.027),-2.014,1.144,0,0,1,1,1,carbon,0,-.12);
    for(const s of [-1,1]) {
      parts.box(-2,1.15,.992*s,.357,.157,.021,black);
      line(parts,[[-1.78,.924,.51*s],[-1.79,1.19,.51*s],[-2.01,1.17,.51*s]],.031);
      surface(parts,12,6,(u,t)=>{
        const [x,y,w]=sideAt(-.94+u*.48,.19+.6*(t*(1-u)+u*.16));
        return [x,y,s*(w+.008)];
      },black,s<0);
      for(let i=0;i<4;i++) {
        const x=1.29+i*.084;
        parts.put(pillow(.042,.025,.26,.012),x,belt(x)+.076,.61*s,0,1,1,1,carbon);
      }
    }
    parts.box(-end,lt,0,.052,.092,.64,black);
    tail.box(-end-.031,lt+.022,0,.014,.035,.638,white);
    parts.put(pillow(.08,.19,1.5,.035),end-.006,.31,0,0,1,1,1,black);
    for(let i=-3;i<=3;i++) parts.box(end+.038,.31,.182*i,.032,.16,.017,carbon);
  } else {
    // Kestrel has a long chrome grille, side spears and a low ducktail.
    parts.put(pillow(.078,.267,.88,.038),end,.378,0,0,1,1,1,bright);
    parts.put(pillow(.073,.238,.85,.034),end+.011,.378,0,0,1,1,1,black);
    for(let i=0;i<6;i++) parts.box(end+.052,.287+i*.036,0,.013,.009,.81,bright);
    body.put(pillow(.205,.079,1.58,.035),-end+.095,.88,0,0,1,1,1,white,0,-.27);
    for(const s of [-1,1]) {
      const points=Array.from({length:18},(_,i)=>{
        const [x,y,w]=sideAt(-.98+1.94*i/17,.28+.21*i/17);
        return [x,y,(w+.006)*s];
      });
      line(parts,points,.012,bright,22);
      line(body,[[1.2,.886,s*.31],[1.65,.866,s*.298],[2.17,.718,s*.19]],.021,white);
    }
  }
}
