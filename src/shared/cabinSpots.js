// Where the driver's door and seat are, in car space (+x forward, -z the driver's side). Used by both halves.
import { VT } from './vehicles.js';

const made = {};
export const BIKE = { hip: [-.36, .93], grip: [.31, .985, .31], peg: [-.21, .436, .25], eye: [-.23, 1.51], by: [-.3, -.85], gap: [-.3, -.56] }; // the rider's hips, hands, feet and eyes; where they stand before getting on
export function cabinOf(type) { // null for buses and trucks: they have no driver's door that opens; and for motorbikes
  if (type === 'bus' || type === 'truck' || type === 'bike') return null; if (made[type]) return made[type];
  const c = VT[type], top = .24 + c.hb, hw = (c.W - .2) / 2, roof = top + c.ch - .045, xf = c.co + c.cl / 2;
  return made[type] = { type, top, hw, roof, xf, tf: c.tf, ch: c.ch, tw: hw * .86, half: c.W / 2, back: c.co - c.cl / 2, floor: .3,
    ex: xf - c.tf - .36, ey: Math.min(roof - .12, top + .4), ez: -hw * .47, // the driver's eyes
    wheel: { a: xf - c.tf + .11, y: top - .035, r: .182, tilt: -.38 }, // the steering wheel: middle, size, and how far it leans
    front: xf - .24, rear: c.co - (type === 'pickup' ? .25 : .1) + .04, sill: .35 }; // edges of the door; it hinges at the front
}
export const DOOR_ANGLE = 1.15; // radians when car.door is 1
export const toWorld = (c, a, b) => [c.cx + Math.cos(c.h) * a - Math.sin(c.h) * b, c.cz + Math.sin(c.h) * a + Math.cos(c.h) * b];
export const toCar = (c, x, z) => { const dx = x - c.cx, dz = z - c.cz; return [dx * Math.cos(c.h) + dz * Math.sin(c.h), -dx * Math.sin(c.h) + dz * Math.cos(c.h)]; };
