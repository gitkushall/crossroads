// The outside view is never inside, or hidden behind, a vehicle that stands behind you: node tests/camera.mjs
import { state, cars, start, game, check, done } from './headless.mjs';
const { rideView } = await import('../src/gameplay/camera/ride.js'), { VT } = await import('../src/shared/vehicles.js');
const tall = t => t === 'bus' || t === 'truck' ? 3.4 : .22 + VT[t].hb + VT[t].ch;
start(); const P = game.play('hatch', 1, 'street'), me = P.car, R = state.ride; R.inside = false; cars.splice(0, cars.length, me);
const inside = (c, p) => { const dx = p[0] - c.cx, dz = p[2] - c.cz; return Math.abs(dx * Math.cos(c.h) + dz * Math.sin(c.h)) < c.L / 2 && Math.abs(dz * Math.cos(c.h) - dx * Math.sin(c.h)) < c.W / 2 && p[1] < tall(c.type); };
const hidden = c => { const { eye, at } = state.view; let n = 0; for (let i = 0; i <= 60; i++) if (inside(c, eye.map((v, k) => v + (at[k] - v) * i / 60))) n++; return n; };
const settle = (s = 3) => { for (let i = 0; i < s * 60; i++) rideView(1 / 60); };
settle(); const plain = state.view.eye.slice(); const level = state.view.eye[1];
for (const type of ['bus', 'truck', 'van', 'suv', 'sedan']) {
  const { L, W } = VT[type]; let bad = [], high = 0;
  for (const gap of [.4, .8, 1.5, 3, 5, 9]) for (const off of [0, .6]) for (const turn of [0, .15]) {
    const d = me.L / 2 + gap + L / 2, c = { type, L, W, h: me.h + turn, cx: me.cx - Math.cos(me.h) * d - Math.sin(me.h) * off, cz: me.cz - Math.sin(me.h) * d + Math.cos(me.h) * off }; cars.push(c); settle(); high = Math.max(high, state.view.eye[1]);
    if (hidden(c)) bad.push(gap + ' m'); cars.pop(); settle(5);
  }
  check(`${type} behind you: the car stays in sight`, !bad.length, bad.join(', ') || 'camera up to ' + high.toFixed(1) + ' m');
}
check('and comes back down afterwards', Math.abs(state.view.eye[1] - level) < .05 && Math.hypot(state.view.eye[0] - plain[0], state.view.eye[2] - plain[2]) < .1, state.view.eye[1].toFixed(2) + ' m');
{ // a bus rolls up from behind: the picture must not jump
  const { L, W } = VT.bus, c = { type: 'bus', L, W, h: me.h }; cars.push(c); let last = null, jump = 0; for (let g = 14; g > .8; g -= 6 / 60) { const d = me.L / 2 + g + L / 2; c.cx = me.cx - Math.cos(me.h) * d; c.cz = me.cz - Math.sin(me.h) * d; rideView(1 / 60); const e = state.view.eye; if (last) jump = Math.max(jump, Math.hypot(...e.map((v, i) => v - last[i]))); last = e; } check('a bus rolling up behind moves the view smoothly', jump < .25, jump.toFixed(3) + ' m in one picture'); cars.pop(); }
done();
