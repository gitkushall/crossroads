import * as T from 'three';
import { $, PI, clamp, smooth01 } from '../../shared/layout.js';
import { cars, sky3, state } from '../../shared/state.js';
import { VT } from '../../shared/vehicles.js';
import { HEAD, TAIL_OFF } from '../cars/carModels.js';
import { M, Q, S, UP, V, col } from '../core/build.js';
import { camera, renderer, scene } from '../core/renderer.js';
import { SKY, WET, envScene, envSun, hemi, pmrem, reflective, skyGeo, sun, sunTurn } from './environment.js';
import { LAMPS, LAMP_MAT } from './furniture.js';
import { FACADE_MATS } from './materials.js';
import { glowTex } from './textures.js';

// ---------- time of day & weather ----------

export const sunDir = new T.Vector3(), spots = [], addMat = (map, o = {}) => new T.MeshBasicMaterial(Object.assign({ map, blending: T.AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: true }, o));
const GROUND_Q = new T.PlaneGeometry(1, 1).rotateX(-PI / 2);
const beamTex = (() => { // dipped-beam footprint: u along the road, v across
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'), id = g.createImageData(256, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 256; x++) {
    const d = x / 255, w = (y / 127 - .5) * 2; let v = 0;
    for (const o of [-.13, .13]) { const s = .07 + d * .42; v += Math.exp(-Math.pow((w - o * (1 + d * .4)) / s, 2)); }
    v *= smooth01(0, .06, d) * Math.pow(1 - d, 1.5) * (1 - smooth01(.7, 1, Math.abs(w))) * .75;
    const k = (y * 256 + x) * 4; id.data[k] = id.data[k + 1] = id.data[k + 2] = Math.min(255, v * 255); id.data[k + 3] = 255;
  }
  g.putImageData(id, 0, 0); return new T.CanvasTexture(c);
})();
const beams = new T.InstancedMesh(GROUND_Q, addMat(beamTex, { color: new T.Color(.085, .078, .064) }), 210); beams.frustumCulled = false; beams.visible = false; scene.add(beams); reflective.add(beams.material);
function pointCloud(n, size) {
  const g = new T.BufferGeometry(); for (const a of ['position', 'color']) g.setAttribute(a, new T.BufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage));
  const p = new T.Points(g, new T.PointsMaterial({ map: glowTex, size, vertexColors: true, blending: T.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); p.frustumCulled = false; p.visible = false; scene.add(p); return p;
}
 null; // the car we are sitting in
const carGlow = pointCloud(840, 1.5); let lampGlow, pools;
export function buildNight() {
  lampGlow = pointCloud(LAMPS.length, 3.4);
  pools = new T.InstancedMesh(GROUND_Q, addMat(glowTex, { color: col(0x5c4a30) }), LAMPS.length); pools.visible = false; pools.frustumCulled = false; scene.add(pools); reflective.add(pools.material);
  LAMPS.forEach(([x, y, z, real], i) => {
    lampGlow.geometry.attributes.position.setXYZ(i, x, y - .1, z); lampGlow.geometry.attributes.color.setXYZ(i, .75, .52, .26);
    pools.setMatrixAt(i, M.makeScale(real ? 18 : 26, 1, real ? 18 : 26).setPosition(x, .19, z));
    if (real) { const s = new T.SpotLight(col(0xffd7a0), 2.2, 34, 1.2, .8, 1.3); s.position.set(x, y, z); s.target.position.set(x, 0, z); s.visible = false; scene.add(s, s.target); spots.push(s); }
  });
}
export function drawNight() {
  const on = sky3.night > .25 || sky3.rain > .3; beams.visible = sky3.night > .25; carGlow.visible = on; if (!on) return;
  const P = carGlow.geometry.attributes.position, C = carGlow.geometry.attributes.color, k = .35 + .65 * sky3.night; let n = 0, b = 0;
  for (const c of cars) {
    const v = VT[c.type], ch = Math.cos(c.h), sh = Math.sin(c.h), vx = camera.position.x - c.cx, vy = camera.position.y, vz = camera.position.z - c.cz, f = (vx * ch + vz * sh) / Math.hypot(vx, vy, vz);
    for (const sz of [-1, 1]) for (const e of [1, -1]) {
      if (n >= 840 || c === state.hidden) break;
      const a = e * (c.L / 2 + .12), w = sz * (c.W / 2 - .32), q = Math.max(0, e * f) * k; P.setXYZ(n, c.cx + ch * a - sh * w, e > 0 ? v.lh : v.lt, c.cz + sh * a + ch * w);
      if (e > 0) C.setXYZ(n, q, q * .92, q * .78); else { const r = q * (c.brk ? .75 : .22); C.setXYZ(n, r, r * .03, r * .02); } n++;
    }
    if (b < 210) { const len = 24; Q.setFromAxisAngle(UP, -c.h); beams.setMatrixAt(b++, M.compose(V.set(c.cx + ch * (c.L / 2 + len / 2), .035, c.cz + sh * (c.L / 2 + len / 2)), Q, S.set(len, 1, 13))); }
  }
  carGlow.geometry.setDrawRange(0, n); P.needsUpdate = C.needsUpdate = true; beams.count = b; beams.instanceMatrix.needsUpdate = true;
}
// rain: streaks that wrap around the camera, animated on the GPU
export const RAIN_N = 9000, rainMesh = (() => {
  const p = new Float32Array(RAIN_N * 6), e = new Float32Array(RAIN_N * 2);
  for (let i = 0; i < RAIN_N; i++) { const a = [Math.random(), Math.random(), Math.random()]; p.set(a, i * 6); p.set(a, i * 6 + 3); e[i * 2 + 1] = 1; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('end', new T.BufferAttribute(e, 1));
  const m = new T.LineSegments(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: WET.uTime, a: { value: 0 }, c: { value: new T.Color(1, 1, 1) }, size: { value: new T.Vector3(50, 36, 50) }, dry: { value: 0 } },
    vertexShader: `attribute float end; uniform float t; uniform vec3 size; uniform float dry; varying float vA;
      void main() { vec3 p = position * size; float sp = 11. + 4. * fract(position.x * 91.7); p.y -= t * sp; p.x += t * 1.2;
        p = mod(p - cameraPosition, size) - size * .5 + cameraPosition; p += end * vec3(-.045, .42, 0.);
        vA = step(dry, distance(p, cameraPosition)) * step(0., p.y) * (1. - end * .8); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: 'uniform float a; uniform vec3 c; varying float vA; void main() { gl_FragColor = vec4(c, a * vA); }' }));
  m.frustumCulled = false; m.visible = false; scene.add(m); return m;
})();
function applySky() {
  const { hour, rain } = sky3, el = Math.sin((hour - 6) / 12 * PI) * 62, er = Math.max(el, 4) * PI / 180, az = -PI + (hour - 6) / 12 * PI + sunTurn;
  let i = 0; while (i < SKY.length - 2 && el > SKY[i + 1][0]) i++;
  const f = clamp((el - SKY[i][0]) / (SKY[i + 1][0] - SKY[i][0]), 0, 1), top = SKY[i][1].clone().lerp(SKY[i + 1][1], f), hor = SKY[i][2].clone().lerp(SKY[i + 1][2], f);
  const day = smooth01(-8, 12, el), grey = new T.Color().setScalar(.012 + .34 * day); grey.b *= 1.08; top.lerp(grey.clone().multiplyScalar(.8), rain * .92); hor.lerp(grey, rain * .92);
  const gnd = col(0x6b6a63).multiplyScalar(.04 + .96 * day).multiplyScalar(1 - .4 * rain);
  const P = skyGeo.attributes.position, C = skyGeo.attributes.color, c = new T.Color();
  for (let j = 0; j < P.count; j++) { const y = P.getY(j) / 1400; c.copy(hor); if (y > 0) c.lerp(top, Math.pow(y, .6)); else c.lerp(gnd, Math.min(1, -y * 4)); C.setXYZ(j, c.r, c.g, c.b); }
  C.needsUpdate = true;
  scene.fog.color.copy(hor); scene.fog.near = 260 - 190 * rain; scene.fog.far = 900 - 400 * rain;
  const up = smooth01(-1, 9, el), moon = up <= 0;
  sun.intensity = moon ? .16 * (1 - .7 * rain) : 2.4 * up * (1 - .86 * rain);
  if (moon) { sun.color.copy(col(0x9db8ff)); sun.position.set(120, 260, 90); }
  else { sun.color.copy(col(0xff9a55)).lerp(col(0xfff0d8), smooth01(2, 24, el)); sun.position.set(Math.cos(az) * Math.cos(er) * 300, Math.sin(er) * 300, Math.sin(az) * Math.cos(er) * 300); }
  hemi.intensity = .1 + .25 * day + .2 * rain * day; hemi.color.copy(col(0x8fa6d8)).lerp(col(0xdfeaff), day);
  sky3.night = 1 - smooth01(-3, 8, el); const n = sky3.night; sunDir.copy(sun.position);
  for (const s of spots) { s.visible = n > .05; s.intensity = 1.35 * n; }
  LAMP_MAT.emissiveIntensity = 2.2 * n; HEAD.emissiveIntensity = Math.max(1.8 * n, rain); TAIL_OFF.emissive.copy(col(0xff0a06)); TAIL_OFF.emissiveIntensity = .3 * Math.max(n, rain);
  for (const m of FACADE_MATS) m.emissiveIntensity = (m === FACADE_MATS[0] ? .3 : .6) * n;
  lampGlow.visible = pools.visible = n > .05; lampGlow.material.opacity = n; pools.material.opacity = n; beams.material.opacity = n;
  renderer.toneMappingExposure = 1.05 + .25 * n;
  WET.uWet.value = rain; rainMesh.visible = rain > .02; rainMesh.material.uniforms.a.value = .3 * rain; rainMesh.material.uniforms.c.value.setScalar(.25 + .6 * day);
  state.grip = rain > .3 ? .8 : 1;
  envSun.position.copy(sun.position).normalize().multiplyScalar(900); envSun.material.color.copy(sun.color).multiplyScalar(moon ? .02 : up * (1 - .97 * rain));
  const old = state.envRT; state.envRT = pmrem.fromScene(envScene, .02, 1, 3000); scene.environment = state.envRT.texture; if (old) old.dispose();
  const hh = Math.floor(hour) % 24, mm = Math.floor(hour % 1 * 60); $('#hourV').textContent = String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
}
export function updateSky(dt) { // glide to the chosen weather; only redo the sky when something moved
  const d = sky3.wantRain - sky3.rain; sky3.rain = Math.abs(d) < .01 ? sky3.wantRain : sky3.rain + Math.sign(d) * Math.min(Math.abs(d), dt / 3);
  const key = sky3.hour.toFixed(2) + '/' + sky3.rain.toFixed(2); if (key !== sky3.shown) { sky3.shown = key; applySky(); }
  if (state.speed > 0) WET.uTime.value += dt * Math.min(state.speed, 1);
}
// Mirror image for wet ground: flip the world about y = 0 and draw it from the same camera, so it lines up on screen
const mirror = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType }), buf = new T.Vector2();
let groundMeshes = null;
let mirrorTick = 0;
export function drawMirror() {
  if (sky3.rain < .02 || ++mirrorTick % 2 === 0) return; // alternates with the rear-view mirror
  renderer.getDrawingBufferSize(buf); WET.uRes.value.copy(buf); const w = buf.x >> 1, h = buf.y >> 1; if (mirror.width !== w || mirror.height !== h) mirror.setSize(w, h);
  if (!groundMeshes) groundMeshes = scene.children.filter(o => o.material && reflective.has(o.material));
  const was = groundMeshes.map(o => o.visible), auto = renderer.shadowMap.autoUpdate; groundMeshes.forEach(o => o.visible = false); rainMesh.visible = false;
  sun.castShadow = false; WET.uRef.value = null; scene.scale.y = -1; scene.updateMatrixWorld(true);
  renderer.setRenderTarget(mirror); renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(null);
  scene.scale.y = 1; scene.updateMatrixWorld(true); sun.castShadow = true; WET.uRef.value = mirror.texture; rainMesh.visible = true; groundMeshes.forEach((o, i) => o.visible = was[i]);
}
