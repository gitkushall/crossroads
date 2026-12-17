import { GB, pillow } from '../core/build.js';
import * as T from 'three';
import { PI } from '../core/layout.js';
import { UP, UBOX, col } from '../core/build.js';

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
export const VT = { // hf = nose height, R = wheel radius
  sedan: { L: 4.65, W: 1.82, hb: .68, cl: 2.75, co: -.3, ch: .5, tf: .85, tr: .62, w: 30, hf: .72, R: .34 },
  hatch: { L: 4.05, W: 1.76, hb: .7, cl: 2.7, co: -.6, ch: .55, tf: .8, tr: .35, w: 18, hf: .76, R: .33 },
  suv: { L: 4.85, W: 1.95, hb: .83, cl: 3.2, co: -.75, ch: .62, tf: .7, tr: .3, w: 22, hf: .92, R: .39 },
  pickup: { L: 5.45, W: 2.0, hb: .85, cl: 2.15, co: .45, ch: .66, tf: .66, tr: .12, w: 6, hf: .98, R: .4 },
  van: { L: 5.25, W: 2.0, hb: .93, cl: 3.95, co: -.58, ch: 1.0, tf: .7, tr: .08, w: 7, hf: 1.0, R: .36 },
  taxi: { L: 4.65, W: 1.82, hb: .68, cl: 2.75, co: -.3, ch: .5, tf: .85, tr: .62, w: 6, hf: .72, R: .34 },
  bus: { L: 12, W: 2.55, hb: 2.9, w: 4, R: .48 },
  truck: { L: 8.3, W: 2.45, hb: 1.0, w: 7, R: .48 },
};
export const PAINTS = [0xf1f1ee, 0xf1f1ee, 0xe6e6e1, 0x111214, 0x16171a, 0x1c1d20, 0xb8bcc0, 0xa6aaae, 0x5c6166, 0x464b51, 0x1d2c4a, 0x8e1717, 0x2a5aa8, 0xc9b68e, 0x2f4f3a, 0xd4651c, 0x6d1f2e, 0x7f8c99];
export const BUSPAINT = [0xf2f2ee, 0x1f5fae, 0xc8202a, 0x1d8a4e, 0xf0b400];
for (const t in VT) { const c = VT[t], L = c.L; c.wx = t === 'bus' ? [L / 2 - 2.6, -L / 2 + 3] : t === 'truck' ? [L / 2 - 1.2, -L / 2 + 1.6, -L / 2 + 2.9] : [L / 2 - .9, -L / 2 + .92]; }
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
function bodyShell(c) { // side profile with real wheel arches, extruded across the width and tapered towards the ends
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
  const g = new T.ExtrudeGeometry(s, { depth: c.W - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, -c.W / 2 + b);
  const P = g.attributes.position;
  for (let i = 0; i < P.count; i++) P.setZ(i, P.getZ(i) * (1 - .1 * Math.pow(Math.min(1, Math.abs(P.getX(i)) / hl), 4)));
  return smooth(g);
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
  for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; b.put(UBOX, Math.cos(a) * .36, Math.sin(a) * .36, .325, 0, .6, .15, .05, rim, 0, a); }
  if (fine) cyl(.16, .07, .325, 0xc4c8cb, 10);
  return b.build();
};
export const WHEEL_GEO = makeWheel(true), WHEEL_LOW = makeWheel(false);
function makeCarGeo(t) {
  const c = VT[t], L = c.L, W = c.W, body = new GB(), det = new GB(), tail = new GB(), head = new GB(), il = new GB(), ir = new GB();
  const GLASS = 0x10161c, TYRE = 0x151515, LIGHT = 0xe9edf0, cl = t === 'bus' || t === 'truck' ? .38 : CAR_CL;
  let lh;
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
    det.add(cabin(c.cl, cw, c.ch, c.tf, c.tr), TR(c.co, top + c.ch / 2 - .02, 0), GLASS);
    const rl = c.cl - c.tf - c.tr + .06;
    body.add(rbox(rl, tw * 2 + .05, .07, .14, .03), TR(c.co + (c.tr - c.tf) / 2, yt - .035, 0));
    for (const sz of [-1, 1]) {
      rod(body, [xf, top - .02, sz * hw], [xf - c.tf, yt, sz * tw], .06, 0xffffff);
      rod(body, [xr, top - .02, sz * hw], [xr + c.tr, yt, sz * tw], t === 'sedan' || t === 'taxi' ? .1 : .08, 0xffffff);
      rod(body, [xf, top - .01, sz * hw], [xr, top - .01, sz * hw], .05, 0xffffff);
      const mid = t === 'pickup' ? [c.co - .25] : [c.co - .1, ...(c.cl > 3 ? [c.co - 1.1] : [])];
      for (const x of mid) rod(det, [x, top - .02, sz * (hw + .004)], [x - .04, yt, sz * (tw + .004)], .07, 0x0c0d0f);
      // mirrors, door seams, handles
      body.add(pillow(.11, .145, .23, .04), TR(xf - c.tf * .42, top + .1025, sz * (W / 2 + .1))); body.box(xf - c.tf * .42, top + .035, sz * (W / 2 - .03), .05, .035, .14, 0xffffff);
      for (const x of [xf - .25, mid[0], Math.max(xr + .55, -L / 2 + 1.45)]) det.box(x, (top + cl) / 2 + .06, sz * (W / 2 - .001), .012, c.hb * .62, .006, 0x0c0d0f);
      for (const x of [mid[0] + .2, ...(t === 'pickup' ? [] : [mid[0] - .85])]) det.box(x, top - .17, sz * (W / 2 + .008), .17, .03, .025, 0x9a9ea2);
    }
    // grille, lower intakes, bumpers, number plates
    det.box(L / 2 - .02, c.hf - .25, 0, .06, .13, W * .42, 0x0d0e10); det.box(L / 2 - .01, cl + .12, 0, .05, .11, W * .66, 0x121315);
    det.box(-L / 2 + .02, cl + .1, 0, .06, .12, W * .7, 0x17181a);
    det.box(L / 2 + .015, cl + .2, 0, .02, .11, .46, 0xeeeee8); det.box(-L / 2 - .005, cl + .34, 0, .02, .11, .46, 0xeeeee8);
    if (t === 'pickup') det.box(-L / 2 + 1.15, top + .006, 0, 1.95, .02, W - .36, 0x202122);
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
  return { head: head.build(), body: body.build(), detail: det.build(), tail: tail.build(), il: il.build(), ir: ir.build() };
}
export const CARGEO = {}; for (const t in VT) CARGEO[t] = makeCarGeo(t);
const paintCache = new Map();
export function paintMat(h) {
  if (!paintCache.has(h)) paintCache.set(h, new T.MeshPhysicalMaterial({ color: col(h), metalness: .4, roughness: .4, clearcoat: 1, clearcoatRoughness: .06 }));
  return paintCache.get(h);
}
export const TAIL_OFF = new T.MeshStandardMaterial({ color: col(0x5a0b0b), roughness: .3 });
export const TAIL_ON = new T.MeshStandardMaterial({ color: col(0xd01008), emissive: col(0xff0a06), emissiveIntensity: 1.1 });
export const HEAD = new T.MeshStandardMaterial({ color: col(0xe4e9ee), emissive: col(0xfff2dc), emissiveIntensity: 0, roughness: .15 });
export const IND_OFF = new T.MeshStandardMaterial({ color: col(0x7a4c12), roughness: .3 });
export const IND_ON = new T.MeshStandardMaterial({ color: col(0xffa020), emissive: 0xff9a10, emissiveIntensity: 3 });
