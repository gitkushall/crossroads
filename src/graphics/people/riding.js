// Getting on a motorbike, riding it, and putting a foot down at a stop. Runs after the normal pose and bends it.
// Reads person.seat { car, u: 0 standing beside the bike .. 1 riding } and car.foot (1 = the left foot is on the ground).
import * as T from 'three';
import { BIKE } from '../../shared/cabinSpots.js';
import { PI, smooth01 } from '../../shared/layout.js';
import { helmet } from '../cars/motorbike.js';
import { HAND, poseHand } from './hands.js';
import { limb } from './sitting.js';

const LEAN = .62, ANKLE = .085; // how far the back leans forward; ankle above the sole
const goal = new T.Vector3(), dir = new T.Vector3(), spot = new T.Vector3(), q = new T.Quaternion(), q2 = new T.Quaternion(), upright = new T.Quaternion(), E = new T.Euler();
const mix = (a, b, k) => a + (b - a) * k, path = (k, points) => { const n = points.length - 1, i = Math.min(n - 1, Math.floor(k * n)), f = smooth01(0, 1, k * n - i); return points[i].map((v, j) => mix(v, points[i + 1][j], f)); };
export function takeOffHelmet(p) { if (p.helmet) { p.helmet.removeFromParent(); p.helmet = null; } }
export function ridePose(p) {
  const { car, u } = p.seat, { grp, B } = p.m, bike = car.m.grp; bike.updateMatrixWorld(true);
  const world = (a, y, b) => goal.set(a, y, b).applyMatrix4(bike.matrixWorld), way = (a, y, b) => dir.set(a, y, b).transformDirection(bike.matrixWorld);
  if (p.umb) p.umb.visible = false; for (const o of B[HAND.R].children) if (!o.isBone) o.visible = u < .05; // the shopping goes under the seat
  if (u < .05) takeOffHelmet(p); else if (!p.helmet) { p.helmet = helmet(); p.helmet.scale.setScalar(.97); p.helmet.position.set(.015, .145, 0); B[3].add(p.helmet); }
  // the hips: beside the bike, up and over, down on the seat
  const on = smooth01(.3, .8, u), sit = smooth01(.45, 1, u), stand = B[1].position.y * p.size, held = smooth01(0, .2, u), foot = car.foot ?? 0, steer = car.steer || 0;
  const [a, b] = [mix(BIKE.gap[0], BIKE.hip[0], on), mix(BIKE.gap[1], 0, on)], y = mix(stand, BIKE.hip[1], sit) + .07 * Math.sin(PI * on);
  upright.copy(grp.quaternion); world(a, 0, b); spot.copy(goal); grp.position.copy(spot); grp.quaternion.copy(upright).slerp(bike.quaternion, on);
  B[1].position.set(0, y / p.size, 0); const bent = .35 * held * (1 - sit) + LEAN * sit;
  B[1].quaternion.slerp(q.setFromEuler(E.set(0, 0, -bent * .62)), held); B[2].quaternion.slerp(q.setFromEuler(E.set(0, 0, -bent * .38)), held);
  B[3].quaternion.slerp(q.setFromEuler(E.set(-.5 * (car.roll || 0) * sit, 0, bent * .85)), held); grp.updateMatrixWorld(true); // eyes on the road, level in a bend
  const leg = (s, [x, h, z], pitch, w) => { const th = s ? 7 : 4; world(x, h, z); limb(B[th], B[th + 1], .42, .42, goal, way(1, .35, s ? .38 : -.38), -1, w);
    q2.copy(bike.quaternion).multiply(q.setFromEuler(E.set(0, s ? -.08 : .08, pitch))); B[th + 1].getWorldQuaternion(q).invert(); B[th + 2].quaternion.slerp(q.multiply(q2), w); };
  const [px, py, pz] = BIKE.peg, rest = [px - .07, py + ANKLE, pz];
  leg(1, path(smooth01(.12, .85, u), [[a, ANKLE, BIKE.gap[1] + .1], [-.95, .75, -.45], [-.98, 1.13, 0], [-.75, .85, .42], rest]), -.05, held); // the right leg swings over the back
  const down = u < 1 ? 1 - smooth01(.86, 1, u) * (1 - foot) : foot, lift = .1 * Math.sin(PI * down); // the left one carries you until you roll
  leg(0, [mix(rest[0], -.2, down), mix(rest[1], ANKLE + .06, down), mix(-rest[2], mix(-.42, BIKE.gap[1] - .1, 1 - on), down) - lift], mix(-.05, -.35 * on, down), held);
  const L2 = -B[HAND.L].position.y;
  for (const s of [0, 1]) { const j = s ? 12 : 10, z = s ? BIKE.grip[2] : -BIKE.grip[2], turn = steer * .5; // the bars turn about the steering head
    world(BIKE.grip[0] - .07 - z * turn, BIKE.grip[1] + .045, z); limb(B[j], B[j + 1], .28, L2, goal, way(-.25, -.5, s ? .9 : -.9), 1, held); }
  poseHand(B, HAND.L, -1, { grip: held }); poseHand(B, HAND.R, 1, { grip: held });
}
