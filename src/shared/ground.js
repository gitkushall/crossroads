import { streetHeight, streetDistance, junctionDistance } from './island.js';
// Height of the ground. The drawn pavements must match these numbers.
// Same piecewise planes as the curb cuts, in world metres, independent of body size.
import { HALF, CW_IN, CW_OUT, PAINT_HEIGHT, SIDE, RAMP, FLARE, CURB_HEIGHT, SHOP_FLOOR, PLAZA } from './layout.js';
export function walkingSurface(p, forward = 0, lateral = 0) {
  const c = Math.cos(p.h), s = Math.sin(p.h);
  const x = p.x + p.size*(c*forward - s*lateral);
  const z = p.z + p.size*(s*forward + c*lateral);
  const d = streetDistance(x,z);
  const along = junctionDistance(Math.abs(x),Math.abs(z));
  if (d < HALF) return along >= CW_IN && along <= CW_OUT ? PAINT_HEIGHT : streetHeight(x,z);
  if (d <= SIDE) {
    const grade = Math.max((d-HALF)/RAMP, (CW_IN-along)/FLARE, (along-CW_OUT)/FLARE);
    return PAINT_HEIGHT + (CURB_HEIGHT-PAINT_HEIGHT)*Math.min(1,grade);
  }
  if (p.doorDistance && p.wp[p.i].visit && d >= p.doorDistance) return SHOP_FLOOR;
  return PLAZA;
}
export const ground = (x, z) => { // height of the street under a wheel
  const d = streetDistance(x,z); return d < HALF ? streetHeight(x,z) : d <= SIDE ? .15 * Math.min(1, (d - HALF) / .25) : .03;
};
