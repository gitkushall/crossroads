// Horns, sirens, bumps and doors, made from scratch. Follows the sound button.
import { state } from '../../shared/state.js';

let ac, out, hiss;
const audible = () => ac && document.getElementById('sound').getAttribute('aria-pressed') === 'true';
const volume = () => Math.pow(document.getElementById('volume').valueAsNumber / 100, 1.45);
export function wake() {
  if (ac) return; const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  ac = new A(); out = ac.createDynamicsCompressor(); out.connect(ac.destination);
  hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
export const soundOn = audible;
export const mixer = () => audible() ? { ac, out, vol: volume() } : null; // for the recorded voices
function at(x, z) { // louder when near, panned to the side it comes from
  const e = state.ears, dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz);
  return { gain: volume() / (1 + d * d / 160), pan: d < 1 ? 0 : Math.max(-.9, Math.min(.9, (dx * e.rx + dz * e.rz) / d)) };
}
function voice(x, z, level) { const p = at(x, z), g = ac.createGain(), s = ac.createStereoPanner(); s.pan.value = p.pan; g.gain.value = 0; g.connect(s); s.connect(out); return [g, level * p.gain]; }
function envelope(g, level, t, len, rise = .012) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + rise); g.gain.setValueAtTime(level, t + len); g.gain.linearRampToValueAtTime(0, t + len + .06); }
export function horn(x, z, len = .45, low = false) {
  if (!audible()) return; const [g, l] = voice(x, z, .16), t = ac.currentTime; envelope(g, l, t, len);
  for (const f of low ? [185, 233] : [392, 494]) { const o = ac.createOscillator(), q = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = f; q.type = 'lowpass'; q.frequency.value = 2100; o.connect(q); q.connect(g); o.start(t); o.stop(t + len + .1); }
}
function knock(x, z, f, level, len) {
  if (!audible()) return; const [g, l] = voice(x, z, level), t = ac.currentTime, n = ac.createBufferSource(), q = ac.createBiquadFilter(); n.buffer = hiss; q.type = 'lowpass'; q.frequency.value = f;
  g.gain.setValueAtTime(l, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); n.connect(q); q.connect(g); n.start(t, Math.random() * .4, len);
}
export const thud = (k, x, z) => knock(x, z, 260 + 500 * k, .5 + .9 * k, .16 + .2 * k);
export const latch = (x, z) => { knock(x, z, 1500, .3, .05); };
export const door = (x, z) => { knock(x, z, 420, .6, .12); };
export function till() { if (!audible()) return; const t = ac.currentTime; [988, 1319].forEach((f, i) => { const g = ac.createGain(), o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = f; g.connect(out); o.connect(g); envelope(g, .1 * volume(), t + i * .09, .06); o.start(t + i * .09); o.stop(t + .4); }); }
const sirens = new Map();
export function siren(c, live) { // two-tone, moving with the vehicle
  let s = sirens.get(c); if (!live || !audible()) { if (s) { s.o.stop(); sirens.delete(c); } return; }
  if (!s) { const o = ac.createOscillator(), q = ac.createBiquadFilter(), g = ac.createGain(), p = ac.createStereoPanner(); o.type = 'square'; q.type = 'lowpass'; q.frequency.value = 1500; g.gain.value = 0; o.connect(q); q.connect(g); g.connect(p); p.connect(out); o.start(); s = { o, g, p }; sirens.set(c, s); }
  const a = at(c.cx, c.cz), t = ac.currentTime, hi = t % 1.1 < .55; s.o.frequency.setTargetAtTime((hi ? 660 : 495) * (c.type === 'van' ? .9 : 1), t, .01); s.g.gain.setTargetAtTime(.09 * a.gain * 1.6, t, .08); s.p.pan.setTargetAtTime(a.pan, t, .05);
}
let squeal = null;
export function skid(c, level) { // tyres sliding: quiet at first, louder the more they slide
  const loud = level > .12 && audible() ? Math.min(1, (level - .12) * 1.3) * Math.min(1, Math.hypot(c.vx, c.vz) / 9) : 0;
  if (!squeal) { if (!loud) return; const n = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(), p = ac.createStereoPanner(); n.buffer = hiss; n.loop = true; q.type = 'bandpass'; q.Q.value = 5; g.gain.value = 0; n.connect(q); q.connect(g); g.connect(p); p.connect(out); n.start(); squeal = { n, q, g, p }; }
  const a = at(c.cx, c.cz), t = ac.currentTime; squeal.q.frequency.setTargetAtTime(state.grip < 1 ? 480 : 820 + 260 * level, t, .05); squeal.g.gain.setTargetAtTime((state.grip < 1 ? .35 : .6) * loud * a.gain, t, .04); squeal.p.pan.setTargetAtTime(a.pan, t, .05);
}
export function hush() { if (squeal) { squeal.n.stop(); squeal = null; } for (const [, s] of sirens) s.o.stop(); sirens.clear(); }
