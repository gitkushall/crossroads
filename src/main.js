import { resize } from './view/camera.js';
import { state, cars, peds, sky3, shops } from './state.js';
import { $ } from './core/layout.js';
import { renderer, camera, scene } from './core/renderer.js';
import './core/build.js';
import './world/environment.js';
import './world/textures.js';
import './world/materials.js';
import { buildRoads, buildSidewalks, buildMarkings } from './world/roads.js';
import { buildFurniture } from './world/furniture.js';
import { buildTrees } from './world/trees.js';
import './traffic/carModels.js';
import { buildCity } from './world/city.js';
import './traffic/paths.js';
import { sig } from './traffic/signals.js';
import { stats } from './traffic/sim.js';
import { drawCars } from './traffic/carMeshes.js';
import './people/model.js';
import { drawStaff, staffShop } from './people/staff.js';
import './people/routes.js';
import './people/walking.js';
import './people/gait.js';
import { drawPeds } from './people/draw.js';
import { drawSignals } from './traffic/signalLights.js';
import { simStep, randomizeRates, populate } from './game/population.js';
import { updateSky, drawNight, drawMirror, buildNight } from './world/weather.js';
import { cam, goal, applyCam } from './view/camera.js';
import { beamLight, seat } from './view/cabin.js';
import { atmosphere, nudge, rideCam, unnudge, rearView, rideLabel, board } from './view/ride.js';
import './view/controls.js';
import { hud, label, updateSound } from './view/hud.js';
import { drawGame } from './game/player.js';
import * as game from './game/player.js';
import { incident } from './game/emergency.js';
import { shout } from './game/talk.js';
import { WALLS, PARKED, HOME } from './game/solids.js';
import { postsNear } from './world/furniture.js';
import './game/menu.js';

// ---------- build & run ----------
addEventListener('resize', resize);
let last = 0, hudT = 0;
// keep motion smooth: trade a little sharpness for frame rate when the machine falls behind
const maxRatio = Math.min(devicePixelRatio, 2), res = { ratio: maxRatio, ms: 16, hold: 2, good: 0, wait: 8 };
function adaptRes(ms) {
  if (ms > 250) return; // tab was in the background
  res.ms += (ms - res.ms) * .05; const s = ms / 1000;
  if ((res.hold -= s) > 0) return;
  let next = res.ratio;
  if (res.ms > 20.5) { next = Math.max(Math.min(1, maxRatio), res.ratio * (res.ms > 30 ? .75 : .87)); if (res.good < 0) res.wait = Math.min(120, res.wait * 2); res.good = 0; }
  else if (res.ms < 17.6 && res.ratio < maxRatio) { if ((res.good += s) > res.wait) { next = Math.min(maxRatio, res.ratio * 1.15); res.good = -4; } }
  if (next !== res.ratio) { res.ratio = next; res.hold = 1.5; res.ms = 17.5; renderer.setPixelRatio(next); resize(); }
}
function frame(t) {
  adaptRes(t - last); const dt = Math.min(.1, (t - last) / 1000 || 0); last = t;
  state.acc += dt * state.speed; let steps = 0;
  while (state.acc >= 1 / 60 && steps < 12) { simStep(1 / 60); state.acc -= 1 / 60; steps++; }
  if (steps === 12) state.acc = 0;
  const f = 1 - Math.exp(-dt * 5);
  for (const k of ['tx', 'tz', 'dist', 'az', 'phi']) cam[k] += (goal[k] - cam[k]) * f;
  updateSky(dt); atmosphere();
  nudge(cars, 'cx', 'cz', c => [Math.cos(c.h) * c.v, Math.sin(c.h) * c.v]); nudge(peds, 'x', 'z', p => [p.vx, p.vz]);
  drawCars(); drawPeds(); drawGame(dt); if (state.ride) rideCam(dt); else { beamLight.visible = false; applyCam(); }
  drawStaff(); drawSignals(); drawNight(); unnudge(cars, 'cx', 'cz'); unnudge(peds, 'x', 'z'); rearView(); drawMirror();
  if ((hudT += dt) > .2) { hudT = 0; hud(); if (state.ride && !state.ride.swap) rideLabel(); }
  updateSound(state.ride, sky3); renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
setTimeout(() => {
  buildRoads(); buildSidewalks(); buildMarkings(); buildFurniture();
  const { plant, tree } = buildTrees(); buildCity(tree, staffShop); plant(); buildNight();
  randomizeRates(); label(); populate();
  for (let i = 0; i < 240; i++) simStep(1 / 30);
  resize(); applyCam(); hud();
  window.__game = { state, game, incident, shout, shops, WALLS, PARKED, HOME, postsNear, camera };
  window.__sim = { scene, board, seat, get ride() { return state.ride; }, sky3, renderer, stats, cars, peds, sig, simStep, goal, cam, get thru() { return state.thru; } };
  requestAnimationFrame(frame);
  const ld = $('#load'); ld.style.opacity = 0; setTimeout(() => ld.remove(), 700);
}, 30);
