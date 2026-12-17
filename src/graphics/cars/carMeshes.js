import { glazing, occupiedTrim } from './trim.js';
import * as T from 'three';
import { PI } from '../../shared/layout.js';
import { cars, state } from '../../shared/state.js';
import { VT } from '../../shared/vehicles.js';
import { CARGEO, HEAD, IND_OFF, IND_ON, TAIL_OFF, TAIL_ON, WHEEL_GEO, paintMat } from './carModels.js';
import { dressService } from './serviceCars.js';
import { M, Q, S, V } from '../core/build.js';
import { scene } from '../core/renderer.js';
import { MAT } from '../world/materials.js';

// ---------- vehicles: meshes ----------
export function makeCarMesh(c) {
  const g = CARGEO[c.type], grp = new T.Group();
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
const wheels = new T.InstancedMesh(WHEEL_GEO, MAT.wheel, 1300);
wheels.castShadow = wheels.receiveShadow = true; wheels.frustumCulled = false; wheels.instanceMatrix.setUsage(T.DynamicDrawUsage); scene.add(wheels);
const wE = new T.Euler(0, 0, 0, 'YXZ');
function drawWheels() {
  let n = 0;
  for (const c of cars) {
    const v = VT[c.type], ch = Math.cos(c.h), sh = Math.sin(c.h);
    v.wx.forEach((x, i) => { for (const sz of [-1, 1]) {
      if (n >= 1300) return;
      const z = sz * (c.W / 2 - .12 * (v.R > .45 ? .7 : 1)), flip = sz < 0;
      wE.set(0, -c.h - (i === 0 ? c.steer : 0) + (flip ? PI : 0), flip ? c.spin : -c.spin);
      M.compose(V.set(c.cx + ch * x - sh * z, v.R + (c.y || 0) + (c.tilt || 0) * x, c.cz + sh * x + ch * z), Q.setFromEuler(wE), S.set(v.R, v.R, v.R)); wheels.setMatrixAt(n++, M);
    } });
  }
  wheels.count = n; wheels.instanceMatrix.needsUpdate = true;
}
export function drawCars() {
  drawWheels();
  const on = (state.blinkT % .8) < .42;
  for (const c of cars) {
    const m = c.m; m.grp.position.set(c.cx, c.y || 0, c.cz); m.grp.rotation.set(c.roll, -c.h, c.pitch + (c.tilt || 0), 'YZX');
    m.tail.material = c.brk ? TAIL_ON : TAIL_OFF;
    m.il.material = (c.blinker === -1 || c.hazard) && on ? IND_ON : IND_OFF; m.ir.material = (c.blinker === 1 || c.hazard) && on ? IND_ON : IND_OFF;
  }
}
export function removeCarMesh(c) { scene.remove(c.m.grp); }
