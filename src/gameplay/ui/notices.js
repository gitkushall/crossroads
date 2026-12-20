import { $ } from '../../shared/layout.js';

let left = 0;
export function news(text, secs = 4) { const n = $('#news'); if (n.textContent !== text) n.textContent = text; n.hidden = false; left = secs; }
export function hushNews() { left = 0; $('#news').hidden = true; } // it no longer applies
export function tickNews(dt) { if (left > 0 && (left -= dt) <= 0) $('#news').hidden = true; }
