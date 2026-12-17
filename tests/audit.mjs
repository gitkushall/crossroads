// Counts everything that should never happen: node tests/audit.mjs [seed] [minutes]
import { open } from './browser.mjs';
const [,, seed = '12345', mins = '5'] = process.argv;
const { browser: b, page: p, errors } = await open({ seed: +seed });
for (const [name,tm,cm] of [['normal',1,1],['busy',1.8,2]]) console.log(name, JSON.stringify(await p.evaluate(([tm,cm,mins])=>{
  document.querySelector('#speeds button[data-s="0"]').click();
  for(const [id,v] of [['#traffic',tm],['#crowd',cm]]){const t=document.querySelector(id); if(t){t.value=v;t.dispatchEvent(new Event('input'));}}
  const S=__sim, dt=1/60, rot=(k,x,z)=>{const c=[1,0,-1,0][k],s=[0,1,0,-1][k];return[x*c+z*s,-x*s+z*c]};
  const ob=[]; for(let k=0;k<4;k++){ ob.push([...rot(k,10.3,-19.2),.15,'mast']); for(const s of[-1,1]){ob.push([...rot(k,s*7.5,17),.04,'pedpole']);for(let d=34;d<290;d+=32)ob.push([...rot(k,s*10.5,d),.05,'lamp']);} }
  S.scene.traverse(o=>{ if(o.isInstancedMesh&&!o.frustumCulled&&o.castShadow&&!o.instanceColor){const a=o.instanceMatrix.array; for(let i=0;i<o.count;i++)if(a[i*16+13]===0&&Math.abs(a[i*16+5])>.6)ob.push([a[i*16+12],a[i*16+14],.2*Math.hypot(a[i*16],a[i*16+2]),'tree']);}});
  const R={obst:ob.length,maxPeds:0,pedPairs:0,pairSec:0,worst:9,statics:{},offKerb:0,teleport:0,pedCar:0,maxPedStuck:0,redRun:0,redRight:0,pastLine:0,hard:0,vJump:0,jerky:0,stopGo:0,maxCarStuck:0,msPeds:0};
  const on=new Set(),st=new Set(),prev=new Map(),pp=new Map(),ps=new Map(),cs=new Map(),why={}; const t0=performance.now(); let jn=0,j=0;
  const N=60*60*mins;
  for(let i=0;i<N;i++){ S.simStep(dt); const P=S.peds; R.maxPeds=Math.max(R.maxPeds,P.length);
    for(const a of P){ const o=pp.get(a); if(o&&Math.hypot(a.x-o[0],a.z-o[1])>.12) R.teleport++; pp.set(a,[a.x,a.z]); const s=a.wp[a.i]&&a.sp<.1?(ps.get(a)||0)+dt:0; ps.set(a,s); if(s>R.maxPedStuck){R.maxPedStuck=s; const w=a.wp[a.i]; R.stuckAt=[+a.x.toFixed(1),+a.z.toFixed(1),+w.x.toFixed(1),+w.z.toFixed(1),!!w.visit,w.cross,a.still,a.waiting,a.crossing];} }
    if(i%6===0) for(let m=0;m<P.length;m++){ const a=P[m];
      for(let n=m+1;n<P.length;n++){const c=P[n],d=Math.hypot(a.x-c.x,a.z-c.z),lim=.22*(a.size+c.size),k=a.seed+'|'+c.seed; if(d<lim){R.pairSec+=.1;R.worst=Math.min(R.worst,d); if(!on.has(k)){on.add(k);R.pedPairs++;}}else on.delete(k);}
      for(const o of ob){const d=Math.hypot(a.x-o[0],a.z-o[1]); const k=a.seed+o[0]+o[1]; if(d<o[2]+.2*a.size){ if(!st.has(k)){st.add(k);R.statics[o[3]]=(R.statics[o[3]]||0)+1;} }}
      if(!a.crossing&&Math.min(Math.abs(a.x),Math.abs(a.z))<7) R.offKerb++;
      for(const c of S.cars){const dx=a.x-c.cx,dz=a.z-c.cz;if(dx*dx+dz*dz>64)continue;const h=Math.cos(c.h),s=Math.sin(c.h);if(Math.abs(dx*h+dz*s)<c.L/2&&Math.abs(-dx*s+dz*h)<c.W/2)R.pedCar++;}
    }
    for(const c of S.cars){ const o=prev.get(c.id)||{s:c.s,v:c.v,a:c.a,stops:[]}; const red=(()=>{const ax=c.k%2,g=S.sig;return g.ph!==ax*3&&g.ph!==ax*3+1})(), L=c.path.stopS;
      if(o.s<L+.3&&c.s>=L+.3&&red){ c.rtor?R.redRight++:R.redRun++; }
      if(c.v<.05&&c.s>L+.35&&c.s<c.path.boxS-.3){ if(!o.pl)R.pastLine++; o.pl=1; }
      const ra=(c.v-o.v)/dt; if(ra<-5&&o.v>.6){ if(!o.hb){R.hard++; const w=(c.lcU<1?'chg':c.lead?'lead':c.stopDec||'other')+'@'+(c.s<L-3?'app':c.s<c.path.boxS+25?'junc':'exit'); why[w]=(why[w]||0)+1;} o.hb=1;} else if(ra>-3)o.hb=0;
      if(Math.abs(c.v-o.v)>.2)R.vJump++; if(c.v>.3){jn++; const q=Math.abs(c.a-o.a)/dt; j+=q; if(q>20)R.jerky++;}
      if(o.v>=.05&&c.v<.05){ if(o.t!=null&&i*dt-o.t<5)R.stopGo++; o.t=i*dt; }
      o.st=c.v<.1?(o.st||0)+dt:0; R.maxCarStuck=Math.max(R.maxCarStuck,o.st); o.s=c.s;o.v=c.v;o.a=c.a; prev.set(c.id,o); }
  }
  R.meanJerk=+(j/jn).toFixed(2); R.why=why; R.sec=+((performance.now()-t0)/1000).toFixed(0); R.thru=S.thru; R.pairSec=Math.round(R.pairSec); R.worst=+R.worst.toFixed(2); R.maxCarStuck|=0; R.maxPedStuck|=0; return R; },[tm,cm,+mins])));
console.log('errors', errors.length); await b.close();
