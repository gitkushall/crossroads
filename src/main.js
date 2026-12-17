// Puts the two halves together. Gameplay and graphics only meet here and in src/shared.
import * as game from './gameplay/player/player.js';
import { $ } from './shared/layout.js';
import { sig } from './shared/signals.js';
import { GARAGES, HOME, PARKED, WALLS, postsNear } from './shared/solids.js';
import { cars, peds, shops, sky3, state } from './shared/state.js';
import { cam, goal } from './gameplay/camera/orbit.js';
import { board } from './gameplay/camera/ride.js';
import { incident } from './gameplay/player/emergency.js';
import { simStep } from './gameplay/population.js';
import { stats } from './gameplay/traffic/sim.js';
import { shout } from './gameplay/ui/talk.js';
import { build, draw, renderer, scene, camera } from './graphics/index.js';
import { start, update } from './gameplay/index.js';

let last = 0;
function frame(t) { requestAnimationFrame(frame); /* first, so one bad picture cannot freeze the game */ const dt = (t - last) / 1000 || 0; last = t; update(Math.min(.1, dt), () => draw(dt)); }
setTimeout(() => {
  build(); start();
  window.__game = { state, game, incident, shout, shops, WALLS, PARKED, HOME, GARAGES, postsNear, camera }; // for the tests
  window.__sim = { scene, board, get ride() { return state.ride; }, sky3, renderer, stats, cars, peds, sig, simStep, goal, cam, get thru() { return state.thru; } };
  requestAnimationFrame(frame);
  const ld = $('#load'); ld.style.opacity = 0; setTimeout(() => ld.remove(), 700);
}, 30);
