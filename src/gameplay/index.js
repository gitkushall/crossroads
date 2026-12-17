// Rules, physics, AI, controls, camera position and on-screen panels. Never imports src/graphics or three.
import { cars, peds, state } from '../shared/state.js';
import { glide, orbitView } from './camera/orbit.js';
import { nudge, rideLabel, rideView, unnudge } from './camera/ride.js';
import { drawGame } from './player/player.js';
import { populate, randomizeRates, simStep } from './population.js';
import { hud, label } from './ui/hud.js';
import './camera/controls.js';
import './ui/menu.js';

export function start() { randomizeRates(); label(); populate(); for (let i = 0; i < 240; i++) simStep(1 / 30); orbitView(); hud(); }
let hudT = 0;
export function update(dt, draw) { // move the world on, then draw everyone a fraction of a step ahead
  state.acc += dt * state.speed; let steps = 0;
  while (state.acc >= 1 / 60 && steps < 12) { simStep(1 / 60); state.acc -= 1 / 60; steps++; }
  if (steps === 12) state.acc = 0;
  glide(dt); nudge(cars, 'cx', 'cz', c => [Math.cos(c.h) * c.v, Math.sin(c.h) * c.v]); nudge(peds, 'x', 'z', p => [p.vx, p.vz]);
  drawGame(dt); if (state.ride) rideView(dt); else orbitView();
  draw(); unnudge(cars, 'cx', 'cz'); unnudge(peds, 'x', 'z');
  if ((hudT += dt) > .2) { hudT = 0; hud(); if (state.ride && !state.ride.swap) rideLabel(); }
}
