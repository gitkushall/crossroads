import { CW_MID, HALF, pick, rnd, rot } from '../../shared/layout.js';
import { BEND, RING, OUTER, junctions } from '../../shared/island.js';
import { shops, sky3, state } from '../../shared/state.js';
import { visuals } from '../../shared/visuals.js';

// ---------- walking around the island ----------
// People walk from street corner to street corner. A corner is { j: junction (0 = the centre), sx, sz: which side of it }.
// Crossing ids: four successive arms for each signal-controlled junction.
const ARMS = [[0, 1], [1, 0], [0, -1], [-1, 0]]; // the way each street leaves a junction
const keepRight = (dx, dz, sx, sz) => (dx ? dx * -sz : -dz * -sx) > 0 ? rnd(7.9, 8.6) : rnd(8.65, 9.3); // on the road side or the shop side, so people pass each other; clear of the trees
export const crossingFrame = (id, x, z) => { if (id < 4) return rot(-id, x, z); const [a, b] = junctions[1 + ((id - 4) >> 2)]; return rot(-(id & 3), x - a, z - b); }; // the crossing runs along x, 12.5 to 16.5 m out
export const viewer = () => { const P = state.player, p = P && (P.mode === 'drive' ? { x: P.car.cx, z: P.car.cz } : P.me); return p || { x: 0, z: 0 }; };
const seen = (x, z, r) => { const v = viewer(); return Math.hypot(x - v.x, z - v.z) < r; };

