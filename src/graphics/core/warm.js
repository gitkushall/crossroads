// Gets the shaders ready behind the loading screen. A browser builds a shader the first time something is drawn under a new
// set of lights, one by one, while the game stands still: seconds on a first visit, when starting, getting into the car or at nightfall.
// So every kind of picture is first rehearsed: three.js writes all its shaders, nothing is drawn and nothing waits, and the browser
// builds them side by side. It remembers the results, so the real pictures find them finished.
import * as T from 'three';
import { sky3, state } from '../../shared/state.js';
import { mobile } from './quality.js';
import { renderer, scene } from './renderer.js';
import { invalidateProbe } from '../world/weather.js';

const SKIES = { day: [13, 0], title: [17.8, 0], night: [22.5, 0], rain: [13, 1], 'night rain': [22.5, 1] };
const FIRST = ['day', 'title']; // needed at once; the title screen is at sunset, with the street lamps on
const gl = renderer.getContext(), parallel = gl.getExtension('KHR_parallel_shader_compile');
const used = new Set(), listen = T.Material.prototype.addEventListener; // every material three.js has prepared, its own shadow materials too
T.Material.prototype.addEventListener = function (type, fn) { if (type === 'dispose') used.add(this); listen.call(this, type, fn); };

function views(car) { // on foot, beside the car, at the wheel (twice: the mirror is only drawn every other picture)
  const point = (x, y, z) => ({ from: 'point', eye: [car.cx + x, y, car.cz + z], at: [car.cx, .9, car.cz], up: [0, 1, 0], fov: 66, near: .07 });
  return [[null, point(3, 1.6, 5)], [{ role: 'car', who: car, inside: false }, point(-6, 2.6, 0)],
    ...[0, 1].map(() => [{ role: 'car', who: car, inside: true }, { from: 'driver', car, yaw: 0, pitch: -.1, fov: 66, near: .07 }])];
}
const DENTS = [{ a: 1.9, b: .2, na: -1, nb: 0, deep: .45 }, { a: 0, b: .8, na: 0, nb: -1, deep: .3 }];
function pictures(car, bike, showroom) { // everything a player can meet in the first minutes, as [ride, view, what to do first]
  const all = views(car), dent = on => () => { for (const c of [car, bike]) { c.dents = on ? DENTS : []; c.dentId = (c.dentId || 0) + 1; } };
  all.push([{ role: 'car', who: bike, inside: true }, { from: 'driver', car: bike, yaw: 0, pitch: -.1, fov: 66, near: .07 }]);
  return [...all, ...all.slice(1, 4).map((v, i) => i ? v : [...v, dent(true)]), [...all[0], () => { dent(false)(); showroom(); }]];
}
function picture(draw, [ride, view, first]) { if (first) first(); state.ride = ride; state.view = view; draw(0, view); }
const look = name => { [sky3.hour, sky3.rain] = SKIES[name]; sky3.wantRain = sky3.rain; };

function rehearse(draw, shots) { // returns what there is to build for each sky: [program, its two shaders]
  const made = {}, nothing = () => {}, errors = renderer.debug.checkShaderErrors; let now, shaders = [];
  const stub = { useProgram: nothing, drawArrays: nothing, drawElements: nothing, drawArraysInstanced: nothing, drawElementsInstanced: nothing, deleteProgram: nothing, deleteShader: nothing,
    getProgramParameter: () => 0, compileShader: s => { shaders.push(s); }, linkProgram: p => { now.push([p, shaders]); shaders = []; } }; // asking a program anything would wait for it
  renderer.debug.checkShaderErrors = false; Object.assign(gl, stub);
  try {
    for (const name in SKIES) { if (mobile && !FIRST.includes(name)) continue; now = made[name] = []; look(name); for (const shot of name === 'title' ? shots.slice(0, 1) : shots) picture(draw, shot); }
    for (const m of used) m.dispose(); // three.js believes these programs are empty: make it ask again
  } finally {
    for (const k in stub) delete gl[k];
    renderer.debug.checkShaderErrors = errors; renderer.resetState(); used.clear(); T.Material.prototype.addEventListener = listen;
  }
  return made;
}
function build(list) { for (const [p, shaders] of list) { shaders.forEach(s => gl.compileShader(s)); gl.linkProgram(p); shaders.forEach(s => gl.deleteShader(s)); } }
const ready = list => list.every(([p]) => gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR));
const forget = list => { for (const [p] of list) gl.deleteProgram(p); }; // only once built, or the work is lost
let waiting = [];
export const background = () => { later(waiting); waiting = []; }; // call when the menu is up: before that they would share the builders
function later([list, ...rest]) { // one sky after the other, while the player is in the menu
  if (!list) return; build(list); (function wait() { if (!ready(list)) { setTimeout(wait, 200); return; } forget(list); performance.mark('built in the background'); later(rest); })();
}

// draw: draws one picture from a given view. car: a spare car with a cockpit, standing in the street. bike: a spare motorbike. showroom: draws the menu's car. pause: lets the page show how far it is, 0 to 1.
export async function warm(draw, car, bike, showroom, pause) {
  const kept = { hour: sky3.hour, rain: sky3.rain, wantRain: sky3.wantRain }, { ride, view } = state, culled = [], shots = pictures(car, bike, showroom), glows = [], show = scene.onBeforeRender;
  scene.traverse(o => { if (o.isSprite || o.isPoints) glows.push([o, o.visible]); }); // smoke, sparks and blue lights: normally hidden until something happens
  scene.onBeforeRender = () => { for (const [o] of glows) o.visible = true; };
  scene.traverse(o => { if (o.frustumCulled) { o.frustumCulled = false; culled.push(o); } }); // what is behind us now will be in front of us later
  try {
    if (parallel) {
      const { day, title, ...others } = rehearse(draw, shots), first = [...day, ...title]; performance.mark(`rehearsed ${day.length} + ${title.length}`);
      build(first); while (!ready(first)) await pause(first.filter(p => ready([p])).length / first.length); performance.mark('built'); forget(first); waiting = Object.values(others);
    }
    // Build real reflections under the loading screen, at the actual
    // starting hour. Waiting for the first positive dt defers them to Play.
    invalidateProbe();
    Object.assign(sky3, kept);
    for (const shot of shots) { picture(draw, shot); await pause(1); }
    drawn.add(kind()); performance.mark('warm');
  } finally { scene.onBeforeRender = show; for (const [o, was] of glows) o.visible = was; for (const o of culled) o.frustumCulled = true; Object.assign(state, { ride, view }); Object.assign(sky3, kept); }
}
// The first time the player chooses night or rain: draw the car and its mirror too, so the wait comes now and not on the road.
const drawn = new Set(), kind = () => `${sky3.night > .05} ${sky3.rain > .02}`;
export function warmSky(draw, car) { // after a picture, so the sky is the one on the screen
  if (drawn.has(kind())) return; drawn.add(kind()); const { ride, view: seen } = state;
  try { for (const [r, view] of views(car)) { state.ride = r; state.view = view; draw(0, view); } } finally { Object.assign(state, { ride, view: seen }); }
  draw(0);
}
