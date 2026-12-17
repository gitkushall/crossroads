import { state } from '../../shared/state.js';

// How fast time runs, and the buttons that show it.
export function setSpeed(s) { state.speed = s; document.querySelectorAll('#speeds button').forEach(b => b.classList.toggle('on', +b.dataset.s === s)); }
