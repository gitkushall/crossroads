// Speech bubbles over people and cars, with a spoken voice when the sound is on.
import * as T from 'three';
import { $, pick } from '../core/layout.js';
import { camera } from '../core/renderer.js';
import { horn, soundOn } from '../audio/effects.js';

const LINES = {
  walk: ['Hey! Watch the road!', 'Are you crazy?', 'Use the crossing!', 'Get out of the road!', 'I nearly hit you!', 'Look where you\'re going!'],
  close: ['Whoa! Careful!', 'Mind out!', 'Watch it!'],
  bump: ['My car!', 'Seriously?!', 'Look what you did!', 'Learn to drive!'],
  block: ['Come on, move!', 'You can\'t stop there!', 'Some of us have places to be!'],
};
const live = [], V = new T.Vector3();
export function say(who, text, secs = 3) { // who: anyone with x/z or cx/cz
  for (const b of live) if (b.who === who) b.t = 0;
  const el = document.createElement('div'); el.className = 'say'; el.textContent = text; $('#bubbles').append(el); live.push({ who, el, t: secs });
  if (soundOn() && window.speechSynthesis && speechSynthesis.speaking === false) {
    const u = new SpeechSynthesisUtterance(text), v = speechSynthesis.getVoices().filter(v => v.localService && v.lang.startsWith('en')); // local voices only: nothing is sent anywhere
    if (v.length) { u.voice = v[Math.abs(Math.round((who.seed || who.cx || 0) * 7)) % Math.min(6, v.length)]; u.rate = 1.15; u.volume = .8; speechSynthesis.speak(u); }
  }
}
export function shout(c, why) { // an annoyed driver, not more than once every few seconds
  const now = performance.now(); if (now < (c.calm || 0) || now < (shout.calm || 0)) return; c.calm = now + 7000; shout.calm = now + 900;
  horn(c.cx, c.cz, why === 'block' ? .8 : .45, c.L > 7); say(c, pick(LINES[why])); shout.count = (shout.count || 0) + 1;
}
export function drawTalk(dt) {
  for (let i = live.length - 1; i >= 0; i--) {
    const b = live[i], w = b.who; b.t -= dt;
    if (b.t <= 0) { b.el.remove(); live.splice(i, 1); continue; }
    V.set(w.cx != null ? w.cx : w.x, w.cx != null ? (w.L > 7 ? 3.3 : 2.1) : w.down ? .9 : 2.05 * w.size, w.cz != null ? w.cz : w.z); const d = V.distanceTo(camera.position); V.project(camera);
    const show = V.z < 1 && d < 60 && Math.abs(V.x) < 1.1; b.el.style.opacity = show ? Math.min(1, b.t * 3) : 0;
    b.el.style.transform = `translate(-50%,-100%) translate(${Math.max(90, Math.min(innerWidth - 90, (V.x + 1) / 2 * innerWidth))}px,${Math.max(60, (1 - V.y) / 2 * innerHeight)}px) scale(${Math.max(.7, Math.min(1, 14 / d))})`;
  }
}
export function hushTalk() { for (const b of live) b.el.remove(); live.length = 0; if (window.speechSynthesis) speechSynthesis.cancel(); }
