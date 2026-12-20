// Speech bubbles over people and cars, with a voice from where they are when the sound is on.
import { $, pick } from '../../shared/layout.js';
import { state } from '../../shared/state.js';
import { visuals } from '../../shared/visuals.js';
import { horn, soundOn } from '../sound/effects.js';
import { hushVoices, speak, stepVoices } from '../sound/voices.js';
import { clearShouters, leanOut, stepShouters } from '../people/shouters.js';

export const SHOUTS = {
  walk: ['Hey! Watch the road!', 'Are you crazy?!', 'Use the crossing!', 'Get out of the road!', 'I nearly hit you!', 'Look where you\'re going!'],
  close: ['Whoa! Careful!', 'Mind out!', 'Watch it!'],
  bump: ['My car!', 'Seriously?!', 'Look what you did!', 'Learn to drive!'],
  block: ['Come on, move!', 'You can\'t stop there!', 'Some of us have places to be!'],
};
const live = [];
export function say(who, text, secs = 3, spoken = text, delay = 0) { // who: anyone with x/z or cx/cz; spoken: what the recording says, when the bubble has more
  for (const b of live) if (b.who === who) b.t = 0;
  const el = document.createElement('div'); el.className = 'say'; el.textContent = text; $('#bubbles').append(el); live.push({ who, el, t: secs });
  if (speak(who, spoken, delay)) return;
  if (soundOn() && window.speechSynthesis && speechSynthesis.speaking === false) { // no recording yet: the browser's own voice
    const u = new SpeechSynthesisUtterance(text), v = speechSynthesis.getVoices().filter(v => v.localService && v.lang.startsWith('en')); // local voices only: nothing is sent anywhere
    if (v.length) { u.voice = v[Math.abs(Math.round((who.seed || who.cx || 0) * 7)) % Math.min(6, v.length)]; u.rate = 1.15; u.volume = .8; speechSynthesis.speak(u); }
  }
}
export function shout(c, why) { // an annoyed driver, not more than once every few seconds
  const now = performance.now(); if (now < (c.calm || 0) || now < (shout.calm || 0)) return; c.calm = now + 7000; shout.calm = now + 900;
  horn(c.cx, c.cz, why === 'block' ? .8 : .45, c.L > 7); const leans = leanOut(c, 2.6); const line = pick(SHOUTS[why]); say(c, line, 3, line, leans ? .4 : 0); shout.count = (shout.count || 0) + 1; // the head is out of the window before the words
}
export function drawTalk(dt) {
  stepShouters(dt); stepVoices();
  for (let i = live.length - 1; i >= 0; i--) {
    const b = live[i], w = b.who; b.t -= dt;
    if (b.t <= 0) { b.el.remove(); live.splice(i, 1); continue; }
    if (state.player && w === state.player.car && state.ride.inside) { // your passenger, in the seat beside you: no point in the street to hang the bubble on
      b.el.style.opacity = Math.min(1, b.t * 3); b.el.style.transform = `translate(-50%,-100%) translate(${innerWidth * .7}px,${innerHeight * .6}px)`; continue;
    }
    const high = w.cx != null ? (w.L > 7 ? 3.3 : 2.1) : w.down ? .9 : 2.05 * w.size, at = visuals.toScreen(w.cx != null ? w.cx : w.x, high, w.cz != null ? w.cz : w.z);
    if (!at || !at.ahead || at.distance > 60 || at.x < -60 || at.x > innerWidth + 60) { b.el.style.opacity = 0; continue; }
    b.el.style.opacity = Math.min(1, b.t * 3);
    b.el.style.transform = `translate(-50%,-100%) translate(${Math.max(90, Math.min(innerWidth - 90, at.x))}px,${Math.max(60, at.y)}px) scale(${Math.max(.7, Math.min(1, 14 / at.distance))})`;
  }
}
export function hushTalk() { for (const b of live) b.el.remove(); live.length = 0; hushVoices(); clearShouters(); if (window.speechSynthesis) speechSynthesis.cancel(); }
