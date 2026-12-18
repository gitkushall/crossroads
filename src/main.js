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

export async function launch(stage) {
  await stage(.36, 'Building Harbour Island');
  build();
  await stage(.68, 'Loading traffic and pedestrians');
  start();
  await stage(.86, 'Rendering the city');
  update(0, () => draw(0));
  window.__game = { state, game, incident, shout, shops, WALLS, PARKED, HOME, GARAGES, postsNear, camera }; // for the tests
  window.__sim = { scene, board, get ride() { return state.ride; }, sky3, renderer, stats, cars, peds, sig, simStep, goal, cam, get thru() { return state.thru; } };
  // A full-screen illustration covers the scene until the player enters.
  const title = $('#start');
  let pending, last;
  function frame(t) {
    pending = requestAnimationFrame(frame); // first, so one bad picture cannot freeze the game
    const dt = Math.max(0, (t - last) / 1000);
    last = t;
    update(Math.min(.1, dt), () => draw(dt));
  }
  function sync() {
    cancelAnimationFrame(pending);
    last = performance.now();
    if (title.hidden) pending = requestAnimationFrame(frame);
  }
  new MutationObserver(sync).observe(title, { attributes: true, attributeFilter: ['hidden'] });
  sync();
}
