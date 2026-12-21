import { cars } from '../../shared/state.js';
import { PARKED, postsNear, wallsNear } from '../../shared/solids.js';
import { clamp, smooth01 } from '../../shared/layout.js';

// Support points in bike space (forward, height, half-width). The high parts
// sweep a much wider arc than the tyre contact patches during a fall.
const profile = [
  [-1.05,.32,.09],[-.73,.64,.12],[-.77,.55,.31],[-.98,.92,.05],
  [-.92,.83,.23],[-.76,.95,.15],[-.48,.94,.17],[-.22,.46,.32],
  [.12,1.01,.23],[.29,.98,.39],[.43,1.17,.14],[.53,1.12,.44],
  [.63,.91,.27],[.93,.92,.18],[.73,.66,.11],[1.05,.32,.09]
];

// Find a separating plane from the upright wheelbase, so even if the
// handlebar has crossed a narrow post we stay on its original side.
function clearance(c, roll) {
  const co = Math.cos(c.h), si = Math.sin(c.h);
  const sin = Math.sin(roll), cos = Math.cos(roll);
  let dx = 0, dz = 0;
  function push(nx,nz,gap) {
    if (gap > 1.7) return;
    const forward = nx*co+nz*si, across = nz*co-nx*si;
    let reach = 0;
    for (const [x,y,w] of profile) {
      reach = Math.max(reach,-forward*x-across*y*sin+Math.abs(across)*w*cos);
    }
    const d = reach+.025-gap-nx*dx-nz*dz;
    if (d>0) { dx+=nx*d; dz+=nz*d; }
  }
  function box(x,z,halfX,halfZ,h) {
    const ca = Math.cos(h), sa = Math.sin(h);
    const a = (c.cx-x)*ca+(c.cz-z)*sa, b = (c.cz-z)*ca-(c.cx-x)*sa;
    if (Math.abs(a)>halfX+2 || Math.abs(b)>halfZ+2) return;
    const f = co*ca+si*sa, g = si*ca-co*sa;
    let best = Infinity, nx = 0, nz = 0;
    for (let i=-3;i<=3;i++) {
      const u = a+i*.21*f, v = b+i*.21*g;
      const du = u-clamp(u,-halfX,halfX), dv = v-clamp(v,-halfZ,halfZ);
      const d = du*du+dv*dv;
      if (d<best) { best=d; nx=du; nz=dv; }
    }
    if (best<1e-8) return;
    const dist = Math.sqrt(best);
    nx/=dist; nz/=dist;
    push(nx*ca-nz*sa,nz*ca+nx*sa,a*nx+b*nz-halfX*Math.abs(nx)-halfZ*Math.abs(nz));
  }
  function vehicle(o) {
    if (o===c || Math.abs(c.cx-o.cx)>o.L/2+3 || Math.abs(c.cz-o.cz)>o.L/2+3) return;
    box(o.cx,o.cz,o.L/2,o.W/2,o.h);
  }
  for (const o of cars) vehicle(o);
  for (const o of PARKED) vehicle(o);
  for (const o of postsNear(c.cx,c.cz)) {
    const x=c.cx-o.x, z=c.cz-o.z, along=clamp(x*co+z*si,-.63,.63);
    const ax=x-along*co, az=z-along*si, d=Math.hypot(ax,az);
    if (d>.001 && d<o.rad+1.7) push(ax/d,az/d,(ax*x+az*z)/d-o.rad);
  }
  for (const [x,z,X,Z] of wallsNear(c.cx,c.cz)) {
    box((x+X)/2,(z+Z)/2,(X-x)/2,(Z-z)/2,0);
  }
  return {dx,dz};
}

export function settleBike(c, bike) {
  let roll = clamp(bike.rotation.x,-1.25,1.25);
  bike.position.y+=.08*(Math.cos(bike.rotation.x)-Math.cos(roll));
  bike.rotation.x=roll;
  if (Math.abs(roll)<.17) return;
  let {dx,dz} = clearance(c,roll);
  // Against a solid surface the bike can come to rest part-way over.
  // Limit how far the wheels slide from the physical interaction point.
  if (Math.hypot(dx,dz)>.4) {
    const full = clearance(c,Math.sign(roll)*1.25);
    const limit = 1.25-(Math.hypot(full.dx,full.dz)-.4)*1.55;
    const braced = Math.sign(roll)*clamp(limit,.18,Math.abs(roll));
    bike.position.y+=.08*(Math.cos(roll)-Math.cos(braced));
    bike.rotation.x=roll=braced;
    ({dx,dz}=clearance(c,roll));
  }
  // Fade the correction as the rider lifts the bike back onto its tyres.
  const weight = smooth01(.17,.32,Math.abs(roll))/Math.max(1,Math.hypot(dx,dz)/.9);
  bike.position.x+=dx*weight;
  bike.position.z+=dz*weight;
  // Keep the low mirror just above the asphalt at full lean.
  bike.position.y+=Math.max(0,.44*Math.abs(Math.sin(roll))-1.09*Math.cos(roll)-.08*(1-Math.cos(roll))+.012);
}
