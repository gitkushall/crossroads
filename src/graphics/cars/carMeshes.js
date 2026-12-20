import { raceSaloon } from './raceSaloon.js';
import { sportSaloon } from './sport.js';
import { finishOf, finishes } from '../../shared/finishes.js';
import { raceBus } from '../cars/raceBus.js';
import { motorbike, bikeDisplay } from './motorbike.js';
import { mobile } from '../core/quality.js';
import { glazing, occupiedTrim } from './trim.js';
import * as T from 'three';
import { PI } from '../../shared/layout.js';
import { cars, state } from '../../shared/state.js';
import { VT } from '../../shared/vehicles.js';
import { CARGEO, HEAD, IND_OFF, IND_ON, TAIL_OFF, TAIL_ON, WHEEL_GEO, paintMat } from './carModels.js';
import { dressService } from './serviceCars.js';
import { M, Q, S, V } from '../core/build.js';
import { camera, scene } from '../core/renderer.js';
import { MAT } from '../world/materials.js';

// ---------- vehicles: meshes ----------
export function makeCarMesh(c) {
  if(c.type==='bike') {
    c.m=motorbike(c.paint);
    scene.add(c.m.grp);
    return;
  }
  const g = c.type==='sedan' && c.free && !c.service ? sportSaloon() : CARGEO[c.type];
  const grp = new T.Group();
  const body = new T.Mesh(g.body, paintMat(c.paint)); body.castShadow = body.receiveShadow = true;
  const det = new T.Mesh(g.detail, MAT.car); det.castShadow = true; det.receiveShadow = true;
  const tail = new T.Mesh(g.tail, TAIL_OFF), il = new T.Mesh(g.il, IND_OFF), ir = new T.Mesh(g.ir, IND_OFF);
  grp.add(body, det, tail, il, ir, new T.Mesh(g.head, HEAD)); scene.add(grp);
  if(g.glass) {
    const pane=new T.Mesh(g.glass,glazing);
    grp.add(pane);
    det.geometry=occupiedTrim(c.type,VT[c.type],c.id,g.bare);
    det.userData.exterior={pane,trim:det.geometry,bare:g.bare};
  }
  c.m = { grp, tail, il, ir }; if (c.service) dressService(c);
}
// Distant spokes cover less than a pixel. Use a single tyre with a
// recessed-looking grey hub and retain the silhouette in the mirror.
function distantWheel() {
  const geo=new T.CylinderGeometry(1,1,.62,10).rotateX(PI/2);
  const pos=geo.attributes.position, colours=[];
  for(let i=0;i<pos.count;i++) {
    const hub=Math.abs(geo.attributes.normal.getZ(i))>.9 && Math.hypot(pos.getX(i),pos.getY(i))<.5;
    colours.push(...(hub ? [.34,.35,.36] : [.009,.01,.013]));
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  return geo;
}
const wheelBatches=[WHEEL_GEO,distantWheel()].map((geometry,i)=>{
  const batch=new T.InstancedMesh(geometry,MAT.wheel,1300);
  batch.castShadow=!mobile || i===0;
  batch.receiveShadow=true;
  batch.frustumCulled=false;
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(batch);
  return batch;
});
const wE = new T.Euler(0, 0, 0, 'YXZ');
function drawWheels() {
  for(const batch of wheelBatches) batch.count=0;
  const focal=camera.projectionMatrix.elements[5]*innerHeight*.5;
  for (const c of cars) {
    if(c.type==='bike') continue;
    const distance2=(camera.position.x-c.cx)**2+(camera.position.z-c.cz)**2+camera.position.y**2;
    if(mobile && distance2>(scene.fog.far+12)**2) continue;
    const wheels=wheelBatches[distance2>(VT[c.type].R*focal/(mobile?10:6))**2 ? 1 : 0];
    const v = VT[c.type], ch = Math.cos(c.h), sh = Math.sin(c.h);
    // Ackermann steering: the inner tyre follows the tighter arc.
    const base=v.wx[0]-v.wx[v.wx.length-1], tangent=Math.tan(c.steer);
    v.wx.forEach((x, i) => { for (const sz of [-1, 1]) {
      if (wheels.count >= wheels.instanceMatrix.count) return;
      const z = sz * (c.W / 2 - .12 * (v.R > .45 ? .7 : 1)), flip = sz < 0;
      const steer=i===0 ? Math.atan2(base*tangent,base-z*tangent) : 0;
      wE.set(0, -c.h - steer + (flip ? PI : 0), flip ? c.spin : -c.spin);
      M.compose(V.set(c.cx + ch * x - sh * z, v.R + (c.y || 0) + (c.tilt || 0) * x, c.cz + sh * x + ch * z), Q.setFromEuler(wE), S.set(v.R, v.R, v.R)); wheels.setMatrixAt(wheels.count++, M);
    } });
  }
  for(const batch of wheelBatches) batch.instanceMatrix.needsUpdate=true;
}
export function drawCars() {
  drawWheels();
  const on = (state.blinkT % .8) < .42;
  for (const c of cars) {
    const m = c.m; m.grp.position.set(c.cx, c.y || 0, c.cz); m.grp.rotation.set(c.roll, -c.h, c.pitch + (c.tilt || 0), 'YZX');
    if(c.type==='sedan' && !m.kit && (state.race?.me.car===c ||
        (c.free && !c.service && finishOf(c.paint)===finishes[2]))) {
      m.kit=raceSaloon();
      m.grp.add(m.kit);
    }
    if(c.type==='bus' && c.raceNumber && !m.numbered) {
      raceBus(m.grp,c.raceNumber);
      m.numbered=true;
    }
    if(c.type==='bike') {
      // In a race the rider is part of the bike. In the city it is a real person: only their arms, seen through their eyes, come from here.
      const eyes=state.ride?.inside && state.ride.who===c && (c.path || state.view.from==='driver');
      m.rider.visible=!eyes && !!c.path;
      m.hands.visible=!!(eyes || c.path);
      c.driverHidden=!!eyes;
      bikeDisplay(m,c.v,eyes);
      // Bank about the tyre contact patch, leaving both wheels on the road.
      m.grp.position.y+=.08*(1-Math.cos(c.roll));
      m.grp.rotation.z=c.tilt||0;
      m.wheels[0].rotation.set(0,-c.steer,-c.spin,'YXZ');
      m.wheels[1].rotation.z=-c.spin;
    }
    m.tail.material = c.brk ? TAIL_ON : TAIL_OFF;
    m.il.material = (c.blinker === -1 || c.hazard) && on ? IND_ON : IND_OFF; m.ir.material = (c.blinker === 1 || c.hazard) && on ? IND_ON : IND_OFF;
  }
}
export function removeCarMesh(c) { scene.remove(c.m.grp); }

// At this size the passengers are only a few pixels high. Use the original
// opaque window mesh and skip the separate transparent pass for distant traffic.
// Restore before the next update so doors, damage and occupants see the real trim.
const simplified=[];
export function simplifyTraffic() {
  const focal=camera.projectionMatrix.elements[5]*innerHeight*.5;
  const threshold=Math.max(50,focal/10)**2;
  for(const c of cars) {
    if(!c.path || c.free || c.service || c.cockpit || c.dents?.length ||
       c.m.grp.position.distanceToSquared(camera.position)<threshold) continue;
    const det=c.m.grp.children[1], ext=det?.userData.exterior;
    if(!ext || !ext.pane.visible || det.geometry!==ext.trim) continue;
    det.geometry=CARGEO[c.type].detail;
    ext.pane.visible=false;
    simplified.push(det);
  }
}
export function restoreTraffic() {
  for(const det of simplified) {
    const ext=det.userData.exterior;
    det.geometry=ext.trim;
    ext.pane.visible=true;
  }
  simplified.length=0;
}
