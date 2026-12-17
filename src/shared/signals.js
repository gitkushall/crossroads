// What the traffic lights are showing right now.
export const sig = { ph: 0, t: 0, green: [0, 0], walk: [0, 0], Y: 3.8, AR: 2.4 };
export const vehSig = axis => { if (sig.hold) return 'R'; const b = axis * 3; return sig.ph === b ? 'G' : sig.ph === b + 1 ? 'Y' : 'R'; };
export const walkOf = arm => { if (sig.hold) return 'dont'; const ax = (arm + 1) % 2; return sig.ph === ax * 3 ? (sig.t < sig.walk[ax] ? 'walk' : 'flash') : 'dont'; };
