import { $ } from '../../shared/layout.js';

let waiting = null;
export const fade = fn => { // dark, do it, light again. A second fade never swallows the first one's work
  const f = $('#fade'); clearTimeout(fade.t); if (waiting) { const was = waiting; waiting = null; was(); }
  f.style.opacity = 1; waiting = fn; fade.t = setTimeout(() => { const now = waiting; waiting = null; if (now) now(); f.style.opacity = 0; }, 230);
};
export const dropFade = () => { clearTimeout(fade.t); waiting = null; $('#fade').style.opacity = 0; };
