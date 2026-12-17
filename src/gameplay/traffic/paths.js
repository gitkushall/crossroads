import { ARC, ARM, LANES, STOP, clamp, rot, DS } from '../../shared/layout.js';

// ---------- paths ----------
export class Path {
  constructor(pts) {
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const n = Math.floor(cum[cum.length - 1] / DS) + 1;
    const X = new Float32Array(n), Z = new Float32Array(n), H = new Float32Array(n), VM = new Float32Array(n);
    let j = 0;
    for (let i = 0; i < n; i++) {
      const s = i * DS; while (j < pts.length - 2 && cum[j + 1] < s) j++;
      const f = (s - cum[j]) / ((cum[j + 1] - cum[j]) || 1);
      X[i] = pts[j][0] + (pts[j + 1][0] - pts[j][0]) * f; Z[i] = pts[j][1] + (pts[j + 1][1] - pts[j][1]) * f;
    }
    for (let i = 0; i < n - 1; i++) H[i] = Math.atan2(Z[i + 1] - Z[i], X[i + 1] - X[i]);
    H[n - 1] = H[n - 2];
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 3), b = Math.min(n - 1, i + 3);
      let dh = H[b] - H[a]; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      const k = Math.abs(dh) / ((b - a) * DS);
      VM[i] = k > 1e-4 ? Math.min(30, Math.sqrt(2.3 / k)) : 30;
    }
    Object.assign(this, { X, Z, H, VM, n, len: (n - 1) * DS });
  }
  at(s, o) {
    const { X, Z, H, n } = this;
    if (s <= 0) { o.h = H[0]; o.x = X[0] + Math.cos(o.h) * s; o.z = Z[0] + Math.sin(o.h) * s; return o; }
    if (s >= this.len) { const e = s - this.len; o.h = H[n - 1]; o.x = X[n - 1] + Math.cos(o.h) * e; o.z = Z[n - 1] + Math.sin(o.h) * e; return o; }
    const fi = s / DS, i = Math.floor(fi), f = fi - i;
    o.x = X[i] + (X[i + 1] - X[i]) * f; o.z = Z[i] + (Z[i + 1] - Z[i]) * f; o.h = H[i]; return o;
  }
  hAt(s) { return this.H[clamp(Math.floor(s / DS), 0, this.n - 1)]; }
  project(px, pz, s0, s1, out) {
    const { X, Z, H } = this;
    const i0 = Math.max(0, Math.ceil(s0 / DS)), i1 = Math.min(this.n - 1, Math.floor(s1 / DS));
    if (i1 <= i0) return null;
    let bi = -1, bd = 400.0001, near = 20.001; // further than 20 m from the path does not count
    for (let i = i0; i <= i1;) { // every fourth point, jumping over stretches that are certainly further away than the best so far
      const dx = px - X[i], dz = pz - Z[i], d = dx * dx + dz * dz; if (d < bd) { bd = d; bi = i; near = Math.sqrt(d); i += 4; continue; }
      const skip = Math.floor((Math.sqrt(d) - near) / DS - .01); i += skip > 7 ? skip - skip % 4 : 4;
    }
    this.far = bi < 0; if (this.far) return null; // far: nowhere near this stretch, not even close to its ends
    const a = Math.max(i0, bi - 4), b = Math.min(i1, bi + 4);
    for (let i = a; i <= b; i++) { const dx = px - X[i], dz = pz - Z[i], d = dx * dx + dz * dz; if (d < bd) { bd = d; bi = i; } }
    const dx = px - X[bi], dz = pz - Z[bi], c = Math.cos(H[bi]), sn = Math.sin(H[bi]);
    const along = dx * c + dz * sn;
    if (bi === i0 && along < 0) return null;
    if (bi === i1 && along > 0) return null;
    out.s = bi * DS + along; out.sd = -dx * sn + dz * c; out.d = Math.abs(out.sd); return out;
  }
}
function bez(p0, p1, p2, p3, t) { const u = 1 - t; return [u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]; }
export const PATHS = [];
export function routePoints(route, lane, ARM) { // through a junction at 0,0, arriving from +z
    const off = LANES[lane], pts = [[off, ARM], [off, ARC]];
    if (route === 'S') pts.push([off, -ARM]);
    else {
      const right = route === 'R', P1 = right ? [ARC, off] : [-ARC, -off], d2 = right ? [1, 0] : [-1, 0];
      const R = right ? ARC - off : ARC + off, kk = R * .5523;
      const c1 = [off, ARC - kk], c2 = [P1[0] - d2[0] * kk, P1[1] - d2[1] * kk];
      for (let i = 1; i <= 30; i++) pts.push(bez(pts[1], c1, c2, P1, i / 30));
      pts.push([right ? ARM : -ARM, P1[1]]);
    }
    return pts;
}
for (let k = 0; k < 4; k++) {
  const mk = (route, lane) => {
    const pts = routePoints(route, lane, ARM), local = new Path(pts), world = new Path(pts.map(([x, z]) => rot(k, x, z)));
    world.LX = local.X; world.stopS = ARM - STOP; world.boxS = ARM - ARC; world.route = route; world.k = k;
    return world;
  };
  PATHS.push({ S0: mk('S', 0), S1: mk('S', 1), L: mk('L', 0), R: mk('R', 1) });
}
export function yieldFor(P, W) { const lim = W / 2 - .15; for (let i = Math.ceil(P.boxS / DS); i < P.n; i++) if (P.LX[i] < lim) return i * DS; return P.boxS + 5; }
