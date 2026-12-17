import { $ } from '../../shared/layout.js';

export const fade = fn => { const f = $('#fade'); f.style.opacity = 1; clearTimeout(fade.t); fade.t = setTimeout(() => { fn(); f.style.opacity = 0; }, 230); };
