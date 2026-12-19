// The first five minutes of a new game: one thing to do at a time, ticked off when it is really done. Remembered with the save.
import { $ } from '../../shared/layout.js';
import { job } from '../player/jobs.js';
import { touchOnly } from '../player/input.js';

const how = (keys, touch) => touchOnly.now ? touch : keys;
const driving = P => P.mode === 'drive' && !P.busy;
// [what to do, when it is done]. L: { t seconds on this step, walked, driven metres, jobs finished when the step began }
const STEPS = [
  [() => how('W A S D to walk, mouse to look', 'Left thumb walks, drag to look'), (P, L) => L.walked > 4 || driving(P)],
  [P => P.car.type === 'bike' ? how('Go to your bike and press E', 'Go to your bike and tap "Get on"') : how('Go to your car and press E', 'Go to your car and tap "Get in"'), P => driving(P)],
  [() => how('W gas, S brake, A D steer', 'Hold Gas, steer with your left thumb'), (P, L) => L.driven > 80],
  [() => 'Low on fuel? Stop at an orange dot on the map', (P, L) => L.t > 9],
  [() => how('Press J and pick a job', 'Tap Jobs and pick one'), () => !!job()],
  [() => 'Follow the green marker', (P, L) => (P.jobs || 0) > L.jobs],
  [() => how('Spend your pay at a garage. Tab opens the map', 'Spend your pay at a garage'), (P, L) => L.t > 10],
];
export const LESSONS = STEPS.length;
export const learning = P => !!P && P.lesson < LESSONS;
let L = null, shown = '';
function begin(P) { L = { P, step: P.lesson, t: 0, walked: 0, driven: 0, jobs: P.jobs || 0 }; }
export function stepLessons(P, dt) { // every picture
  const el = $('#lesson'); if (!learning(P)) { if (!el.hidden) el.hidden = true; L = null; return; }
  if (!L || L.P !== P || L.step !== P.lesson) begin(P);
  const going = !P.paused && !P.shopping && !P.me.down;
  if (going) { if ($('#news').hidden) L.t += dt; /* a notice may cover the guide: wait for it */ if (P.mode === 'drive') L.driven += Math.abs(P.car.v) * dt; else L.walked += Math.hypot(P.me.vx, P.me.vz) * dt; }
  if (P.lesson === 5 && !job() && (P.jobs || 0) <= L.jobs) { P.lesson = 4; begin(P); } // gave the job up: pick another
  else if (STEPS[P.lesson][1](P, L)) { P.lesson++; P.save(); if (!learning(P)) { el.hidden = true; return; } begin(P); }
  el.hidden = !going; const text = STEPS[P.lesson][0](P); if (text !== shown) { shown = text; const bar = document.createElement('i'); bar.style.width = (P.lesson + 1) / LESSONS * 100 + '%'; el.replaceChildren(text, bar); }
}
export function skipLessons(P) { P.lesson = LESSONS; P.save(); $('#lesson').hidden = true; }
