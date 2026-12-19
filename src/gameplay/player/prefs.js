// The player's settings, remembered on this computer: sound, volume, how fast the view turns, and how much the graphics show.
import { state } from '../../shared/state.js';

const KEY = 'crossroads-settings', QUALITY = ['low', 'medium', 'high'];
export const DENSITY = { low: .55, medium: .8, high: 1 }; // fewer cars and people on weaker machines
const phone = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const fit = (v, lo, hi, d) => typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;
const FIRST = { sound: true, volume: 72, look: 1, invert: false, quality: phone ? 'low' : 'high' };
function tidy(o, d = FIRST) { // anything missing or wrong keeps what it was before
  return { sound: typeof o.sound === 'boolean' ? o.sound : d.sound, volume: fit(o.volume, 1, 100, d.volume), look: fit(o.look, .3, 2.5, d.look), invert: typeof o.invert === 'boolean' ? o.invert : d.invert, quality: QUALITY.includes(o.quality) ? o.quality : d.quality };
}
export const prefs = tidy(read());
export function setPref(k, v) { Object.assign(prefs, tidy({ ...prefs, [k]: v }, prefs)); try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* not remembered */ } apply(k); }
function apply(k) { // what changes at once
  if (k === 'quality' || !k) { state.quality = prefs.quality; state.trafficMul = state.crowdMul = DENSITY[prefs.quality]; const t = document.getElementById('traffic'), c = document.getElementById('crowd'); if (t) t.value = state.trafficMul; if (c) c.value = state.crowdMul; for (const id of ['trafV', 'crowdV']) { const e = document.getElementById(id); if (e) e.textContent = Math.round(state.trafficMul * 100) + '%'; } }
  if (k === 'volume' || !k) { const v = document.getElementById('volume'); if (v && +v.value !== prefs.volume) { v.value = prefs.volume; v.dispatchEvent(new Event('input')); } }
}
apply();
