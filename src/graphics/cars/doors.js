// The player's car has a real cabin behind its glass and a driver's door that opens.
// The door is the car's own body, drawn a second time and cut to the door's outline, so paint and dents always match.
// Reads car.cockpit, car.door (0 shut .. 1 open).
import * as T from 'three';
import { DOOR_ANGLE, cabinOf } from '../../shared/cabinSpots.js';
import { clamp } from '../../shared/layout.js';
import { cars, sky3, state } from '../../shared/state.js';
import { camera } from '../core/renderer.js';
import { drawDial, drawNav, interiorOf, rearRT } from '../view/cabin.js';
import { paintMat } from './carModels.js';
import { wornPaint } from './damage.js';

const A = { value: new T.Vector4() }, B = { value: new T.Vector4() }, C = { value: new T.Vector4() };
const TEST = `varying vec3 vCar; uniform vec4 dA, dB, dC;
bool inDoor(vec3 p) { float up = clamp((p.y - dA.w + .02) / dB.z, 0., 1.), side = p.y < dA.w ? dB.w - .1 : mix(dB.w, dC.x, up) - .05;
  return p.x < dA.x && p.x > dA.y && p.y > dA.z && p.y < dA.w + dB.z - .09 && p.z < -side && (p.y < dA.w - .03 || p.x < dB.x - dB.y * up - .1); }
bool inCabin(vec3 p) { return p.x > dC.y - .02 && p.x < dB.x - .005 && p.y > dC.z - .06 && p.y < dA.w + dC.w && abs(p.z) < dB.w - .03; }`;
const RULE = { open: 'if (inCabin(vCar)) discard;', hole: 'if (inDoor(vCar)) discard;', door: 'if (!inDoor(vCar)) discard;', bodyhole: 'if (inDoor(vCar) || inCabin(vCar)) discard;', lining: 'if (!inDoor(vCar) || vCar.y > dA.w + .03) discard;', bodydoor: 'if (!inDoor(vCar) || inCabin(vCar)) discard;' };
const made = new WeakMap();
function cut(m, kind) { // the same material, with part of the car left out
  let by = made.get(m); if (!by) made.set(m, by = {});
  if (!by[kind]) {
    const s = by[kind] = m.clone(), before = m.onBeforeCompile, key = m.customProgramCacheKey();
    s.onBeforeCompile = (sh, r) => {
      before.call(m, sh, r); Object.assign(sh.uniforms, { dA: A, dB: B, dC: C });
      sh.vertexShader = 'varying vec3 vCar;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCar = position;');
      sh.fragmentShader = TEST + '\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + RULE[kind]);
    };
    s.customProgramCacheKey = () => key + kind;
  }
  const s = by[kind]; if (m.emissive) { s.emissive.copy(m.emissive); s.emissiveIntensity = m.emissiveIntensity; } if (kind === 'door' && m.transparent) s.side = T.DoubleSide; return s;
}
const DECK = { sedan: .07, kestrel: .14, vortex: .22 }; // the sculpted bodies rise above the belt line towards the tail: the cut goes that much higher
function measure(I) { A.value.set(I.front, I.rear, I.sill, I.top); B.value.set(I.xf, I.tf, I.ch, I.hw); C.value.set(I.tw, I.back, I.floor, DECK[I.type] || .04); }
export function hollowBody(type, paint) { measure(cabinOf(type)); const m = cut(paint, 'open'); m.color.copy(paint.color); return m; } // for the garage: the same body without the solid block inside
const BOX = new T.BoxGeometry(1, 1, 1), box = (x0, x1, y0, y1, z0, z1) => { const m = new T.Mesh(BOX); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.scale.set(x1 - x0, y1 - y0, z1 - z0); m.receiveShadow = true; return m; };
let rig = null;
function build(c) {
  const I = cabinOf(c.type), inner = interiorOf(c), [body, det] = c.m.grp.children, ext = det.userData.exterior;
  const hinge = new T.Group(), leaf = new T.Group(), frame = new T.Group(); hinge.position.set(I.front, 0, -(I.half - .03)); leaf.position.copy(hinge.position).negate(); hinge.add(leaf); c.m.grp.add(hinge, frame);
  const copy = src => { const m = new T.Mesh(src.geometry, src.material); m.receiveShadow = true; leaf.add(m); return m; };
  const o = -(I.half - .035), n = -(I.hw - .02), fill = box(I.rear + .012, I.front - .012, I.sill + .012, I.top - .08, o, n); leaf.add(fill);
  frame.add(box(I.rear - .03, I.front + .03, I.sill - .05, I.sill - .004, o, -(I.hw - .1)), box(I.rear - .035, I.rear - .004, I.sill, I.top - .08, o, n), box(I.front + .004, I.front + .035, I.sill, I.top - .08, o, n));
  const skins = [], lining = [];
  for (const m of inner.grp.children) if (m.isMesh && !inner.driver.includes(m)) {
    if (m.material.map === rearRT.texture) { if (m.position.z < 0) { const q = m.clone(); leaf.add(q); lining.push({ m, glass: true }); } continue; }
    if (m.position.lengthSq() > 1e-6 || !m.material.isMeshStandardMaterial) continue; lining.push({ m, own: m.material, d: copy(m) });
  }
  skins.push({ src: body, d: copy(body), kind: 'body' }, { src: det, d: copy(det), kind: '' }, { src: ext.pane, d: copy(ext.pane), kind: '' });
  return { c, I, inner, body, det, ext, hinge, frame, fill, skins, lining, plainDet: det.material, plainPane: ext.pane.material };
}
function drop() { // give everything back as it was
  if (!rig) return; const { c, inner, det, ext, hinge, frame, lining } = rig; lent(false); c.m.grp.remove(hinge, frame); if (inner.grp.parent === c.m.grp && state.hidden !== c) c.m.grp.remove(inner.grp);
  for (const l of lining) l.m.visible = true; det.material = rig.plainDet; ext.pane.material = rig.plainPane; rig = null;
}
function lent(on) { for (const l of rig.lining) { if (l.glass) l.m.visible = !on; else l.m.material = on ? cut(l.own, 'hole') : l.own; } }
export function drawDoors() {
  const c = cars.find(q => q.cockpit && cabinOf(q.type)); if (rig && rig.c !== c) drop(); if (!c) return; if (!rig) rig = build(c);
  const { I, inner, body, det, ext, hinge, frame } = rig, inside = state.hidden === c;
  hinge.visible = frame.visible = !inside; lent(!inside);
  const close = inside || state.view.from === 'point' && near(c, I) < .5; for (const m of inner.driver) m.visible = close; // our own arms and knees, or the whole person
  c.driverHidden = close;
  if (inside) { det.material = rig.plainDet; ext.pane.material = rig.plainPane; return; }
  if (inner.grp.parent !== c.m.grp) c.m.grp.add(inner.grp);
  measure(I);
  const paint = wornPaint(c); det.geometry = c.dents && c.dents.length ? ext.trim : ext.bare;
  body.material = cut(paint, 'bodyhole'); det.material = cut(rig.plainDet, 'hole'); ext.pane.visible = true; ext.pane.material = cut(rig.plainPane, 'hole');
  for (const s of rig.skins) { s.d.geometry = s.src.geometry; s.d.material = s.kind ? cut(paint, 'bodydoor') : cut(s.src === det ? rig.plainDet : rig.plainPane, 'door'); }
  for (const l of rig.lining) if (l.d) l.d.material = cut(l.own, 'lining');
  rig.skins[2].d.visible = !close; // the glass clears as the camera goes through it
  const edge = paintMat(c.paint); rig.fill.material = edge; for (const m of frame.children) m.material = edge; // plain paint: these boxes carry no scuffs
  hinge.rotation.y = -DOOR_ANGLE * (c.door || 0); inner.wheel.rotation.x = clamp(c.steer * 4.5, -1.9, 1.9); inner.drops.visible = sky3.rain > .05; inner.wipers.forEach(w => w.rotation.x = 1.52);
  if (close) { inner.tilt.updateMatrix(); inner.wheel.updateMatrix(); inner.arms.forEach((m, i) => { grip.copy(inner.grips[i]).applyMatrix4(inner.wheel.matrix).applyMatrix4(inner.tilt.matrix).sub(inner.elbows[i]); const l = grip.length(); m.position.copy(inner.elbows[i]); m.quaternion.setFromUnitVectors(UP, grip.normalize()); m.scale.set(1, l, 1); }); }
  if (tick++ % 12 === 0 && state.view.eye && near(c, I) < 8) { drawDial(c, sky3.night); drawNav(c, sky3.night); }
}
let tick = 0; const grip = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
const V = new T.Vector3();
const near = (c, I) => { c.m.grp.updateMatrixWorld(); return V.set(I.ex, I.ey, I.ez).applyMatrix4(c.m.grp.matrixWorld).distanceTo(camera.position); };
