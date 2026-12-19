import { mobile } from './quality.js';
import * as T from 'three';
import { PI, clamp, rint, rnd } from '../../shared/layout.js';
import { ANISO } from './renderer.js';

// ---------- helpers ----------
export const col = h => new T.Color(h).convertSRGBToLinear();
export const M = new T.Matrix4(), V = new T.Vector3(), Q = new T.Quaternion(), S = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
export const UBOX = new T.BoxGeometry(1, 1, 1).toNonIndexed();
const USPH = new T.SphereGeometry(1, 14, 10).toNonIndexed();
export const UCYL = new T.CylinderGeometry(1, 1, 1, 12).toNonIndexed();

export class GB {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.si = []; this.bone = 0; }
  add(geo, m, color) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, C = g.attributes.color;
    const nm = new T.Matrix3().getNormalMatrix(m), v = new T.Vector3();
    const cc = color == null ? null : (color.isColor ? color : col(color));
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
      if (U) this.uv.push(U.getX(i), U.getY(i)); else this.uv.push(0, 0);
      if (cc) this.c.push(cc.r, cc.g, cc.b); else if (C) this.c.push(C.getX(i), C.getY(i), C.getZ(i)); else this.c.push(1, 1, 1);
      this.si.push(this.bone);
    }
    return this;
  }
  put(geo, x, y, z, ry, sx, sy, sz, color, rx = 0, rz = 0) {
    Q.setFromEuler(new T.Euler(rx, ry, rz, 'YXZ'));
    M.compose(V.set(x, y, z), Q, S.set(sx, sy, sz));
    return this.add(geo, M, color);
  }
  box(x, y, z, sx, sy, sz, color, ry = 0) { return this.put(UBOX, x, y, z, ry, sx, sy, sz, color); }
  quad(a, b, c, d, uvs, color) { // a,b,c,d corners [x,y,z]; flips to face +normal hint if needed
    const cc = color.isColor ? color : col(color);
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]];
    const l = Math.hypot(...n) || 1; n = n.map(x => x / l);
    for (const [p, uv] of [[a, uvs[0]], [b, uvs[1]], [c, uvs[2]], [a, uvs[0]], [c, uvs[2]], [d, uvs[3]]]) {
      this.p.push(...p); this.n.push(...n); this.uv.push(...uv); this.c.push(cc.r, cc.g, cc.b); this.si.push(this.bone);
    }
  }
  build(skin) {
    const g = new T.BufferGeometry();
    if (skin) {
      const n = this.si.length, idx = new Uint16Array(n * 4), w = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { idx[i * 4] = this.si[i]; w[i * 4] = 1; }
      g.setAttribute('skinIndex', new T.Uint16BufferAttribute(idx, 4));
      g.setAttribute('skinWeight', new T.Float32BufferAttribute(w, 4));
    }
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    return g;
  }
}

export function tex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  // Bake at authored size to preserve UVs and the generator's random sequence.
  let source=c;
  if(mobile && Math.max(w,h)>1024) {
    source=document.createElement('canvas');
    source.width=w/2; source.height=h/2;
    source.getContext('2d').drawImage(c,0,0,source.width,source.height);
  }
  const t = new T.CanvasTexture(source);
  t.encoding = T.sRGBEncoding; t.anisotropy = ANISO;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  if (rep) t.repeat.set(rep[0], rep[1]);
  return t;
}
export function grain(g, w, h, amp, speck = 0, specAmp = 40) {
  const id = g.getImageData(0, 0, w, h), d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    let n = (Math.random() - .5) * amp;
    if (speck && Math.random() < speck) n += (Math.random() < .5 ? -1 : 1) * specAmp;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  g.putImageData(id, 0, 0);
}
export function blotches(g, w, h, n, rMin, rMax, rgb, aMin, aMax) {
  for (let i = 0; i < n; i++) {
    const x = Math.random() * w, y = Math.random() * h, r = rnd(rMin, rMax);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${rgb},${rnd(aMin, aMax)})`); gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
}
export function cracks(g, w, h, n, len, a) {
  for (let i = 0; i < n; i++) {
    let x = Math.random() * w, y = Math.random() * h, ang = Math.random() * PI * 2;
    g.strokeStyle = `rgba(15,15,15,${a})`; g.lineWidth = rnd(.6, 1.6); g.beginPath(); g.moveTo(x, y);
    const k = rint(5, 14);
    for (let j = 0; j < k; j++) { ang += rnd(-.7, .7); x += Math.cos(ang) * len; y += Math.sin(ang) * len; g.lineTo(x, y); }
    g.stroke();
  }
}

export function pillow(X, Y, Z, rad) { // box with truly round edges and smooth normals, any size
  const h = [X / 2, Y / 2, Z / 2], r0 = Math.min(rad, ...h.map(v => v * .98)), g = new T.BoxGeometry(2, 2, 2, 7, 7, 7).toNonIndexed(), P = g.attributes.position, N = g.attributes.normal;
  const step = [0, .29, .62, 1], v = [0, 0, 0], n = [0, 0, 0];
  for (let i = 0; i < P.count; i++) { let l = 0;
    for (let a = 0; a < 3; a++) { const u = P.array[i * 3 + a], k = Math.round((1 - Math.abs(u)) * 3.5), w = h[a] - r0 * step[k], q = Math.sign(u) * w, inner = clamp(q, -(h[a] - r0), h[a] - r0); v[a] = inner; n[a] = q - inner; l += n[a] * n[a]; }
    l = Math.sqrt(l) || 1; for (let a = 0; a < 3; a++) { P.array[i * 3 + a] = v[a] + n[a] / l * r0; N.array[i * 3 + a] = n[a] / l; } }
  return g;
}
export const ROT = [0, 1, 2, 3].map(k => new T.Matrix4().makeRotationY(k * PI / 2));
