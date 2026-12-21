import { limitDetail } from './core/blocks.js';
import { maxRatio, minRatio, mobile } from './core/quality.js';
import { updateDistricts } from './world/districts.js';
import { updateMap, mapOpen } from './view/islandMap.js';
import { buildHarbour } from './world/harbour.js';
// Everything you can see (and the street sounds). Reads src/shared, never src/gameplay.
import { walkOf } from '../shared/signals.js';
import { cars, peds, shops, sky3, state } from '../shared/state.js';
import { provide } from '../shared/visuals.js';
import { drawCars, makeCarMesh, removeCarMesh, simplifyTraffic, restoreTraffic } from './cars/carMeshes.js';
import { IND_ON } from './cars/carModels.js';
import { drawDamage, forgetDamage } from './cars/damage.js';
import { drawBikeRecovery } from './cars/bikeRecovery.js';
import { drawDoors } from './cars/doors.js';
import { drawServiceLights } from './cars/serviceCars.js';
import { camera, renderer, scene, setResolution } from './core/renderer.js';
import { drawPeds } from './people/draw.js';
import { giveBag, removePersonMesh, showPerson } from './people/extras.js';
import { makePedMesh } from './people/model.js';
import { drawStaff, staffShop } from './people/staff.js';
import { createStreetAudio } from './sound/street.js';
import { atmosphere } from './view/atmosphere.js';
import { applyView, rearView, resize, toScreen } from './view/camera.js';
import { buildCity } from './world/city.js';
import { buildGarages } from './world/garage.js';
import { buildStations } from './world/fuel.js';
import { sun } from './world/environment.js';
import { buildFurniture, pedHeads } from './world/furniture.js';
import { buildMarkings, buildRoads, buildSidewalks } from './world/roads.js';
import { drawCircuit } from './world/racingLine.js';
import { drawSignals } from './world/signalLights.js';
import { buildTrees, cullTrees } from './world/trees.js';
import { buildNight, drawMirror, drawNight, updateSky } from './world/weather.js';

provide({ updateMap, mapOpen, addCar: makeCarMesh, removeCar: c => { forgetDamage(c); removeCarMesh(c); }, addPerson: makePedMesh, removePerson: removePersonMesh, showPerson, giveBag, toScreen });
const updateSound = createStreetAudio({ camera, cars, peds, shops, pedHeads, walkOf, indicatorOn: IND_ON, heelPhase: .5, isPaused: () => state.race ? state.race.paused || state.race.complete : state.speed === 0 });

// Builds the city once. Must also fill shared WALLS, PARKED, HOME, shops and posts, because the physics uses them.
export function build() {
  buildRoads(); buildSidewalks(); buildMarkings(); buildFurniture();
  const { plant, tree } = buildTrees(); buildCity(tree, staffShop); buildHarbour(tree); plant(); buildGarages(); buildStations(); buildNight(); resize();
}
// Draws one picture. dt = seconds since the last one.
const title = document.getElementById('start');
let frozenRace;
document.addEventListener('racechange',()=>{ frozenRace=null; });
export function draw(dt, opening) {
  // Pause and results are HTML overlays. Keep the existing canvas until
  // resume, resize (dt=0), or a new race instead of redrawing the city.
  const race=state.race;
  if(race && (race.paused || race.complete)) {
    if(frozenRace===race && dt>0) return;
    frozenRace=race;
  } else frozenRace=null;
  // The start menu covers the canvas with a game still. Leave one warm-up
  // render for shaders and cleanup, and retain live audio and a fallback
  // street view if the image could not be loaded. Watch city passes no opening.
  if (opening && dt > 0 && title.classList.contains('framed')) {
    updateSound(state.ride, sky3);
    return;
  }
  if(!opening) adaptRes(dt * 1000);
  updateSky(Math.min(.1, dt)); updateDistricts(); atmosphere();
  drawCircuit(); drawCars(); drawDamage(dt); drawServiceLights(); applyView(Math.min(.1, dt), opening);
  drawDoors(); drawPeds(); drawBikeRecovery(state.player); drawStaff(); drawSignals(); drawNight(); cullTrees(); limitDetail(cars,peds);
  updateSound(state.ride, sky3);
  try {
    simplifyTraffic();
    rearView();
    drawMirror();
    sun.castShadow = state.quality !== 'low';
    renderer.render(scene, camera);
  } finally {
    restoreTraffic();
  }
}
// Trade sharpness for frame rate within both the phone budget and the selected quality.
const res = { ratio: maxRatio, ms: 16, hold: 2, good: 0, wait: 8 };
function adaptRes(ms) {
  if (ms > 250) return;
  const most = Math.min(maxRatio, state.quality === 'low' ? (mobile ? 1 : .8) : state.quality === 'medium' ? 1.5 : maxRatio);
  const least = Math.min(most, state.quality === 'low' ? .6 : minRatio);
  if (res.ratio > most + .001) {
    res.ratio = most; res.hold = 1.5; setResolution(most);
    return;
  }
  res.ms += (ms - res.ms) * .05; const s = ms / 1000;
  if ((res.hold -= s) > 0) return;
  let next = res.ratio;
  if (res.ms > 20.5) { next = Math.max(least, res.ratio * (res.ms > 30 ? .75 : .87)); if (res.good < 0) res.wait = Math.min(120, res.wait * 2); res.good = 0; }
  else if (res.ms < 17.6 && res.ratio < most) { if ((res.good += s) > res.wait) { next = Math.min(most, res.ratio * 1.15); res.good = -4; } }
  if (next !== res.ratio) { res.ratio = next; res.hold = 1.5; res.ms = 17.5; setResolution(next); }
}
export { renderer, scene, camera };
