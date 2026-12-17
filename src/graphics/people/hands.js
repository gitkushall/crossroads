// Hands: a palm, four jointed fingers and a thumb, with a few poses to blend between.
// Bind pose: arms hang down, palms face the thighs, thumbs point forward (+x). sg = -1 left, 1 right.
import * as T from 'three';
import { clamp } from '../../shared/layout.js';

export const WRIST = .9;                     // height of the wrist in the bind pose
const KNUCKLE = .812, THUMB = [.026, .874];  // where fingers and thumb start
export const HAND_BONES = ['L', 'R'].flatMap((s, i) => [
  ['hand' + s, i ? 13 : 11, [0, WRIST - 1.18, 0]], ['fingers' + s, 'hand' + s, [0, KNUCKLE - WRIST, 0]],
  ['tips' + s, 'fingers' + s, [0, -.037, 0]], ['thumb' + s, 'hand' + s, [THUMB[0], THUMB[1] - WRIST, 0]]]);

function tube(b, bone, path, colour, segments, squash = 1) { // rings along a bent line: x, y, z, radius, tone
  const pos = [], cols = [], index = [], at = path.map(p => new T.Vector3(p[0], p[1], p[2])), dir = new T.Vector3(), u = new T.Vector3(), w = new T.Vector3();
  path.forEach(([x, y, z, r, tone = 1], j) => {
    dir.copy(at[Math.min(j + 1, at.length - 1)]).sub(at[Math.max(j - 1, 0)]).normalize(); u.set(1, 0, 0).addScaledVector(dir, -dir.x).normalize(); w.crossVectors(dir, u);
    for (let k = 0; k < segments; k++) {
      const a = k * 2 * Math.PI / segments, c = Math.cos(a) * r, s = Math.sin(a) * r * squash; pos.push(x + u.x * c + w.x * s, y + u.y * c + w.y * s, z + u.z * c + w.z * s); cols.push(colour.r * tone, colour.g * tone, colour.b * tone);
      if (j) { const l = (j - 1) * segments + k, n = (j - 1) * segments + (k + 1) % segments; index.push(l, n, l + segments, n, n + segments, l + segments); }
    }
  });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cols, 3)); g.setIndex(index); g.computeVertexNormals();
  const first = b.si.length; b.bone = bone; b.add(g, new T.Matrix4(), null); return first;
}
const FINGERS = [ // x across the palm, length, thickness, how curled it rests
  [.0285, .071, .0086, .5], [.0098, .079, .0089, .62], [-.0092, .074, .0084, .78], [-.0268, .058, .0074, .95]];
// soft collects [first, last, other bone, height, spread, bone] so joints bend smoothly
export function buildHand(b, P, soft, shell, sg, z, skin, fem, bone, PS, PS_LO) {
  const { fore, hand, fingers, tips, thumb } = bone, slim = fem ? .9 : 1, palm = -sg; // the palm faces inwards
  shell(hand, z, [[.804, .030, .0075], [.809, .038 * slim, .0105], [.822, .0415 * slim, .0128, .001], [.842, .0415 * slim, .0142, .002], [.862, .039 * slim, .0155, .003], [.882, .031 * slim, .0168, .002], [.9, .0245 * slim, .0178], [.922, .0245 * slim, .0192]], skin, [hand, .9, .04, fore], 12);
  P(hand, PS, .020, .862, z + palm * .0075, .0165, .030, .0095, skin, 0, 0, -.42);  // ball of the thumb
  P(hand, PS_LO, -.02, .86, z + palm * .0055, .014, .027, .0085, skin);
  FINGERS.forEach(([x, length, r, curl], i) => {
    const R = r * slim, path = [], n = 11; let y = .818 - (i === 3 ? -.006 : 0), zz = z, a = 0;
    for (let j = 0; j <= n; j++) { // bends a little more towards the tip
      const t = j / n, knuckle = Math.exp(-((t - .47) ** 2) / .004) * .07 + Math.exp(-((t - .76) ** 2) / .003) * .05;
      path.push([x * (1 - .07 * t), y, zz, t > .97 ? R * .3 : R * (1.04 - .24 * t + knuckle) * (t > .9 ? .78 : 1), 1 - knuckle * 1.5]);
      a = curl * t * .62; y -= Math.cos(a) * (length + .008) / n; zz += palm * Math.sin(a) * (length + .008) / n;
    }
    const first = tube(b, fingers, path, skin, 7); soft.push([first, b.si.length, tips, KNUCKLE - .037, .009, fingers]);
    const [nx, ny, nz] = path[n - 1], nail = skin.clone().lerp(new T.Color(1, .82, .76), .45); // finger nail on the back
    P(tips, PS_LO, nx, ny + .003, nz - palm * R * .62, R * .62, .0062, R * .3, nail, -palm * a);
  });
  const R = .0106 * slim, path = []; let x = THUMB[0] - .008, y = THUMB[1] + .008, zz = z + palm * .004;
  for (let j = 0; j <= 9; j++) { const t = j / 9; path.push([x, y, zz, t > .95 ? R * .3 : R * (1.12 - .26 * t + .1 * Math.exp(-((t - .55) ** 2) / .006)) * (t > .85 ? .84 : 1)]); const a = .62 - .42 * t; x += Math.sin(a) * .0072; y -= Math.cos(a) * .0072; zz += palm * .0011; }
  tube(b, thumb, path, skin, 7, .9); P(thumb, PS_LO, path[8][0] + .006 * slim, path[8][1] + .002, path[8][2], .0032, .0068, .006 * slim, skin.clone().lerp(new T.Color(1, .82, .76), .45), 0, 0, .25);
}
// finger bend at the knuckle and the middle joint, thumb: across the palm, down; wrist: twist (palm up), bend, tilt
const POSE = {
  relaxed: [.16, .24, .1, 0, .1, 0, 0],
  run: [.95, 1.25, .75, .15, .12, 0, 0],
  grip: [1.25, 1.45, .8, .1, .05, 0, 0],
  phone: [.3, .62, .75, -.5, 1.42, .12, .1],
  steer: [1.1, 1.2, .6, 0, 0, 0, 0],
  shaft: [1.15, 1.4, .9, .1, .1, 0, 0],
};
const now = new Float64Array(7);
export function poseHand(B, first, sg, mix) { // mix: { poseName: weight }; what is left over stays relaxed
  let rest = 1; now.fill(0); for (const k in mix) { const w = clamp(mix[k], 0, rest); rest -= w; for (let i = 0; i < 7; i++) now[i] += POSE[k][i] * w; } for (let i = 0; i < 7; i++) now[i] += POSE.relaxed[i] * rest;
  B[first].rotation.set(sg * now[5], -sg * now[4], now[6], 'YXZ'); B[first + 1].rotation.x = sg * now[0]; B[first + 2].rotation.x = sg * now[1]; B[first + 3].rotation.set(0, sg * now[2], now[3], 'YXZ');
}
export const HAND = { L: 15, R: 19 }; // first hand bone on each side, after the 14 body bones and the eyelids
