// Sizes of every vehicle, in metres. L, W, R (wheel radius) and wx (axle positions) drive the physics;
// the rest only shapes the model. w = how common it is in traffic.
export const VT = { // hf = nose height, R = wheel radius
  sedan: { L: 4.65, W: 1.82, hb: .68, cl: 2.75, co: -.3, ch: .5, tf: .85, tr: .62, w: 30, hf: .72, R: .34 },
  // Collector cars only spawn through the garage. Zero traffic weight.
  kestrel: { L: 4.76, W: 1.92, hb: .63, cl: 2.75, co: -.3, ch: .48, tf: .85, tr: .62, w: 0, hf: .71, R: .35, lh:.51, lt:.69 },
  vortex: { L: 4.6, W: 1.99, hb: .6, cl: 2.75, co: -.3, ch: .47, tf: .85, tr: .62, w: 0, hf: .68, R: .35, lh:.48, lt:.67 },
  hatch: { L: 4.05, W: 1.76, hb: .7, cl: 2.7, co: -.6, ch: .55, tf: .8, tr: .35, w: 18, hf: .76, R: .33 },
  suv: { L: 4.85, W: 1.95, hb: .83, cl: 3.2, co: -.75, ch: .62, tf: .7, tr: .3, w: 22, hf: .92, R: .39 },
  pickup: { L: 5.45, W: 2.0, hb: .85, cl: 2.15, co: .45, ch: .66, tf: .66, tr: .12, w: 6, hf: .98, R: .4 },
  van: { L: 5.25, W: 2.0, hb: .93, cl: 3.95, co: -.58, ch: 1.0, tf: .7, tr: .08, w: 7, hf: 1.0, R: .36 },
  taxi: { L: 4.65, W: 1.82, hb: .68, cl: 2.75, co: -.3, ch: .5, tf: .85, tr: .62, w: 6, hf: .72, R: .34 },
  bus: { L: 12, W: 2.55, hb: 2.9, w: 4, R: .48 },
  truck: { L: 8.3, W: 2.45, hb: 1.0, w: 7, R: .48 },
};
for (const t in VT) { const c = VT[t], L = c.L; c.wx = t === 'bus' ? [L / 2 - 2.6, -L / 2 + 3] : t === 'truck' ? [L / 2 - 1.2, -L / 2 + 1.6, -L / 2 + 2.9] : [L / 2 - .9, -L / 2 + .92]; }

// Race-only sport motorbike. The axles sit on the centreline.
VT.bike = { L: 2.08, W: .84, hb: .88, ch: .28, w: 0, R: .315,
  wx: [.725,-.725], lh: .872, lt: .902 };
