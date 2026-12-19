// The first five minutes of a new game: one thing to do at a time, ticked off when it is really done. Remembered with the save.
import { $ } from '../../shared/layout.js';
import { job } from '../player/jobs.js';
import { touchOnly } from '../player/input.js';

const how = (keys, touch) => touchOnly.now ? touch : keys;
const driving = P => P.mode === 'drive' && !P.busy;
// [what to do, when it is done]. L: { t seconds on this step, walked, driven metres, jobs finished when the step began }
const STEPS = [
  [() => how('Walk with W A S D and look around with the mouse. Hold Shift to run.', 'Walk with the stick on the left. Drag anywhere else to look around.'), (P, L) => L.walked > 4 || driving(P)],
  [P => P.car.type === 'bike' ? how('Walk up to your bike and press E to get on.', 'Walk up to your bike and tap "Get on".') : how('Walk up to your car and press E to get in.', 'Walk up to your car and tap "Get in".'), P => driving(P)],
  [() => how('Drive: W is gas, S brakes and reverses, A and D steer. Try a short trip.', 'Drive: hold Gas, steer with the stick, and Brake to slow down.'), (P, L) => L.driven > 80],
  [() => 'The FUEL bar is your tank. Gas stations are the orange dots on the small map: stop at a pump to fill up.', (P, L) => L.t > 9],
  [() => how('Time to earn money. Press J for the job board and pick a job.', 'Time to earn money. Tap Jobs and pick a job.'), () => !!job()],
  [() => 'Follow the green marker and do what the job asks, to the end.', (P, L) => (P.jobs || 0) > L.jobs],
  [() => how('You earned your first pay! Spend it at a garage: repairs, paint or a new car. Esc pauses, Tab opens the map.', 'You earned your first pay! Spend it at a garage: repairs, paint or a new car.'), (P, L) => L.t > 10],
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
  el.hidden = !going; const text = `${P.lesson + 1}/${LESSONS}  ${STEPS[P.lesson][0](P)}`; if (text !== shown) { shown = text; el.textContent = text; }
}
export function skipLessons(P) { P.lesson = LESSONS; P.save(); $('#lesson').hidden = true; }
