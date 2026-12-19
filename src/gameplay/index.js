// Rules, physics, AI, controls, camera position and on-screen panels. Never imports src/graphics or three.
import { cars, peds, state } from '../shared/state.js';
import { glide, orbitView } from './camera/orbit.js';
import { rideLabel, rideView } from './camera/ride.js';
import { between, remember, restoreAll } from './camera/smooth.js';
import { drawGame } from './player/player.js';
import { populate, randomizeRates, simStep } from './population.js';
import { hud, label } from './ui/hud.js';
import './camera/controls.js';
import { phoneCity } from './player/touch.js';
import './ui/menu.js';
import './ui/pauseMenu.js';

export function start() { randomizeRates(); phoneCity(); label(); populate(); for (let i = 0; i < 240; i++) simStep(1 / 30); orbitView(); hud(); }
let hudT = 0;
export function update(dt, draw) { // move the world on, then draw everyone part-way between the last two steps
  const STEP = 1 / 60; state.acc += dt * state.speed; let steps = Math.floor(state.acc / STEP + 1e-6); state.acc = Math.max(0, state.acc - steps * STEP);
  if (steps > 12) { steps = 12; state.acc = 0; }
  while (steps-- > 0) { if (!steps) remember(cars, peds); simStep(STEP); }
  glide(dt); between(cars, peds, Math.min(1, state.acc / STEP));
  drawGame(dt); if (state.ride) rideView(dt); else orbitView();
  try { draw(); } finally { restoreAll(cars, peds); }
  if ((hudT += dt) > .2) { hudT = 0; hud(); if (state.ride && !state.ride.swap) rideLabel(); }
}
