import { createStreetAudio } from '../audio/street.js';
import { camera } from '../core/renderer.js';
import { pedHeads } from '../world/furniture.js';
import { IND_ON } from '../traffic/carModels.js';
import { state, sky3, cars, peds, shops } from '../state.js';
import { $, rnd } from '../core/layout.js';
import { newGreen, vehSig, untilChange, walkOf } from '../traffic/signals.js';
import { randomizeRates, clearAll, populate, simStep } from '../game/population.js';
import { seat } from './cabin.js';
import { leaveRide, board } from './ride.js';
import { setView } from './controls.js';

// ---------- HUD ----------
export const updateSound = createStreetAudio({ camera, cars, peds, shops, pedHeads, walkOf, indicatorOn: IND_ON, heelPhase: .5, isPaused: () => state.speed === 0 });
document.querySelectorAll('#views button').forEach(b => b.addEventListener('click', () => setView(b.dataset.v)));
document.querySelectorAll('#speeds button').forEach(b => b.addEventListener('click', () => {
  state.speed = +b.dataset.s; document.querySelectorAll('#speeds button').forEach(x => x.classList.toggle('on', x === b));
}));
$('#hour').addEventListener('input', e => { sky3.hour = +e.target.value; });
document.querySelectorAll('#wx button').forEach(b => b.addEventListener('click', () => { sky3.wantRain = +b.dataset.w; document.querySelectorAll('#wx button').forEach(x => x.classList.toggle('on', x === b)); }));
const trafficIn = $('#traffic'), crowdIn = $('#crowd');
export const label = () => { $('#trafV').textContent = Math.round(state.trafficMul * 100) + '%'; $('#crowdV').textContent = Math.round(state.crowdMul * 100) + '%'; };
trafficIn.addEventListener('input', () => { state.trafficMul = +trafficIn.value; label(); });
crowdIn.addEventListener('input', () => { state.crowdMul = +crowdIn.value; label(); });
$('#shuffle').addEventListener('click', () => {
  state.trafficMul = +rnd(.5, 1.7).toFixed(2); state.crowdMul = +rnd(.5, 1.7).toFixed(2);
  trafficIn.value = state.trafficMul; crowdIn.value = state.crowdMul; label();
  randomizeRates(); newGreen(0); newGreen(1); const role = state.ride && state.ride.role; if (state.ride) { state.ride.who = { gone: 1 }; seat(); leaveRide(); } clearAll(); populate();
  for (let i = 0; i < 90; i++) simStep(1 / 30);
  if (role) board(role);
});
$('#fold').addEventListener('click', () => {
  const f = $('#hud').classList.toggle('folded'); $('#fold').textContent = f ? '+' : '–';
  $('#fold').setAttribute('aria-expanded', String(!f)); $('#fold').setAttribute('aria-label', f ? 'Show panel' : 'Hide panel');
});
if (innerWidth < 640) $('#fold').click();
export function hud() {
  for (const [axis, id] of [[0, 'NS'], [1, 'EW']]) {
    const s = vehSig(axis);
    $('#l' + id).querySelectorAll('i').forEach((el, i) => el.classList.toggle('on', 'RYG'[i] === s));
    $('#t' + id).textContent = Math.ceil(untilChange(axis)) + 's';
    const w = walkOf(axis === 0 ? 1 : 0), el = $('#w' + id);
    el.textContent = w === 'walk' ? 'walk' : w === 'flash' ? 'hurry' : '';
    el.className = 'walk' + (w === 'walk' ? ' ok' : w === 'flash' ? ' fl' : '');
  }
  $('#nCars').textContent = cars.length; $('#nPeds').textContent = peds.length; $('#nThru').textContent = state.thru;
}
