// The body on its springs: dives under braking, squats under power, leans in corners, and rides over kerbs one wheel at a time.
import { ground } from '../../shared/ground.js';
import { PI, clamp } from '../../shared/layout.js';
import { VT } from '../../shared/vehicles.js';

const SOFT = { hatch: 1, sedan: 1, taxi: 1.05, suv: 1.3, pickup: 1.25, van: 1.4 }; // how much it leans, compared with a hatchback
export function bank(c, h0, dt, still = 0) { // a motorbike balances the turn against gravity: it leans in, the faster the further. still: the lean when standing
  const lateral = c.v * Math.atan2(Math.sin(c.h - h0), Math.cos(c.h - h0)) / dt, target = clamp(Math.atan(lateral / 9.81), -.76, .76) + still;
  c.bank = (c.bank || 0) + (target - (c.bank || 0)) * Math.min(1, dt * 7); c.roll = c.bank;
}
export function ride(c, dt) {
  const v = VT[c.type], [f, r] = v.wx, base = f - r, half = c.W / 2 - .12, ch = Math.cos(c.h), sh = Math.sin(c.h), soft = SOFT[c.type] || 1;
  const at = (a, b) => ground(c.cx + ch * a - sh * b, c.cz + sh * a + ch * b), W = c.wheelY || (c.wheelY = new Float32Array(4)), k = Math.min(1, dt * 22);
  const was = (W[0] + W[1] + W[2] + W[3]) / 4; W[0] += (at(f, -half) - W[0]) * k; W[1] += (at(f, half) - W[1]) * k; W[2] += (at(r, -half) - W[2]) * k; W[3] += (at(r, half) - W[3]) * k; // left front, right front, left rear, right rear
  const F = (W[0] + W[1]) / 2, R = (W[2] + W[3]) / 2, mid = (F + R) / 2, slope = (F - R) / base, lean = (W[0] + W[2] - W[1] - W[3]) / (4 * half);
  c.y = mid; c.tilt = slope;
  const ay = c.v * (c.twist || 0), toPitch = slope + clamp((c.ax || 0) * .0075 * soft, -.06, .045), toRoll = lean + clamp(-ay * .0095 * soft, -.11, .11);
  const spring = (pos, vel, to, w, z) => { const a = (to - pos) * w * w - 2 * z * w * vel, nv = vel + a * dt; return [pos + nv * dt, nv]; }, w = 9.2 / Math.sqrt(soft);
  [c.bodyY, c.bodyV] = spring(c.bodyY ?? mid, c.bodyV || 0, mid, w, .34);
  const pitch = c.pitch + (c.slope0 || 0); let p, q; [p, c.pv] = spring(pitch, c.pv, toPitch, w, .36); [q, c.rv] = spring(c.roll, c.rv, toRoll, w * .92, .36);
  c.heave = clamp(c.bodyY - mid, -.09, .09); c.pitch = clamp(p - slope, -.12, .12); c.slope0 = slope; c.roll = clamp(q, -.2, .2);
  c.yaw += ((c.twist || 0) - c.yaw) * Math.min(1, dt * 10); c.spin = (c.spin + c.v * dt / v.R) % (PI * 2); c.steer = c.wheel;
  return Math.abs(mid - was) / dt; // how hard a kerb was taken
}
