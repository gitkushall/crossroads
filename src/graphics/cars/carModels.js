import { commercialTrim } from './trim.js';
import { sportSaloon } from './sport.js';
import { finishOf, finishes } from '../../shared/finishes.js';
import { VT } from '../../shared/vehicles.js';
import * as T from 'three';
import { PI } from '../../shared/layout.js';
import { GB, UBOX, UP, col, pillow } from '../core/build.js';

// ---------- vehicles: geometry ----------
function rrShape(hx, hy, r) {
  r = Math.min(r, hx - .01, hy - .01);
  const s = new T.Shape();
  s.moveTo(-hx + r, -hy); s.lineTo(hx - r, -hy); s.absarc(hx - r, -hy + r, r, -PI / 2, 0);
  s.lineTo(hx, hy - r); s.absarc(hx - r, hy - r, r, 0, PI / 2);
  s.lineTo(-hx + r, hy); s.absarc(-hx + r, hy - r, r, PI / 2, PI);
  s.lineTo(-hx, -hy + r); s.absarc(-hx + r, -hy + r, r, PI, 1.5 * PI);
  return s;
}
function rbox(L, W, H, r, bev = .06) {
  const g = new T.ExtrudeGeometry(rrShape(L / 2 - bev, W / 2 - bev, r), { depth: Math.max(.01, H - 2 * bev), bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 5 });
  g.rotateX(-PI / 2); g.translate(0, bev, 0); return g;
}
function cabin(L, W, H, tf, tr) {
  const g = new T.BoxGeometry(L, H, W).toNonIndexed(), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) if (P.getY(i) > 0) {
    const x = P.getX(i); P.setX(i, x > 0 ? x - tf : x + tr); P.setZ(i, P.getZ(i) * .86);
  }
  g.computeVertexNormals(); return g;
}
export const TR = (x, y, z) => new T.Matrix4().makeTranslation(x, y, z);
// average normals across shared positions unless the faces meet at a sharp crease
export function smooth(geo, crease = .72) {
  const g = geo.index ? geo.toNonIndexed() : geo; g.computeVertexNormals();
  const P = g.attributes.position, N = g.attributes.normal, map = new Map(), out = new Float32Array(N.count * 3);
  const key = i => Math.round(P.getX(i) * 500) + ',' + Math.round(P.getY(i) * 500) + ',' + Math.round(P.getZ(i) * 500);
  for (let i = 0; i < P.count; i++) { const k = key(i); if (!map.has(k)) map.set(k, []); map.get(k).push(i); }
  for (const ids of map.values()) for (const i of ids) {
    let x = 0, y = 0, z = 0; const nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i);
    for (const j of ids) if (N.getX(j) * nx + N.getY(j) * ny + N.getZ(j) * nz > crease) { x += N.getX(j); y += N.getY(j); z += N.getZ(j); }
    const l = Math.hypot(x, y, z) || 1; out[i * 3] = x / l; out[i * 3 + 1] = y / l; out[i * 3 + 2] = z / l;
  }
  g.setAttribute('normal', new T.Float32BufferAttribute(out, 3)); return g;
}
export const CAR_CL = .24;
export function bodyShell(c, distant=false) { // side profile with real wheel arches, extruded across the width and tapered towards the ends
  const b = .07, hl = c.L / 2, yb = CAR_CL + b, belt = CAR_CL + c.hb, f = c.co + c.cl / 2, r = Math.max(c.co - c.cl / 2, -hl + .2);
  const s = new T.Shape(), ra = c.R + .07 + b, dy = yb - c.R, hx = Math.sqrt(ra * ra - dy * dy);
  s.moveTo(-hl + b + .06, yb);
  for (const x of [...c.wx].sort((p, q) => p - q)) { s.lineTo(x - hx, yb); s.absarc(x, c.R, ra, Math.atan2(dy, -hx), Math.atan2(dy, hx), true); }
  s.lineTo(hl - b - .06, yb); s.lineTo(hl - b, yb + .12); s.lineTo(hl - b - .03, c.hf - .2);
  s.quadraticCurveTo(hl - b - .05, c.hf - b, hl - b - .3, c.hf - b + .02);
  s.quadraticCurveTo((hl + f) / 2, belt - b - .02, f, belt - b);
  s.lineTo(r, belt - b);
  s.quadraticCurveTo(-hl + b + .02, belt - b, -hl + b + .02, belt - .22);
  s.lineTo(-hl + b, yb + .14); s.closePath();
  const g = new T.ExtrudeGeometry(s, { depth: c.W - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: distant?1:3, curveSegments: distant?2:10 });
  g.translate(0, 0, -c.W / 2 + b);
  // Taper the normals with the panel. Recomputing them from the long triangles
  // across the doors produces a diagonal crease in the clear coat.
  const {position:P,normal:N}=smooth(g).attributes;
  const normal=new T.Vector3();
  for (let i=0;i<P.count;i++) {
    const u=P.getX(i)/hl, z=P.getZ(i), scale=1-.1*u**4;
    P.setZ(i,z*scale);
    if(Math.abs(z)>c.W/2-.001) {
      // The broad face must interpolate uniformly even at the arch bevels.
      normal.set(.075*u,.17*(P.getY(i)-belt+.26),Math.sign(z));
    } else {
      normal.fromBufferAttribute(N,i);
      normal.z/=scale;
      normal.x+=.4*u**3*z*normal.z/hl;
    }
    normal.normalize();
    N.setXYZ(i,normal.x,normal.y,normal.z);
  }
  return g;
}
function rod(b, p, q, th, color) { // square bar between two points
  const d = new T.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]), l = d.length();
  const m = new T.Matrix4().compose(new T.Vector3((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2), new T.Quaternion().setFromUnitVectors(UP, d.normalize()), new T.Vector3(th, l, th));
  b.add(UBOX, m, color);
}
// unit wheel (radius 1, axle along z, outer face at +z); scaled per vehicle
const makeWheel = fine => {
  const b = new GB(), cyl = (r, h, z, c, n = 18) => b.put(new T.CylinderGeometry(r, r, h, fine ? n : 12).toNonIndexed(), 0, 0, z, 0, 1, 1, 1, c, PI / 2);
  cyl(1, .62, 0, 0x17181a); cyl(.7, .02, .315, 0x0b0c0d);
  const rim = 0xa9adb1; b.put(new T.TorusGeometry(.67, .05, fine ? 4 : 3, fine ? 18 : 10).toNonIndexed(), 0, 0, .32, 0, 1, 1, 1, rim);
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * PI * 2;
    if (fine) {
      for (const side of [-1,1]) {
        const t=a+side*.15;
        b.put(UBOX,Math.cos(t)*.4,Math.sin(t)*.4,.325,0,.56,.066,.05,rim,0,a+side*.25);
      }
    } else b.put(UBOX, Math.cos(a) * .36, Math.sin(a) * .36, .325, 0, .6, .15, .05, rim, 0, a);
  }
  if (fine) cyl(.16, .07, .325, 0xc4c8cb, 10);
  return b.build();
};
export const WHEEL_GEO = makeWheel(true), WHEEL_LOW = makeWheel(false);
function makeCarGeo(t) {
  const c = VT[t], L = c.L, W = c.W, body = new GB(), det = new GB(), tail = new GB(), head = new GB(), il = new GB(), ir = new GB();
  const GLASS = 0x24343f, TYRE = 0x151515, LIGHT = 0xe9edf0, cl = t === 'bus' || t === 'truck' ? .38 : CAR_CL;
  let lh, glass=null;
  if (t === 'bus') {
    body.add(rbox(L, W, c.hb, .4, .08), TR(0, cl, 0));
    det.add(rbox(L + .03, W + .03, 1.05, .41, .04), TR(0, cl + 1.35, 0), GLASS);
    det.add(rbox(.12, W - .1, 1.6, .05, .02), TR(L / 2 - .02, cl + .9, 0), GLASS);
    const top = cl + c.hb;
    det.box(1.6, top + .2, 0, 2.6, .4, 1.8, 0xd0d3d4); det.box(-3.4, top + .2, 0, 2.2, .4, 1.6, 0xd0d3d4);
    det.box(4.4, top + .04, 0, .9, .08, .9, 0x6a6e70); det.box(-.8, top + .04, 0, .9, .08, .9, 0x6a6e70);
    lh = cl + .55;
  } else if (t === 'truck') {
    body.add(rbox(2.3, W, 2.45, .3, .07), TR(L / 2 - 1.15, cl, 0));
    det.add(rbox(2.32, W + .02, .85, .31, .03), TR(L / 2 - 1.15, cl + 1.35, 0), GLASS);
    det.box(L / 2 - 1.3, cl + 2.47, 0, 1.2, .1, W - .5, 0x2a2c2e);
    det.add(rbox(5.75, W + .03, 3.0, .08, .04), TR(-L / 2 + 2.9, cl + .15, 0), 0xe9e9e4);
    det.box(-L / 2 + 3.5, cl - .05, 0, 7, .3, 1.0, 0x222222);
    lh = cl + .45;
  } else {
    body.add(bodyShell(c), TR(0, 0, 0));
    const top = cl + c.hb, cw = W - .2, hw = cw / 2, tw = hw * .86, xf = c.co + c.cl / 2, xr = c.co - c.cl / 2, yt = top + c.ch - .02;
    glass = cabin(c.cl,cw,c.ch,c.tf,c.tr).translate(c.co,top+c.ch/2-.02,0);
    const rl = c.cl - c.tf - c.tr + .06;
    body.add(rbox(rl, tw * 2 + .05, .07, .14, .03), TR(c.co + (c.tr - c.tf) / 2, yt - .035, 0));
    for (const sz of [-1, 1]) {
      rod(body, [xf, top - .02, sz * hw], [xf - c.tf, yt, sz * tw], .06, 0xffffff);
      rod(body, [xr, top - .02, sz * hw], [xr + c.tr, yt, sz * tw], t === 'sedan' || t === 'taxi' ? .1 : .08, 0xffffff);
      rod(body, [xf, top - .01, sz * hw], [xr, top - .01, sz * hw], .05, 0xffffff);
      const mid = t === 'pickup' ? [c.co - .25] : [c.co - .1, ...(c.cl > 3 ? [c.co - 1.1] : [])];
      for (const x of mid) rod(det, [x, top - .02, sz * (hw + .004)], [x - .04, yt, sz * (tw + .004)], .07, 0x0c0d0f);
      // mirrors, door seams, handles
      body.add(pillow(.11, .145, .23, .04), TR(xf - c.tf * .42, top + .1025, sz * (W / 2 + .1)));
      const mount=xf-c.tf*.42;
      det.put(pillow(.064,.045,.225,.02),mount,top+.029,sz*(W/2-.02),0,1,1,1,0x1c2025,-sz*.22);
      det.put(pillow(.105,.07,.062,.028),mount,top+.013,sz*(hw-.003),0,1,1,1,0x171b21);
      const seams=[xf-.25,mid[0]];
      if(t!=='pickup') seams.push(Math.max(xr+.55,-L/2+1.45));
      for (const x of seams) det.box(x, (top + cl) / 2 + .06, sz * (W / 2 - .001), .012, c.hb * .62, .006, 0x0c0d0f);
      for (const x of [mid[0] + .2, ...(t === 'pickup' ? [] : [mid[0] - .85])]) det.box(x, top - .17, sz * (W / 2 + .008), .17, .03, .025, 0x9a9ea2);
    }
    // grille, lower intakes, bumpers, number plates
    det.box(L / 2 - .02, c.hf - .25, 0, .06, .13, W * .42, 0x0d0e10); det.box(L / 2 - .01, cl + .12, 0, .05, .11, W * .66, 0x121315);
    det.box(-L / 2 + .02, cl + .1, 0, .06, .12, W * .7, 0x17181a);
    det.box(L / 2 + .015, cl + .2, 0, .02, .11, .46, 0xeeeee8); det.box(-L / 2 - .005, cl + .34, 0, .02, .11, .46, 0xf1b52f);
    if (t === 'pickup') {
      // Seat the bed cover inside painted rails, including the tapered rear corners.
      const back = -L / 2 + .15, length = xr - back, centre = back + length / 2;
      body.box(centre, top - .04, 0, length, .13, W - .22, 0xffffff);
      for (const side of [-1, 1]) {
        body.box(centre, top + .035, side * (W / 2 - .145), length, .085, .095, 0xffffff);
        det.box(centre, top + .08, side * (W / 2 - .145), length, .018, .095, 0x25272a);
      }
      det.box(centre, top + .038, 0, length - .04, .035, W - .38, 0x202122);
      for (let i = 1; i < 10; i++) det.box(back + i * length / 10, top + .057, 0, .018, .006, W - .4, 0x33363b);
      det.box(-L / 2, top - .15, 0, .026, .06, .32, 0x222326);
    }
    if (t === 'taxi') { det.box(c.co + .1, top + c.ch + .1, 0, .28, .18, .75, 0xf7f7f2); det.box(c.co + .1, top + c.ch + .2, 0, .3, .02, .77, 0x1a1a1a); }
    lh = c.hf - .2;
  }
  if (t === 'bus' || t === 'truck') for (const x of c.wx) for (const sz of [-1, 1]) // dark half-round arch behind each wheel
    det.put(new T.CylinderGeometry(1, 1, 1, 18, 1, false, PI / 2, PI).toNonIndexed(), x, c.R, sz * (W / 2 - .1), 0, c.R + .09, .23, c.R + .09, 0x0a0b0c, PI / 2);
  const hd = !(t === 'bus' || t === 'truck'), ly = hd ? CAR_CL + c.hb - .24 : lh; // tail lamps sit higher than headlamps on cars
  for (const sz of [-1, 1]) {
    head.box(L / 2 - .02, lh, sz * (W / 2 - .32), .1, .13, .36, 0xffffff);
    tail.box(-L / 2 + .03, ly, sz * (W / 2 - .33), .1, .14, .36, 0xffffff);
  }
  const ind = (b, sz) => { b.box(L / 2 - .035, lh - .11, sz * (W / 2 - .32), .1, .05, .34, 0xffffff); b.box(-L / 2 + .03, ly - .11, sz * (W / 2 - .33), .1, .06, .34, 0xffffff); b.box(L / 2 - 1.5, lh - .02, sz * (W / 2 + .003), .2, .06, .02, 0xffffff); };
  ind(il, -1); ind(ir, 1);
  c.lh = lh; c.lt = ly;
  commercialTrim(det,t,c);
  const bare=det.build();
  if(glass) det.add(glass,new T.Matrix4(),GLASS);
  return { glass, bare, head: head.build(), body: body.build(), detail: glass ? det.build() : bare, tail: tail.build(), il: il.build(), ir: ir.build() };
}
export const CARGEO = {
  get kestrel(){ return sportSaloon('kestrel'); },
  get vortex(){ return sportSaloon('vortex'); }
};
for (const t in VT) if(t!=='bike' && !(t in CARGEO)) CARGEO[t] = makeCarGeo(t);
const paintCache = new Map();
// Local coordinates carry the stripes across panels. Material clones for
// damage and the cockpit keep the same shader without extra draw calls.
class StripedPaint extends T.MeshPhysicalMaterial {
  onBeforeCompile(shader) {
    shader.vertexShader='varying float lateral;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nlateral=position.z;');
    shader.fragmentShader='varying float lateral;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
        float dist=abs(abs(lateral)-.088);
        float aa=max(.001,fwidth(lateral)*.55);
        float mask=1.-smoothstep(.058-aa,.058+aa,dist);
        vec3 stripe=diffuseColor.g>.3?vec3(.009,.012,.02):vec3(.91,.92,.94);
        diffuseColor.rgb=mix(diffuseColor.rgb,stripe,mask);`);
  }
}
export function paintMat(h) {
  if (!paintCache.has(h)) {
    const finish=finishOf(h), Material=finish===finishes[2]?StripedPaint:T.MeshPhysicalMaterial;
    paintCache.set(h,new Material({color:col(h),metalness:.48,...(finish===finishes[1]
      ? {roughness:.63,clearcoat:.14,clearcoatRoughness:.5}
      : {roughness:.32,clearcoat:.86,clearcoatRoughness:.14})}));
  }
  return paintCache.get(h);
}
export const TAIL_OFF = new T.MeshStandardMaterial({ color: col(0x5a0b0b), roughness: .3 });
export const TAIL_ON = new T.MeshStandardMaterial({ color: col(0xd01008), emissive: col(0xff0a06), emissiveIntensity: 1.1 });
export const HEAD = new T.MeshStandardMaterial({ color: col(0xe4e9ee), emissive: col(0xfff2dc), emissiveIntensity: 0, roughness: .15 });
export const IND_OFF = new T.MeshStandardMaterial({ color: col(0x7a4c12), roughness: .3 });
export const IND_ON = new T.MeshStandardMaterial({ color: col(0xffa020), emissive: 0xff9a10, emissiveIntensity: 3 });
