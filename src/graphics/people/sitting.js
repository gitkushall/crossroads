// Getting into a car seat, sitting in it, and reaching for the door. Runs after the normal pose and bends it.
// Reads person.seat { car, u: 0 standing beside the car .. 1 seated, reach: 0..1, grab: 'out' | 'in' }.
import * as T from 'three';
import { DOOR_ANGLE, cabinOf, toCar } from '../../shared/cabinSpots.js';
import { state } from '../../shared/state.js';
import { PI, clamp, smooth01 } from '../../shared/layout.js';
import { HAND, poseHand } from './hands.js';

const t = new T.Vector3(), x1 = new T.Vector3(), o1 = new T.Vector3(), n1 = new T.Vector3(), x2 = new T.Vector3(), o2 = new T.Vector3(), n2 = new T.Vector3(), pole = new T.Vector3(), goal = new T.Vector3(), goal2 = new T.Vector3();
const M1 = new T.Matrix4(), M2 = new T.Matrix4(), q = new T.Quaternion(), q2 = new T.Quaternion(), E = new T.Euler(), Z = new T.Vector3(0, 0, 1);
// turn two bones so that the end of the second one lands on a point; bend: +1 elbow, -1 knee
export function limb(upper, lower, L1, L2, to, towards, bend, w) {
  if (w <= 0) return; const par = upper.parent; t.copy(to); par.worldToLocal(t).sub(upper.position);
  const d = clamp(t.length(), Math.abs(L1 - L2) + .03, (L1 + L2) * .995), e = bend * (PI - Math.acos(clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1)));
  x2.copy(t).normalize(); x1.set(L2 * Math.sin(e), -L1 - L2 * Math.cos(e), 0).normalize(); o1.set(0, -L1, 0).addScaledVector(x1, L1 * x1.y).normalize();
  pole.copy(towards).transformDirection(M1.copy(par.matrixWorld).invert()); o2.copy(pole).addScaledVector(x2, -pole.dot(x2)).normalize();
  n1.crossVectors(x1, o1); n2.crossVectors(x2, o2); M1.makeBasis(x1, o1, n1).transpose(); M2.makeBasis(x2, o2, n2).multiply(M1);
  upper.quaternion.slerp(q.setFromRotationMatrix(M2), w); lower.quaternion.slerp(q.setFromAxisAngle(Z, e), w); upper.updateMatrixWorld(true);
}
const keys = (u, list) => { let i = 1; while (i < list.length - 1 && u > list[i][0]) i++; const a = list[i - 1], b = list[i], k = smooth01(a[0], b[0], u); return a.slice(1).map((v, j) => v + (b[j + 1] - v) * k); };
const SIT = .1, HOLD = [2.75, .39], PALM = .075; // how far the body leans back; where the hands are on the rim (left, right; 0 = the right-hand side, up is +); wrist to palm
const dir = new T.Vector3(), spot = new T.Vector3(), LEAN = -1; // LEAN: which way round x tips the body towards the driver's door
export function seatPose(p) {
  const { car, u, reach, grab } = p.seat, I = cabinOf(car.type); if (!I) return; const { grp, B } = p.m, carM = car.m.grp.matrixWorld; car.m.grp.updateMatrixWorld(true);
  const world = (a, y, b, out) => out.set(a, y, b).applyMatrix4(carM), way = (a, y, b) => dir.set(a, y, b).transformDirection(carM);
  const w = smooth01(0, .12, u), hip = I.ey - .7, out = -(I.half + .36);
  if (p.umb && u > 0) p.umb.visible = false; for (const o of B[HAND.R].children) if (!o.isBone) o.visible = u < .1; // a shopping bag goes on the passenger seat
  if (u > 0) {
    const stand = grp.position.y - (car.y || 0) + B[1].position.y * p.size;
    const [a, b, y, yaw, recline, side] = keys(u, [[0, I.ex - .02, out, stand, .35, 0, 0], [.28, I.ex + .02, out + .2, .82, .3, -.45, .14], [.5, I.ex - .04, (out + .2 + I.ez) / 2 - .04, hip + .1, .22, -.72, .42], [.74, I.ex - .14, I.ez - .05, hip + .03, .1, -.2, .12], [1, I.ex - .05, I.ez, hip + .01, 0, SIT, 0]]);
    world(a, 0, b, spot); grp.position.copy(spot); grp.rotation.y = -(car.h + yaw); const lie = w;
    B[1].position.y += (y / p.size - B[1].position.y) * lie; B[1].position.z *= 1 - lie;
    B[1].quaternion.slerp(q.setFromEuler(E.set(side * .6, 0, recline * .7)), lie); B[2].quaternion.slerp(q.setFromEuler(E.set(side * .4, 0, recline * .3)), lie);
    B[3].quaternion.slerp(q.setFromEuler(E.set(-side * .5, -.5 * (1 - u) * u, -recline * .85)), lie); grp.updateMatrixWorld(true);
    const step = (s, u0, u1, a0, b0, a1, b1) => { const k = smooth01(u0, u1, u), lift = Math.sin(PI * k) * .24; world(a0 + (a1 - a0) * k, .085 + (I.floor + .01) * k + lift, b0 + (b1 - b0) * k, goal);
      const th = s ? 7 : 4; limb(B[th], B[th + 1], .42, .42, goal, way(1, 1.2, s ? .15 : -.15), -1, w);
      E.set(0, -(car.h + yaw * (1 - k) + (s ? .1 : -.1)), .3 * k, 'YXZ'); q2.setFromEuler(E); B[th + 1].getWorldQuaternion(q).invert(); B[th + 2].quaternion.slerp(q.multiply(q2), w); E.order = 'XYZ'; };
    step(1, .04, .36, I.ex - .04, out + .09, I.ex + .55, I.ez + .13); step(0, .52, .86, I.ex + .02, out - .09, I.ex + .55, I.ez - .12);
  } else grp.updateMatrixWorld(true);
  const L2 = -B[HAND.L].position.y, hold = smooth01(.78, 1, u);
  if (reach > 0) { // the handle goes round with the door
    const s = -DOOR_ANGLE * (car.door || 0), [a, y, b] = grab === 'out' ? [I.rear + .16, I.top - .12, -(I.half + .07)] : [I.ex + .14, I.top - .02, -(I.hw - .12)], x = a - I.front, z = b + I.half - .03;
    world(I.front + x * Math.cos(s) + z * Math.sin(s), y, -(I.half - .03) - x * Math.sin(s) + z * Math.cos(s), goal);
  }
  const { wheel } = I, turned = .55 * Math.tanh((car.steer || 0) * 4.5 / .55); // the hands go round with the wheel a little, then it slides through them
  const steer = (side, k) => { if (k <= 0) return; const j = side ? 12 : 10, g = HOLD[side] - turned, up = Math.sin(g) * wheel.r;
    world(wheel.a - Math.sin(wheel.tilt) * up, wheel.y + Math.cos(wheel.tilt) * up, I.ez + Math.cos(g) * wheel.r, spot); B[j].getWorldPosition(goal2).sub(spot); spot.addScaledVector(goal2.normalize(), PALM); // the palm on the rim, the wrist just before it
    limb(B[j], B[j + 1], .28, L2, spot, way(-.2, -1, side ? .5 : -.5), 1, k); };
  steer(1, hold); steer(0, hold * (1 - reach)); if (reach > 0) limb(B[10], B[11], .28, L2, goal, way(-.4, -1, -.2), 1, reach);
  poseHand(B, HAND.L, -1, { grip: reach * .6, steer: hold * (1 - reach) }); poseHand(B, HAND.R, 1, { steer: hold });
  if (p.yell) yell(p, I, car, world, way, L2);
}
// A driver leaning out of their window to shout: body towards the door, head out and turned to you, a fist shaking above the roof.
function yell(p, I, car, world, way, L2) {
  const { grp, B } = p.m, y = p.yell, k = smooth01(0, 1, Math.min(y.t / .35, (y.len + .45 - y.t) / .45)), t = y.t; if (k <= 0) return;
  grp.position.addScaledVector(way(.05, .06, -1), .3 * k); grp.updateMatrixWorld(true); // slide over to the door and rise a little
  B[1].quaternion.multiply(q.setFromEuler(E.set(LEAN * .3 * k, 0, -.06 * k))); B[2].quaternion.multiply(q.setFromEuler(E.set(LEAN * .5 * k, 0, .08 * k)));
  const e = state.ears, [a, b] = e ? toCar(car, e.x, e.z) : [1, 0], look = clamp(Math.atan2(-b, a), -.5, 1.7); // turn the head towards whoever is being shouted at
  B[3].quaternion.multiply(q.setFromEuler(E.set(-LEAN * .55 * k, look * k * .8, .1 * k * Math.sin(t * 7)))); B[1].updateMatrixWorld(true); // the head stays nearly level, and bobs with the words; then aim the arm from where the shoulder is now
  const shake = Math.sin(t * 11), up = Math.abs(Math.sin(t * 5.5));
  world(I.ex + .1 + .07 * shake, I.roof + .02 + .12 * up, -(I.half + .42), goal); limb(B[10], B[11], .28, L2, goal, way(-.2, -1, -.5), 1, k);
  poseHand(B, HAND.L, -1, { grip: k, steer: 1 - k });
}
