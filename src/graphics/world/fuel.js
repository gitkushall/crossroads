// Gas stations: a canopy over three pump islands, a small shop behind, a price sign by the road.
// Placed after the garages, on free plots spread over the island.
import * as T from 'three';
import { GARAGES, HOME, STATIONS, WALLS, post } from '../../shared/solids.js';
import { registerBuilding } from './lighting.js';
import { GB, UCYL, tex } from '../core/build.js';
import { MAT, addMesh } from './materials.js';
import { LAMP_MAT } from './furniture.js';
import { plots } from './garage.js';

const BRANDS = [['Crossroads Fuel', '#c81e1e'], ['Harbour Gas', '#1d5fae'], ['Ring Road Petrol', '#1b7f45'], ['Parkside Fuel', '#d9730d'], ['Island Gas', '#6b2fa0']];
const WIDE = 18, DEEP = 12, ROOF = 4.6, ISLANDS = [-4.5, 0, 4.5], BAYS = [-6.75, -2.25, 2.25, 6.75];

export function buildStations() {
  const free = plots(WIDE, DEEP, 3.2).filter(p => GARAGES.every(g => Math.hypot(g.x - p.cx, g.z - p.cz) > 45) && Math.hypot(p.cx - HOME.x, p.cz - HOME.z) > 30);
  if (!free.length) return;
  const chosen = [], gap = p => Math.min(...chosen.map(c => Math.hypot(p.cx - c.cx, p.cz - c.cz)));
  free.sort((a, b) => Math.hypot(a.cx - HOME.x, a.cz - HOME.z) - Math.hypot(b.cx - HOME.x, b.cz - HOME.z)); chosen.push(free[0]); // one not far from home
  while (chosen.length < BRANDS.length) { let best = null, far = 90; for (const p of free) { const d = gap(p) - Math.max(0, Math.hypot(p.cx, p.cz) - 260); if (d > far) { far = d; best = p; } } if (!best) break; chosen.push(best); }

  const solid = new GB(), metal = new GB(), paint = new GB(), glass = new GB(), lamps = new GB(), signs = new GB();
  const rows = BRANDS.length + 1, sign = tex(1024, 128 * rows, g => {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    BRANDS.forEach(([name, colour], i) => { const y = i * 128; g.fillStyle = colour; g.fillRect(0, y, 1024, 128); g.fillStyle = '#fff'; g.fillRect(0, y + 110, 1024, 8); g.font = '800 70px sans-serif'; g.fillText(name, 512, y + 58); });
    const y = BRANDS.length * 128; g.fillStyle = '#16181b'; g.fillRect(0, y, 1024, 128); g.fillStyle = '#ffd23c'; g.font = '800 84px sans-serif'; g.fillText('$3.00 / gal', 512, y + 66);
  });
  const band = (i, a, b, c, d) => { const v0 = 1 - (i + 1) / rows, v1 = 1 - i / rows; signs.quad(a, b, c, d, [[0, v0], [1, v0], [1, v1], [0, v1]], 0xffffff); };

  chosen.forEach(({ cx, cz, n: [nx, nz] }, i) => {
    const [name, colour] = BRANDS[i], brand = new T.Color(colour).getHex(), ry = Math.atan2(nx, nz), f = DEEP / 2;
    const at = (u, w) => [cx + nx * w + nz * u, cz + nz * w - nx * u]; // u: along the road, w: towards it
    const b = (g, u, y, w, sx, sy, sz, c) => { const [x, z] = at(u, w); g.box(x, y, z, sx, sy, sz, c, ry); };
    const pipe = (g, u, y, w, r, h, c) => { const [x, z] = at(u, w); g.put(UCYL, x, y, z, ry, r, h, r, c); };
    const P = (u, y, w) => { const [x, z] = at(u, w); return [x, y, z]; };
    const wall = (u0, u1, w0, w1) => { const [a, c] = at(u0, w0), [d, e] = at(u1, w1); WALLS.push([Math.min(a, d), Math.min(c, e), Math.max(a, d), Math.max(c, e)]); };

    // ground: forecourt and the drive over the pavement
    b(solid, 0, .03, 0, WIDE, .06, DEEP, 0x8d9093); b(solid, 0, .02, f + 2.2, 7, .04, 4.4, 0x7d8083);
    for (const u of BAYS) b(paint, u, .065, .9, .08, .01, 4.6, 0xe9e4d2); // bay lines
    // the shop at the back
    const S0 = -f, S1 = -f + 3.4, H = 3.3;
    b(solid, -2, H / 2, (S0 + S1) / 2, 11, H, 3.4, 0xe9e5dc); b(solid, -2, H + .12, (S0 + S1) / 2 + .2, 11.6, .24, 4, 0x3a3d41);
    b(glass, -3.4, 1.45, S1 + .01, 6.4, 1.9, .04, 0x5d7484); b(metal, 2.1, 1.1, S1 + .01, 1.2, 2.2, .05, 0x2b3035); // windows and a door
    b(paint, -2, H - .35, S1 + .03, 11, .5, .03, brand);
    wall(-7.5, 3.5, S0, S1); { const [a, c] = at(-7.5, S0), [d, e] = at(3.5, S1); registerBuilding(Math.min(a, d), Math.min(c, e), Math.max(a, d), Math.max(c, e), H); }
    // air and water, and a bin, beside the shop
    b(metal, 6, .7, S0 + 1, .6, 1.4, .5, 0x2a5e9a); b(metal, 7.4, .45, S0 + 1, .6, .9, .6, 0x2d6b3a); wall(5.6, 7.8, S0 + .6, S0 + 1.4);
    // pump islands, each with a pump and a pillar at both ends holding the canopy
    const I0 = -.6, I1 = 2.6;
    for (const u of ISLANDS) {
      b(solid, u, .1, (I0 + I1) / 2, .9, .2, I1 - I0, 0xcfd0cc); b(paint, u, .205, (I0 + I1) / 2, .92, .01, I1 - I0 + .02, 0xf2c200);
      for (const w of [I0 + .25, I1 - .25]) pipe(metal, u, ROOF / 2, w, .12, ROOF, 0xd8dadc);
      b(solid, u, 1.0, 1, .55, 1.6, .9, 0xf4f4f2); b(paint, u, 1.62, 1, .57, .32, .92, brand); b(glass, u, 1.15, 1, .58, .28, .4, 0x1c2a33);
      for (const s of [-1, 1]) { b(metal, u + s * .3, 1, 1.2, .06, .5, .1, 0x1b1c1e); b(metal, u + s * .32, .7, 1.45, .03, .6, .03, 0x1b1c1e); } // nozzles and hoses
      wall(u - .45, u + .45, I0, I1);
    }
    // canopy
    const C0 = -1.8, C1 = 3.8, Cw = WIDE - .4;
    b(metal, 0, ROOF + .22, (C0 + C1) / 2, Cw, .45, C1 - C0, 0xf2f2f0); b(paint, 0, ROOF + .22, C1 + .01, Cw, .45, .03, brand); b(paint, 0, ROOF + .22, C0 - .01, Cw, .45, .03, brand);
    for (const s of [-1, 1]) b(paint, s * Cw / 2, ROOF + .22, (C0 + C1) / 2, .03, .45, C1 - C0, brand);
    for (const u of [-6.75, -2.25, 2.25, 6.75]) b(lamps, u, ROOF - .02, 1, 1.2, .04, 2.2, 0xffffff);
    const y0 = ROOF + .5, y1 = ROOF + 1.15, hw = 4.2; band(i, P(-hw, y0, C1 + .03), P(hw, y0, C1 + .03), P(hw, y1, C1 + .03), P(-hw, y1, C1 + .03)); b(solid, 0, (y0 + y1) / 2, C1 - .03, 2 * hw + .2, y1 - y0 + .1, .06, 0x222427);
    // the price sign at the corner by the road
    const su = WIDE / 2 - .8, sw = f - .5, q0 = 3.2, q1 = 4.9, half = 1.1; pipe(metal, su, q0 / 2, sw, .14, q0, 0x5b6167); const [px, pz] = at(su, sw); post(px, pz, .2); wall(su - .2, su + .2, sw - .2, sw + .2);
    for (const k of [1, -1]) { const w = sw + k * .09; band(i, P(su - k * half, q1 - .55, w), P(su + k * half, q1 - .55, w), P(su + k * half, q1, w), P(su - k * half, q1, w)); band(BRANDS.length, P(su - k * half, q0, w), P(su + k * half, q0, w), P(su + k * half, q1 - .6, w), P(su - k * half, q1 - .6, w)); }
    b(solid, su, (q0 + q1) / 2, sw, 2 * half + .12, q1 - q0 + .12, .14, 0x222427);

    STATIONS.push({ x: cx, z: cz, nx, nz, name, pumps: BAYS.map(u => { const [x, z] = at(u, 1); return { x, z }; }) });
  });
  addMesh(solid.build(), MAT.static); addMesh(metal.build(), MAT.metal); addMesh(paint.build(), MAT.static);
  addMesh(glass.build(), new T.MeshStandardMaterial({ vertexColors: true, metalness: .4, roughness: .2 }));
  addMesh(lamps.build(), LAMP_MAT, false, false); addMesh(signs.build(), new T.MeshStandardMaterial({ map: sign, roughness: .5, emissive: 0xffffff, emissiveIntensity: .12, emissiveMap: sign }), false, false);
}
