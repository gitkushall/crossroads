import { rnd } from '../core/layout.js';

// ---------- signals ----------
export const sig = { ph: 0, t: 0, green: [0, 0], walk: [0, 0], Y: 3.8, AR: 2.4 };
export function newGreen(axis) { sig.walk[axis] = rnd(7, 10); sig.green[axis] = sig.walk[axis] + rnd(15, 24); }
newGreen(0); newGreen(1);
const phDur = p => [sig.green[0], sig.Y, sig.AR, sig.green[1], sig.Y, sig.AR][p];
export function stepSignal(dt) {
  if (sig.hold) return; // an ambulance is coming through: all red
  sig.t += dt;
  while (sig.t >= phDur(sig.ph)) { sig.t -= phDur(sig.ph); sig.ph = (sig.ph + 1) % 6; if (sig.ph === 0) newGreen(0); if (sig.ph === 3) newGreen(1); }
}
export const vehSig = axis => { if (sig.hold) return 'R'; const b = axis * 3; return sig.ph === b ? 'G' : sig.ph === b + 1 ? 'Y' : 'R'; };
export const walkOf = arm => { if (sig.hold) return 'dont'; const ax = (arm + 1) % 2; return sig.ph === ax * 3 ? (sig.t < sig.walk[ax] ? 'walk' : 'flash') : 'dont'; };
export function untilChange(axis) {
  const s = vehSig(axis);
  if (s !== 'R') return phDur(sig.ph) - sig.t;
  let t = phDur(sig.ph) - sig.t, p = (sig.ph + 1) % 6;
  while (p !== axis * 3) { t += phDur(p); p = (p + 1) % 6; }
  return t;
}
