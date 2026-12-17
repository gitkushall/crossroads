// Running: both feet leave the ground, knees drive forward, heels kick up, elbows stay bent.
// One full cycle is two steps. Times are parts of a cycle, starting when the foot lands.
import { PI } from '../../shared/layout.js';
const STANCE = .31; // part of the cycle a foot is on the ground
//            time   ahead   height  foot angle
const KEYS = [[0,    .31,   .086,   .13], [.08,  0,    .078,  -.02], [.2,   0,    .096,  -.26], [STANCE, -.5, .185,  -.86],
  [.42,  -.57,  .37,   -1.25], [.55,  -.35,  .49,   -1.28], [.68,  .05,   .45,   -.82], [.80,  .37,   .31,   -.2], [.91,  .45,   .165,  .12], [1, .31, .086, .13]];
function curve(t, c) { // smooth line through the keys, looping
  let i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++;
  const n = KEYS.length - 1, k = j => { const q = (j % n + n) % n; return [KEYS[q][0] + (j < 0 ? -1 : j >= n ? 1 : 0), KEYS[q][c]]; };
  const [a0, a] = k(i - 1), [b0, b] = k(i), [c0, d] = k(i + 1), [d0, e] = k(i + 2), h = c0 - b0, u = (t - b0) / h, m1 = (d - a) / (c0 - a0) * h, m2 = (e - b) / (d0 - b0) * h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * b + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * d + (u3 - u2) * m2;
}
export function runLeg(phase, step, out) { // step: metres per step, for a 1.75 m person
  const long = 2 * step * STANCE, size = long / .81, lift = Math.min(1.1, .45 + .42 * step);
  if (phase < STANCE) out.x = .31 * size - 2 * step * phase; else out.x = curve(phase, 1) * size; // planted feet do not slide
  out.y = .08 + (curve(phase, 2) - .08) * (phase < STANCE ? 1 : lift); out.pitch = curve(phase, 3); return out;
}
export const runHeight = phase => .888 + .032 * Math.cos(4 * PI * (phase - (STANCE + .5) / 2)); // lowest with a foot down, highest in the air
export const runArm = phase => { const s = Math.cos(2 * PI * (phase - .86)); return { swing: -.16 - .66 * s, elbow: 1.62 - .24 * s }; };
