import * as T from 'three';
import { sky3, shops } from '../state.js';
import { rint, rnd, rot, pick, HALF, CW_MID, PI } from '../core/layout.js';

export function pedRoute() {
  let c = rint(0, 3), side = Math.random() < .5 ? 'a' : 'b';
  const wps = [], far = rnd(110, 130);
  const near = () => rnd(7.9, 8.65), inner = () => rnd(8.6, 9.35); // keep right, clear of the tree line
  const L = (fr, x, z, extra) => { const [wx, wz] = rot(fr, x, z); wps.push(Object.assign({ x: wx, z: wz }, extra || {})); };
  if (side === 'a') { const o = inner(); L(c, o, far); L(c, o, 19.5 + rnd(0, 3)); } else { const o = near(); L(c, far, o); L(c, 19.5 + rnd(0, 3), o); }
  const start = side, n = Math.random() < .16 ? 0 : Math.random() < .62 ? 1 : 2;
  let arrived = null;
  for (let i = 0; i < n; i++) {
    const cs = pick(['a', 'b'].filter(x => x !== arrived));
    if (cs !== side) L(c, 10 + rnd(-.7, .7), 10 + rnd(-.7, .7));
    const u = rnd(-1.6, 1.6), bk = rnd(.6, 1.9), bk2 = rnd(.6, 2);
    if (cs === 'a') { L(c, HALF + bk, CW_MID + u, { cross: c }); L(c, -(HALF + bk2), CW_MID + u, { endCross: true }); c = (c + 3) % 4; side = arrived = 'b'; }
    else { const a = (c + 1) % 4; L(a, -(HALF + bk), CW_MID + u, { cross: a }); L(a, HALF + bk2, CW_MID + u, { endCross: true }); c = a; side = arrived = 'a'; }
  }
  const es = n === 0 ? (start === 'a' ? 'b' : 'a') : pick(['a', 'b']);
  if (es !== side) L(c, 10 + rnd(-.7, .7), 10 + rnd(-.7, .7));
  const o2 = es === 'a' ? near() : inner(), far2 = rnd(110, 130);
  if (es === 'a') { L(c, o2, 19.5 + rnd(0, 3)); L(c, o2, far2); } else { L(c, 19.5 + rnd(0, 3), o2); L(c, far2, o2); }
  return wps;
}
// Insert one detour on a long sidewalk segment, leaving crossing waypoints intact.
export function planVisit(p,init) {
  if(p.age==='kid'||p.phone||p.carry||p.umb && sky3.rain>.3||Math.random()>.52) return;
  for(let i=p.i;i<p.wp.length;i++) {
    const a=i===p.i?p:p.wp[i-1], b=p.wp[i];
    const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
    if(len<9 || b.endCross || b.cross!=null) continue;
    const options=[];
    for(const shop of shops) {
      const {x,z,nx,nz}=shop;
      if(shop.reserved || Math.abs(nx*dx+nz*dz)>1) continue;
      const t=((x-a.x)*dx+(z-a.z)*dz)/(len*len);
      const depth=(a.x-x)*nx+(a.z-z)*nz;
      if(depth>1 && depth<9 && t*len>2 && (1-t)*len>2) options.push({shop,depth,t});
    }
    if(!options.length) continue;
    const {shop,depth,t}=pick(options);
    shop.reserved=true; p.shop=shop; p.doorDistance=Math.abs(shop.x*shop.nx + shop.z*shop.nz);
    const at=(d,extra)=>({x:shop.x+shop.nx*d,z:shop.z+shop.nz*d,visit:true,...extra});
    p.wp.splice(i,0,at(depth,{tol:.55}),at(.52),at(-1.42,{checkout:shop,delay:rnd(3,8)}),at(.55),
      {x:a.x+dx*t+dx/len*1.5,z:a.z+dz*t+dz/len*1.5,visit:true,tol:.55});
    if(init && Math.random()<.55) {
      const place=at(rnd(.7,depth));
      p.x=place.x; p.z=place.z; p.i=i+1;
    }
    return;
  }
}
const bagGeo=new T.BoxGeometry(.32,.31,.15);
const handleGeo=new T.TorusGeometry(.075,.009,5,14,PI);
const bagMats=new Map();
export function purchase(p,shop) {
  shop.reserved=false; shop.customer=null;
  if(!bagMats.has(shop.paint)) bagMats.set(shop.paint,[
    new T.MeshStandardMaterial({color:shop.accent}),new T.MeshStandardMaterial({color:shop.paint})]);
  const [paper,cord]=bagMats.get(shop.paint);
  const bag=new T.Mesh(bagGeo,paper), handle=new T.Mesh(handleGeo,cord);
  bag.position.set(.02,-.36,.04); handle.position.y=.155;
  bag.castShadow=true; bag.add(handle); p.m.B[13].add(bag); p.carry=true;
}
