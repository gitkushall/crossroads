import { distanceDetail } from './distance.js';
import { pick, rnd, smooth01 } from '../../shared/layout.js';
import { EYES } from '../../shared/looks.js';
import { shops, state } from '../../shared/state.js';
import { camera } from '../core/renderer.js';
import { makePedMesh, staffMaterial } from './model.js';

export function staffShop(shop) {
  const p={uniform:shop.paint,age:Math.random()<.18?'old':'adult',fem:Math.random()<.5,
    eye:pick(EYES),seed:rnd(0,100),size:rnd(.965,1.045)};
  makePedMesh(p);
  const {grp}=p.m;
  grp.material=staffMaterial;
  grp.position.set(shop.x-2.765*shop.nx,.085,shop.z-2.765*shop.nz);
  grp.rotation.y=-Math.atan2(shop.nz,shop.nx);
  shop.staff=p;
}
export function drawStaff() {
  for(const shop of shops) {
    const p=shop.staff, {grp,B}=p.m;
    const x=camera.position.x-shop.x, z=camera.position.z-shop.z;
    grp.visible=x*shop.nx+z*shop.nz>-2.9 && x*x+z*z<55*55 && camera.position.y<24;
    if(!grp.visible) continue;
    distanceDetail(grp);
    const t=state.blinkT+p.seed, busy=shop.customer!=null;
    const reach=busy?.5+.5*Math.sin(3*t):0;
    B[1].position.z=.032*Math.sin(t*.78);
    B[2].rotation.y=.1*Math.sin(t*.84)-.21*reach;
    B[2].rotation.z=-.046+.011*Math.sin(t*1.62)-.092*reach;
    B[3].rotation.y=busy?.1*Math.sin(2*t):.39*Math.sin(.75*t);
    B[3].rotation.z=busy?-.22*reach:-.09+.063*Math.cos(.67*t);
    B[14].scale.y=.04+.96*smooth01(0,.088,Math.abs(t%4.7-2.35));
    for(const i of [10,12]) {
      B[i].rotation.x=(i===10?1:-1)*.12;
      B[i].rotation.z=.24+(i===12?.33*reach:0);
      B[i+1].rotation.z=1.31+.11*Math.sin(t*1.7+i);
    }
  }
}
