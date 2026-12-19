// Recorded voices, heard from where the speaker is: ahead or behind, left or right, near or far,
// muffled inside a car and clear once they lean out of the window. Recordings live in public/voices (tools/voices.mjs).
import { cabinOf, toWorld } from '../../shared/cabinSpots.js';
import { state } from '../../shared/state.js';
import { driverOf, leanOf } from '../people/shouters.js';
import { VOICES, moodOf, slug } from './lines.js';
import { mixer } from './effects.js';

let have = null, asked = false; const buffers = new Map(), live = [];
function index() { // which recordings exist; asked for once, when sound first plays
  if (asked) return; asked = true;
  try { fetch('voices/index.json').then(r => r.ok ? r.json() : null).then(j => { if (j && Array.isArray(j.clips)) have = new Set(j.clips); }).catch(() => {}); } catch { /* no fetch: no recordings */ }
}
const hash = s => { let h = 0; for (const ch of String(s)) h = h * 31 + ch.charCodeAt(0) | 0; return Math.abs(h); };
export function voiceOf(who) { // the same speaker always has the same voice
  if (who.voice) return who.voice;
  const car = who.cx != null, d = car ? driverOf(who) : who, kid = d.age === 'kid', age = d.age === 'old' ? 'old' : 'adult';
  const fits = VOICES.filter(v => v.fem === (kid || !!d.fem) && v.age === age), seed = hash(car ? who.id : (who.seed || 0) * 1000);
  const v = fits[seed % fits.length] || VOICES[0];
  return who.voice = { id: v.id, rate: (kid ? 1.17 : 1) * (.96 + (seed % 9) * .01) }; // a touch higher or lower for each person
}
export const hasClip = (who, text) => !!have && have.has(voiceOf(who).id + '/' + slug(text));
function load(key) {
  if (!buffers.has(key)) buffers.set(key, fetch(`voices/${key}.mp3`).then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => { const m = mixer(); if (m) m.ac.decodeAudioData(b, ok, no); else no(); })).catch(() => null));
  return buffers.get(key);
}
function where(who) { // the speaker's mouth; for a driver, at the window they lean out of
  if (who.cx == null) return [who.x, (who.down ? .4 : 1.55 * (who.size || 1)), who.z];
  const I = cabinOf(who.type), k = leanOf(who); if (!I) return [who.cx, 1.6, who.cz];
  const [x, z] = toWorld(who, I.ex, I.ez + (-(I.half + .25) - I.ez) * k); return [x, I.ey + .05 - .15 * k, z];
}
const put = (n, x, y, z) => { if (n.positionX) { n.positionX.value = x; n.positionY.value = y; n.positionZ.value = z; } else n.setPosition(x, y, z); }; // older Safari has only setPosition
export function speak(who, text, delay = 0) { // true when a recording will play; otherwise the caller may use the browser's voice
  const m = mixer(); index(); if (!m || !hasClip(who, text) || live.length > 3) return false;
  const v = voiceOf(who), mood = moodOf(text), key = v.id + '/' + slug(text), at = m.ac.currentTime + delay;
  for (const l of live) if (l.who === who) try { l.src.stop(); } catch { /* already done */ } // one sentence at a time
  load(key).then(buf => {
    const n = mixer(); if (!buf || !n) return; const { ac, out } = n;
    const src = ac.createBufferSource(), muffle = ac.createBiquadFilter(), pan = ac.createPanner(), g = ac.createGain();
    src.buffer = buf; src.playbackRate.value = v.rate; muffle.type = 'lowpass'; muffle.frequency.value = 16000;
    Object.assign(pan, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 2.2, rolloffFactor: 1.2, maxDistance: 160 });
    g.gain.value = n.vol * mood.loud * 2.2; src.connect(muffle); muffle.connect(pan); pan.connect(g); g.connect(out);
    const l = { src, muffle, pan, who }; live.push(l); place(l, ac); src.onended = () => { const i = live.indexOf(l); if (i >= 0) live.splice(i, 1); g.disconnect(); };
    src.start(Math.max(ac.currentTime, at));
  });
  return true;
}
function place(l, ac) {
  const t = ac.currentTime; put(l.pan, ...where(l.who));
  const car = l.who.cx != null, shut = car ? 1 - leanOf(l.who) : 0, inMine = state.ride && state.ride.role === 'car' && state.ride.inside; // through a car's glass, theirs or ours
  l.muffle.frequency.setTargetAtTime(Math.min(16000, 16000 * (1 - .82 * shut)) * (inMine ? .3 : 1), t, .05);
}
export function stepVoices() { // every picture: the listener moves with the camera, speakers move with their car
  const m = mixer(); if (!m || !live.length || !state.ears) return; const { ac } = m, L = ac.listener, e = state.ears;
  put(L, e.x, 1.7, e.z);
  const fx = e.rz, fz = -e.rx; // forward, from the camera's right
  if (L.forwardX) { L.forwardX.value = fx; L.forwardY.value = 0; L.forwardZ.value = fz; L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0; } else if (L.setOrientation) L.setOrientation(fx, 0, fz, 0, 1, 0);
  for (const l of live) place(l, ac);
}
export function hushVoices() { for (const l of live.splice(0)) try { l.src.stop(); } catch { /* already done */ } }
