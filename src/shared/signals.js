import { state } from './state.js';
// What the traffic lights are showing right now.
export const sig = { ph: 0, t: 0, green: [0, 0], walk: [0, 0], Y: 3.8, AR: 2.4 };
export const vehSig = axis => { if (sig.hold) return 'R'; const b = axis * 3; return sig.ph === b ? 'G' : sig.ph === b + 1 ? 'Y' : 'R'; };
// Stagger the outlying intersections. Each direction gets green, amber,
// then a clearance interval before conflicting traffic is released.
function phase(j,axis) {
  return (state.blinkT + 11*j + 26*axis)%52;
}
export function signalAt(j,axis) {
  if(!j) return vehSig(axis);
  if(sig.hold) return 'R';
  const t=phase(j,axis);
  return t<20 ? 'G' : t<23.5 ? 'Y' : 'R';
}
export function walkOf(arm) {
  if(sig.hold) return 'dont';
  const axis=(arm+1)%2, j=Math.floor(arm/4);
  if(j) {
    const t=phase(j,axis);
    return t<8?'walk':t<20?'flash':'dont';
  }
  return sig.ph===axis*3 ? (sig.t<sig.walk[axis]?'walk':'flash') : 'dont';
}
