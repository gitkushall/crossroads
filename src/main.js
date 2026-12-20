// Puts the two halves together. Gameplay and graphics only meet here and in src/shared.
import { showroom } from './graphics/opening/showroom.js';
import * as game from './gameplay/player/player.js';
import { $ } from './shared/layout.js';
import { sig } from './shared/signals.js';
import { GARAGES, HOME, PARKED, STATIONS, WALLS, postsNear } from './shared/solids.js';
import { cars, peds, shops, sky3, state } from './shared/state.js';
import { cam, goal } from './gameplay/camera/orbit.js';
import { board } from './gameplay/camera/ride.js';
import { incident } from './gameplay/player/emergency.js';
import { simStep } from './gameplay/population.js';
import { stats } from './gameplay/traffic/sim.js';
import { shout } from './gameplay/ui/talk.js';
import { build, draw, renderer, scene, camera } from './graphics/index.js';
import { background, warm, warmSky } from './graphics/core/warm.js';
import { freeCar } from './gameplay/player/playerCar.js';
import { gone } from './gameplay/player/playerWalk.js';
import { start, update } from './gameplay/index.js';

export async function launch(stage) {
  await stage(.36, 'Building Harbour Island');
  build();
  await stage(.68, 'Loading traffic and pedestrians');
  start();
  await stage(.86, 'Rendering the city');
  const spare = freeCar('hatch', 0x8e1717, HOME.x, HOME.z, Math.PI); spare.cockpit = true; // only here to be drawn once
  const bike = freeCar('bike', 0x8e1717, HOME.x + 8, HOME.z, 0), police = freeCar('sedan', 0xf4f5f6, HOME.x - 8, HOME.z, 0, 'police'), display = showroom();
  try { await warm(draw, spare, bike, () => { for (const as of [{ type: 'bike', paint: 0xff421f, open: true }, { type: 'hatch', paint: 0x8e1717, open: true }, { type: 'sedan', paint: 0xc41423, open: true }, null]) display(true, as); }, part => stage(.86 + .13 * part, 'Preparing the graphics')); } finally { gone(spare); gone(police); gone(bike); freeCar.n -= 3; }
  const title = $('#start'), garage = $('#garage-menu');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const avenue = { from:'point', eye:[-1,8.5,20], at:[0,2.5,-25], up:[0,1,0], near:.3, fov:43 };
  let hour = sky3.hour, last = 0, mode, dirty = true;
  addEventListener('resize', () => { dirty = true; });
  function frame(t) { try { picture(t); } catch (e) { requestAnimationFrame(frame); throw e; } } // one bad picture must not freeze the game
  function picture(t) {
    const next = title.hidden ? 'game' : garage.hidden ? 'city' : 'garage';
    const changed = mode !== next || dirty;
    const dt = changed ? 0 : Math.min(.1,(t-last)/1000);
    if (next === 'garage') {
      display(changed);
    } else {
      const city = next === 'city';
      if (city && !changed && (reduced.matches || dt < .04)) {
        requestAnimationFrame(frame);
        return;
      }
      if (mode === 'game' && city) hour = sky3.hour;
      if (city) sky3.hour = 17.8;
      else if (mode !== 'game') sky3.hour = hour;
      update(dt, () => { draw(dt, city ? avenue : null); if (!city && state.player) warmSky(draw, state.player.car); });
    }
    dirty = false;
    mode = next;
    last = t;
    requestAnimationFrame(frame);
  }
  frame(performance.now());
  setTimeout(background, 1500);
  window.__game = { state, game, incident, shout, shops, WALLS, PARKED, HOME, GARAGES, STATIONS, postsNear, camera }; // for the tests
  window.__sim = { scene, board, get ride() { return state.ride; }, sky3, renderer, stats, cars, peds, sig, simStep, goal, cam, get thru() { return state.thru; } };
}
