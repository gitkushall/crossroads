import { rnd } from '../../shared/layout.js';
import { sig, vehSig } from '../../shared/signals.js';

// ---------- signals ----------
export function newGreen(axis) { sig.walk[axis] = rnd(7, 10); sig.green[axis] = sig.walk[axis] + rnd(15, 24); }
newGreen(0); newGreen(1);
const phDur = p => [sig.green[0], sig.Y, sig.AR, sig.green[1], sig.Y, sig.AR][p];
export function stepSignal(dt) {
  if (sig.hold) return; // an ambulance is coming through: all red
  sig.t += dt;
  while (sig.t >= phDur(sig.ph)) { sig.t -= phDur(sig.ph); sig.ph = (sig.ph + 1) % 6; if (sig.ph === 0) newGreen(0); if (sig.ph === 3) newGreen(1); }
}
export function untilChange(axis) {
  const s = vehSig(axis);
  if (s !== 'R') return phDur(sig.ph) - sig.t;
  let t = phDur(sig.ph) - sig.t, p = (sig.ph + 1) % 6;
  while (p !== axis * 3) { t += phDur(p); p = (p + 1) % 6; }
  return t;
}