function walkStreet(at, arm, out) { // along a street to the next corner
  const [dx, dz] = ARMS[arm], [cx, cz] = junctions[at.j], o = keepRight(dx, dz, at.sx, at.sz), k = (at.j - 1) % 4, outer = at.j>4, radius=outer?OUTER:RING, tangent=radius-BEND;
  const put = (x, z, extra) => out.push({ x, z, ...extra }), along = d => dx ? [cx + dx * d, cz + at.sz * o] : [cx + at.sx * o, cz + dz * d];
  put(...along(19.5 + rnd(0, 3)));
  if (at.j === 0 || arm === (k + 2) % 4 || (!outer && arm===k)) { // between the centre and the coast road
    put(...along(RING - 19.5 - rnd(0, 3))); return { j: at.j === 0 ? 1 + arm : arm===k ? at.j+4 : outer ? at.j-4 : 0, sx: dx ? -dx : at.sx, sz: dz ? -dz : at.sz };
  }
  if (arm === k) { // down to the water, a stroll along the promenade, and back
    const [lx] = rot(-k, at.sx, at.sz), t = Math.sign(lx), far = rnd(28, 150), b = rnd(8.3, 9.2), L = (x, z) => { const [X, Z] = rot(k, x, z+RING); put(X, Z, { open: true }); };
    L(t * o, 207); L(t * 12.5, 215.5); L(t * far, 214.6 + rnd(0, .8)); L(t * (far + 1.2), 216.3 + rnd(0, .4)); L(t * 12.5, 216.6); L(t * b, 207); put(...rot(k, t * b, OUTER + 19.5 + rnd(0, 3))); return at;
  }
  const t = arm === (k + 1) % 4 ? 1 : -1, side = Math.sign(rot(-k, at.sx, at.sz)[1]), w = side * o; // round the bend to the next side junction
  for (let i = 0; i <= 8; i++) { const a = i * Math.PI / 16; put(...rot(k, t * (tangent + (BEND + w) * Math.sin(a)), tangent + (BEND + w) * Math.cos(a))); }
  const n = ((k + t) % 4 + 4) % 4, [x, z] = rot(n, -t * (19.5 + rnd(0, 3)), radius + w); put(x, z);
  const [sx, sz] = rot(n, -t, side); return { j: (outer?5:1) + n, sx: Math.sign(sx), sz: Math.sign(sz) };
}
function walkOver(at, alongX, out) { // over the road to the facing corner
  const [cx, cz] = junctions[at.j], u = CW_MID + rnd(-1.6, 1.6), a = HALF + rnd(.6, 1.9), b = HALF + rnd(.6, 2), arm = alongX ? (at.sz > 0 ? 0 : 2) : (at.sx > 0 ? 1 : 3), cross = at.j ? 4 + (at.j - 1) * 4 + arm : arm;
  if (alongX) { out.push({ x: cx + at.sx * a, z: cz + at.sz * u, cross }, { x: cx - at.sx * b, z: cz + at.sz * u, endCross: true }); return { ...at, sx: -at.sx }; }
  out.push({ x: cx + at.sx * u, z: cz + at.sz * a, cross }, { x: cx + at.sx * u, z: cz - at.sz * b, endCross: true }); return { ...at, sz: -at.sz };
}
// at.on: 'z' when standing on the pavement of the street that runs along z, 'x' for the other one; at.came: what not to do next, so nobody turns straight round
export function onward(at, out, legs) {
  for (let n = 0; n < legs; n++) {
    const [cx, cz] = junctions[at.j], ways = [];
    for (const alongX of [true, false]) if (at.came !== 'over' + alongX) ways.push({ over: true, alongX, on: alongX ? 'z' : 'x', w: at.j ? .6 : 1.5 });
    ARMS.forEach(([dx, dz], arm) => { if ((dx ? dx === at.sx : dz === at.sz) && at.came !== 'arm' + arm) ways.push({ arm, on: dx ? 'x' : 'z', w: at.j && arm === at.j - 1 ? .5 : 1 }); });
    let r = Math.random() * ways.reduce((s, w) => s + w.w, 0); const go = ways.find(w => (r -= w.w) <= 0) || ways[0];
    if (at.on !== go.on) out.push({ x: cx + at.sx * (10 + rnd(-.7, .7)), z: cz + at.sz * (10 + rnd(-.7, .7)) });
    const to = go.over ? walkOver(at, go.alongX, out) : walkStreet(at, go.arm, out), quay = !go.over && to === at;
    at = { j: to.j, sx: to.sx, sz: to.sz, on: go.on, came: go.over ? 'over' + go.alongX : quay ? 'arm' + go.arm : null };
    if (!go.over && !quay) { const [cx1, cz1] = junctions[at.j], p = out[out.length - 1]; at.on = Math.abs(p.x - cx1) > Math.abs(p.z - cz1) ? 'x' : 'z'; at.came = 'arm' + ARMS.findIndex(([dx, dz]) => at.on === 'x' ? dx === Math.sign(p.x - cx1) : dz === Math.sign(p.z - cz1)); }
  }
  return at;
}
export function pedRoute(init) { // somewhere near the player, but out of sight unless the city is just being filled
  let wps, node;
  for (let n = 0; n < 14; n++) {
    const j = Math.random() < .45 ? 0 : Math.floor(rnd(1, junctions.length)), at = { j, sx: pick([-1, 1]), sz: pick([-1, 1]), on: pick(['x', 'z']), came: null };
    wps = []; node = onward(at, wps, Math.floor(rnd(2, 5)));
    while (wps.length > 3 && (wps[0].cross != null || wps[0].endCross)) wps.shift();
    const a = wps[0], b = wps[1]; if (!b || a.cross != null || b.endCross) continue;
    if (init) break;
    const f = Math.random(), x = a.x + (b.x - a.x) * f, z = a.z + (b.z - a.z) * f; if (seen(x, z, 85) || !seen(x, z, n < 10 ? 170 : 400)) continue;
    wps[0] = { x, z }; break;
  }
  return { wps, node };
}
export const outOfSight = p => !seen(p.x, p.z, 95), farAway = p => !seen(p.x, p.z, 215);
// Insert one detour on a long sidewalk segment, leaving crossing waypoints intact.
export function planVisit(p,init) {
  if(p.age==='kid'||p.phone||p.carry||p.umb && sky3.rain>.3||Math.random()>.52) return;
  for(let i=p.i;i<p.wp.length;i++) {
    const a=i===p.i?p:p.wp[i-1], b=p.wp[i];
    const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
    if(len<9 || b.endCross || b.cross!=null) continue;
    const options=[];
    for(const shop of shops) {
      const {x,z,nx,nz}=shop;
      if(shop.reserved || Math.abs(nx*dx+nz*dz)>1) continue;
      const t=((x-a.x)*dx+(z-a.z)*dz)/(len*len);
      const depth=(a.x-x)*nx+(a.z-z)*nz;
      if(depth>1 && depth<9 && t*len>2 && (1-t)*len>2) options.push({shop,depth,t});
    }
    if(!options.length) continue;
    const {shop,depth,t}=pick(options);
    shop.reserved=true; p.shop=shop; p.doorDistance=Math.abs(shop.x*shop.nx + shop.z*shop.nz);
    const at=(d,extra)=>({x:shop.x+shop.nx*d,z:shop.z+shop.nz*d,visit:true,...extra});
    p.wp.splice(i,0,at(depth,{tol:.55}),at(.52),at(-1.42,{checkout:shop,delay:rnd(3,8)}),at(.55),
      {x:a.x+dx*t+dx/len*1.5,z:a.z+dz*t+dz/len*1.5,visit:true,tol:.55});
    if(init && Math.random()<.55) {
      const place=at(rnd(.7,depth));
      p.x=place.x; p.z=place.z; p.i=i+1;
    }
    return;
  }
}
export function purchase(p,shop) { shop.reserved=false; shop.customer=null; visuals.giveBag(p,shop); p.carry=true; }
