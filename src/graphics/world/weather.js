import { mobile } from '../core/quality.js';
import { initLighting, lightFrame } from './lighting.js';
import * as T from 'three';
import { $, PI, clamp, smooth01 } from '../../shared/layout.js';
import { cars, sky3, state } from '../../shared/state.js';
import { VT } from '../../shared/vehicles.js';
import { HEAD, TAIL_OFF } from '../cars/carModels.js';
import { M, Q, S, UP, V, col } from '../core/build.js';
import { camera, renderer, scene } from '../core/renderer.js';
import { SKY, WET, dome, envScene, envSun, hemi, pmrem, reflective, skyGeo, sun, sunTurn } from './environment.js';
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
// Only the batched façades go into the skyline probe, without traffic or mirrors.
const skyline = [], skyFill = new T.HemisphereLight(0xe4eeff,0x987f69);
let probeKey, probeDelay=0;
// Shader rehearsal disables drawing. Its empty reflection texture must
// never satisfy the first real frame's cache lookup.
export function invalidateProbe() {
  probeKey=undefined;
  probeDelay=0;
}
export function buildNight() {
  initLighting(reflective);
  envScene.add(skyFill);
  for (const mesh of scene.children) {
    if (!FACADE_MATS.includes(mesh.material)) continue;
    const m = mesh.material.clone();
    m.metalness=0; m.roughness=1;
    const proxy=new T.Mesh(mesh.geometry,m);
    proxy.position.y=-2;
    skyline.push(m); envScene.add(proxy);
  }
  lampGlow = pointCloud(LAMPS.length, 3.4);
  pools = new T.InstancedMesh(GROUND_Q, addMat(glowTex, { color: col(0x5c4a30) }), LAMPS.length); pools.visible = false; pools.frustumCulled = false; scene.add(pools); reflective.add(pools.material);
  LAMPS.forEach(([x, y, z, real], i) => {
    lampGlow.geometry.attributes.position.setXYZ(i, x, y - .1, z); lampGlow.geometry.attributes.color.setXYZ(i, .75, .52, .26);
    pools.setMatrixAt(i, M.makeScale(real ? 18 : 26, 1, real ? 18 : 26).setPosition(x, .19, z));
    if (real && (!mobile || spots.length<2)) { const s = new T.SpotLight(col(0xffd7a0), 2.2, 34, 1.2, .8, 1.3); s.position.set(x, y, z); s.target.position.set(x, 0, z); s.visible = false; scene.add(s, s.target); spots.push(s); }
  });
}
let frameTime=0;
export function drawNight() {
  lightFrame(frameTime,sunDir);
  const on = sky3.night > .25 || sky3.rain > .3; beams.visible = sky3.night > .25; carGlow.visible = on; if (!on) return;
  const P = carGlow.geometry.attributes.position, C = carGlow.geometry.attributes.color, k = .35 + .65 * sky3.night; let n = 0, b = 0;
  for (const c of cars) {
    const m=c.m;
    if(m.parked) continue;
    const v=VT[c.type], ch=Math.cos(c.h), sh=Math.sin(c.h);
    const vx=camera.position.x-c.cx, vz=camera.position.z-c.cz;
    const f=(vx*ch+vz*sh)/Math.max(.1,Math.hypot(vx,camera.position.y,vz));
    const front=f>0, bike=c.type==='bike';
    if(c!==state.hidden && (!front || m.head.visible)) {
      // Use the lamp's local centre and the sprung body transform. A
      // motorbike has one compact cluster instead of two car-sized flares.
      const sport=c.type==='kestrel'||c.type==='vortex'||(c.type==='sedan' && c.free && !c.service);
      const a=bike ? (front ? .92 : -.99) : (front?1:-1)*(c.L/2+.065);
      const w=bike ? 0 : sport ? .51 : c.W/2-(front ? .32 : .33);
      const y=sport && c.type==='sedan' ? (front ? .532 : .706) : front?v.lh:v.lt;
      const q=Math.abs(f)*k*(bike ? .65 : 1), r=q*(c.brk ? .75 : .22);
      m.grp.updateMatrix();
      for(let j=0;j<(bike?1:2) && n<840;j++) {
        V.set(a,y,j?w:-w).applyMatrix4(m.grp.matrix);
        P.setXYZ(n,V.x,V.y,V.z);
        if(front) C.setXYZ(n,q,q*.92,q*.78);
        else C.setXYZ(n,r,r*.03,r*.02);
        n++;
      }
    }
    if (m.head.visible && b<210 && beams.visible) {
      const len=bike?17:24;
      Q.setFromAxisAngle(UP,-c.h);
      beams.setMatrixAt(b++,M.compose(V.set(c.cx+ch*(c.L+len)/2,.035,c.cz+sh*(c.L+len)/2),Q,S.set(len,1,bike?7:13)));
    }
  }
  carGlow.geometry.setDrawRange(0, n); P.needsUpdate = C.needsUpdate = true; beams.count = b; beams.instanceMatrix.needsUpdate = true;
}
// rain: streaks that wrap around the camera, animated on the GPU
export const RAIN_N = 9000, rainMesh = (() => {
  const p = new Float32Array(RAIN_N * 6), e = new Float32Array(RAIN_N * 2);
  for (let i = 0; i < RAIN_N; i++) { const a = [Math.random(), Math.random(), Math.random()]; p.set(a, i * 6); p.set(a, i * 6 + 3); e[i * 2 + 1] = 1; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('end', new T.BufferAttribute(e, 1));
  if(mobile) g.setDrawRange(0, 2*3400);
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
  const warmth = smooth01(-4,4,el)*(1-smooth01(5,22,el))*(1-rain);
  hor.lerp(col(0xffd9b8), .48*warmth);
  hor.lerp(col(0xb4c2d2),.55*smooth01(4.8,6,hour)*(1-smooth01(6.5,9,hour)));
  top.lerp(col(0x356bb0),.48*day*(1-rain));
  const u=dome.uniforms;
  u.topColour.value.copy(top); u.horizon.value.copy(hor);
  u.daylight.value=day; u.wet.value=rain; u.warmth.value=warmth;
  u.lightDir.value.set(Math.cos(az)*Math.cos(el*PI/180),Math.sin(el*PI/180),Math.sin(az)*Math.cos(el*PI/180));
  const gnd = col(0x6b6a63).multiplyScalar(.04 + .96 * day).multiplyScalar(1 - .4 * rain);
  const P = skyGeo.attributes.position, C = skyGeo.attributes.color, c = new T.Color();
  for (let j = 0; j < P.count; j++) { const y = P.getY(j) / 1400; c.copy(hor); if (y > 0) c.lerp(top, Math.pow(y, .6)); else c.lerp(gnd, Math.min(1, -y * 4)); C.setXYZ(j, c.r, c.g, c.b); }
  C.needsUpdate = true;
  scene.fog.color.copy(hor);
  const up = smooth01(-1, 9, el), moon = up <= 0;
  sun.intensity = moon ? .16 * (1 - .7 * rain) : (2.12 + .48*warmth) * up * (1 - .9 * rain);
  if (moon) { sun.color.copy(col(0x9db8ff)); sun.position.set(120, 260, 90); }
  else { sun.color.copy(col(0xff9a55)).lerp(col(0xfff0d8), smooth01(2, 24, el)); sun.position.set(Math.cos(az) * Math.cos(er) * 300, Math.sin(er) * 300, Math.sin(az) * Math.cos(er) * 300); }
  sun.shadow.radius = 1.55 + .9*warmth + 1.2*rain;
  hemi.groundColor.copy(col(0x8a7869)).lerp(col(0x604232),warmth);
  hemi.intensity = .24 + .255 * day + .18 * rain * day; hemi.color.copy(col(0xa2b4d8)).lerp(col(0xdfeaff), day);
  sky3.night = 1 - smooth01(-3, 8, el); const n = sky3.night; sunDir.copy(sun.position);
  for (const s of spots) { s.visible = n > .05; s.intensity = 1.35 * n; }
  LAMP_MAT.emissiveIntensity = 2.2 * n; HEAD.emissiveIntensity = Math.max(2.6 * n, rain); TAIL_OFF.emissive.copy(col(0xff0a06)); TAIL_OFF.emissiveIntensity = .51 * Math.max(n, rain);
  for (const m of FACADE_MATS) m.emissiveIntensity = (m === FACADE_MATS[0] ? .62 : 1.24) * n;
  lampGlow.visible = pools.visible = n > .05; lampGlow.material.opacity = n; pools.material.opacity = n; beams.material.opacity = n;
  beams.material.color.setRGB(.16,.149,.123);
  WET.uWet.value = rain; rainMesh.visible = rain > .02; rainMesh.material.uniforms.a.value = .3 * rain; rainMesh.material.uniforms.c.value.setScalar(.25 + .6 * day);
  // Let braking and cornering change continuously as the road gets wet.
  state.grip = 1 - .2 * smooth01(0, .8, rain);
  envSun.position.copy(sun.position).normalize().multiplyScalar(900); envSun.material.color.copy(sun.color).multiplyScalar(moon ? .02 : up * (1 - .97 * rain));
  skyFill.intensity=.12+.92*day;
  for(const mat of skyline) mat.emissiveIntensity=n;
  const hh = Math.floor(hour) % 24, mm = Math.floor(hour % 1 * 60); $('#hourV').textContent = String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
}
export function updateSky(dt) { // glide to the chosen weather; only redo the sky when something moved
  frameTime=dt;
  const d = sky3.wantRain - sky3.rain; sky3.rain = Math.abs(d) < .01 ? sky3.wantRain : sky3.rain + Math.sign(d) * Math.min(Math.abs(d), dt / 3);
  const key = sky3.hour.toFixed(2) + '/' + sky3.rain.toFixed(2); if (key !== sky3.shown) { sky3.shown = key; applySky(); }
  // The reflection probe renders six views. Coalesce slider events and
  // always catch up to the final setting, even after the user stops dragging.
  probeDelay-=dt;
  const probe=Math.round(sky3.hour*5)+'/'+Math.round(sky3.rain*4);
  if(probe!==probeKey && probeDelay<=0) {
    const old=state.envRT;
    state.envRT=pmrem.fromScene(envScene,.018,1,3000);
    scene.environment=state.envRT.texture;
    old?.dispose();
    probeKey=probe;
    probeDelay=.18;
  }
  // Races stop the city simulation, but rain and wipers still move.
  const race=state.race;
  const rate=race ? (race.paused || race.complete ? 0 : 1) : clamp(state.speed,0,1);
  WET.uTime.value += dt*rate;
}
// Mirror image for wet ground: flip the world about y = 0 and draw it from the same camera, so it lines up on screen
const mirror = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType }), buf = new T.Vector2();
let groundMeshes = null;
let mirrorTick=0, lastFov;
const lastEye=new T.Vector3(), lastRotation=new T.Quaternion();
export function drawMirror() {
  if (mobile) return;
  if (sky3.rain < .02) { lastFov=undefined; return; }
  renderer.getDrawingBufferSize(buf);
  const divisor=state.quality==='low'?4:state.quality==='medium'?3:2;
  const w=Math.max(1,Math.floor(buf.x/divisor)), h=Math.max(1,Math.floor(buf.y/divisor));
  const resize=mirror.width!==w || mirror.height!==h;
  const cut=lastFov===undefined || Math.abs(camera.fov-lastFov)>3 ||
    lastEye.distanceToSquared(camera.position)>4 || Math.abs(lastRotation.dot(camera.quaternion))<.998;
  // Normally alternate with the rear-view mirror. Never reuse a different viewpoint.
  if (++mirrorTick%divisor!==0 && !cut && !resize) return;
  lastEye.copy(camera.position); lastRotation.copy(camera.quaternion); lastFov=camera.fov;
  WET.uRes.value.copy(buf);
  if (resize) mirror.setSize(w,h);
  if (!groundMeshes) groundMeshes = scene.children.filter(o => o.material && reflective.has(o.material));
  const was = groundMeshes.map(o => o.visible), showRain=rainMesh.visible; groundMeshes.forEach(o => o.visible = false); rainMesh.visible = false;
  // Both render passes update the scene matrices themselves.
  const target=renderer.getRenderTarget();
  sun.castShadow = false; WET.uRef.value = null; scene.scale.y = -1;
  try {
    renderer.setRenderTarget(mirror); renderer.clear(); renderer.render(scene, camera);
  } finally {
    renderer.setRenderTarget(target);
    scene.scale.y = 1; sun.castShadow = state.quality !== 'low'; WET.uRef.value = mirror.texture;
    rainMesh.visible = showRain; groundMeshes.forEach((o, i) => o.visible = was[i]);
  }
}
