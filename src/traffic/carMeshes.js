import * as T from 'three';
import { state, cars } from '../state.js';
import { PI } from '../core/layout.js';
import { scene } from '../core/renderer.js';
import { M, V, Q, S } from '../core/build.js';
import { MAT } from '../world/materials.js';
import { CARGEO, paintMat, TAIL_OFF, IND_OFF, HEAD, WHEEL_GEO, VT, TAIL_ON, IND_ON } from './carModels.js';

// ---------- vehicles: meshes ----------
export function makeCarMesh(c) {
  const g = CARGEO[c.type], grp = new T.Group();
  const body = new T.Mesh(g.body, paintMat(c.paint)); body.castShadow = body.receiveShadow = true;
  const det = new T.Mesh(g.detail, MAT.car); det.castShadow = true; det.receiveShadow = true;
  const tail = new T.Mesh(g.tail, TAIL_OFF), il = new T.Mesh(g.il, IND_OFF), ir = new T.Mesh(g.ir, IND_OFF);
  grp.add(body, det, tail, il, ir, new T.Mesh(g.head, HEAD)); scene.add(grp);
  c.m = { grp, tail, il, ir };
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
    if (c.free) { m.tail.material = (c.brk = c.braking) ? TAIL_ON : TAIL_OFF; m.il.material = (c.sign === -1 || c.hazard) && on ? IND_ON : IND_OFF; m.ir.material = (c.sign === 1 || c.hazard) && on ? IND_ON : IND_OFF; continue; }
    c.brk = c.v < .3 || c.a < (c.brk ? -.25 : -.7); m.tail.material = c.brk ? TAIL_ON : TAIL_OFF;
    const P = c.path, bl = c.want !== 'S' && (c.want !== c.route || c.s > P.stopS - 45) && c.s - c.L < P.boxS + 14, lc = c.lcU < .7 ? Math.sign(-c.off0) : 0;
    m.il.material = ((bl && c.want === 'L') || lc < 0) && on ? IND_ON : IND_OFF;
    m.ir.material = ((bl && c.want === 'R') || lc > 0) && on ? IND_ON : IND_OFF;
  }
}
