import { aperture, dashDetail, surround, wheelTrim } from './cockpitTrim.js';
import { mobile } from '../core/quality.js';
import { paintRoute } from './islandMap.js';
import { chart } from '../../shared/island.js';
import * as T from 'three';
import { $, DS, PI, clamp, rnd } from '../../shared/layout.js';
import { sky3, state } from '../../shared/state.js';
import { VT } from '../../shared/vehicles.js';
import { CAR_CL, IND_ON, TR, smooth } from '../cars/carModels.js';
import { GB, UBOX, UCYL, UP, col, grain, pillow, tex } from '../core/build.js';
import { renderer, scene } from '../core/renderer.js';
import { WET } from '../world/environment.js';
import { vcMat } from '../world/materials.js';

// ---------- ride along: driver or pedestrian ----------
// `ride` only reads the simulation today. To make it playable, feed inputs into ride.who where stepCars / stepPeds choose its speed and path.
 null; // { role:'car'|'ped', who, inside, yaw, pitch, idle, fov, h }
const INT = {}; // cached interiors by vehicle type
const leatherTex = (() => { // pebbled grain used as a bump map, in metres via boxUV
  const t = tex(256, 256, (g, W, H) => { g.fillStyle = '#909090'; g.fillRect(0, 0, W, H); for (let i = 0; i < 2600; i++) { const x = rnd(0, W), y = rnd(0, H), q = rnd(2, 5); g.strokeStyle = `rgba(30,30,30,${rnd(.15, .5)})`; g.lineWidth = rnd(.5, 1.3); g.beginPath(); g.arc(x, y, q, rnd(0, 6), rnd(1, 5)); g.stroke(); } grain(g, W, H, 24); });
  t.encoding = T.LinearEncoding; return t; })();
const clothTex = (() => { const t = tex(128, 128, (g, W, H) => { g.fillStyle = '#e4e4e4'; g.fillRect(0, 0, W, H); for (let y = 0; y < H; y += 4) for (let x = 0; x < W; x += 4) { g.fillStyle = `rgba(0,0,0,${((x + y) / 4 % 2 ? .05 : .01) + rnd(0, .04)})`; g.fillRect(x, y, 4, 4); } }); return t; })();
export const intMat = vcMat({ roughness: .62, bumpMap: leatherTex, bumpScale: .0012 }), clothMat = vcMat({ roughness: 1, map: clothTex }), glossMat = vcMat({ roughness: .12 }), trimMat = vcMat({ roughness: .28, metalness: .75 }), skinMat = vcMat({ roughness: .7 }), glossMat2 = new T.MeshStandardMaterial({ color: col(0x0d0e10), roughness: .25 });
export const rearRT = new T.WebGLRenderTarget(mobile ? 320 : 640, mobile ? 88 : 176, { type: mobile ? T.UnsignedByteType : T.HalfFloatType }), rearCam = new T.PerspectiveCamera(17, 640 / 176, .3, 600);
rearRT.texture.wrapS = T.RepeatWrapping; rearRT.texture.repeat.x = -1; rearRT.texture.offset.x = 1; // mirrors swap left and right
const dialC = document.createElement('canvas'); dialC.width = 640; dialC.height = 208; const dialG = dialC.getContext('2d'), dialT = new T.CanvasTexture(dialC); dialT.encoding = T.sRGBEncoding;
export const beamLight = new T.SpotLight(0xfff0d8, 0, 60, .5, .7, 1.2); beamLight.visible = false; scene.add(beamLight, beamLight.target);
function gauge(g, x, y, R, frac, ticks, label, unit, ink) {
  const a0 = PI * .78, sw = PI * 1.44, at = f => a0 + f * sw;
  const bg = g.createRadialGradient(x, y, R * .2, x, y, R); bg.addColorStop(0, '#1b1f24'); bg.addColorStop(1, '#07090b'); g.fillStyle = bg; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill();
  g.strokeStyle = '#8d949b'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, R - 1, 0, 7); g.stroke();
  const n = (ticks.length - 1) * 4; g.strokeStyle = g.fillStyle = ink;
  for (let i = 0; i <= n; i++) { const a = at(i / n), big = i % 4 === 0; g.lineWidth = big ? 3.5 : 1.5; g.beginPath(); g.moveTo(x + Math.cos(a) * (R - 8), y + Math.sin(a) * (R - 8)); g.lineTo(x + Math.cos(a) * (R - (big ? 20 : 14)), y + Math.sin(a) * (R - (big ? 20 : 14))); g.stroke(); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 17px Overpass,sans-serif'; ticks.forEach((v, i) => { const a = at(i / (ticks.length - 1)); g.fillText(v, x + Math.cos(a) * (R - 35), y + Math.sin(a) * (R - 35)); });
  g.font = '600 13px Overpass,sans-serif'; g.globalAlpha = .7; g.fillText(unit, x, y + R * .42); g.globalAlpha = 1;
  const a = at(clamp(frac, 0, 1)); g.strokeStyle = '#ff4b2b'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - Math.cos(a) * 14, y - Math.sin(a) * 14); g.lineTo(x + Math.cos(a) * (R - 24), y + Math.sin(a) * (R - 24)); g.stroke(); g.lineCap = 'butt';
  g.fillStyle = '#23282d'; g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill();
}
export function drawDial(w, night) {
  const g = dialG, kmh = Math.abs(w.v) * 3.6, ink = night > .3 ? '#ffe2b8' : '#eef2f5', gear = kmh < 18 ? 1 : kmh < 32 ? 2 : kmh < 48 ? 3 : 4, lo = [0, 14, 26, 40][gear - 1], hi = [24, 38, 54, 90][gear - 1];
  const rpm = kmh < 1 ? .8 : 1.1 + 1.7 * clamp((kmh - lo) / (hi - lo), 0, 1) + Math.max(0, w.a) * .3; drawDial.rpm = (drawDial.rpm || .8) + (rpm - (drawDial.rpm || .8)) * .3;
  g.fillStyle = '#050607'; g.fillRect(0, 0, 640, 208); gauge(g, 122, 106, 96, drawDial.rpm / 8, [0, 1, 2, 3, 4, 5, 6, 7, 8], '', 'x1000 rpm', ink); gauge(g, 518, 106, 96, kmh / 160, [0, 20, 40, 60, 80, 100, 120, 140, 160], '', 'km/h', ink);
  g.fillStyle = ink; g.textAlign = 'center'; g.font = '800 62px Overpass,sans-serif'; g.fillText(Math.round(kmh), 320, 92); g.font = '600 17px Overpass,sans-serif'; g.fillText('km/h', 320, 130);
  g.font = '800 20px Overpass,sans-serif'; g.fillText(w.v < -.1 ? 'R' : 'D' + gear, 320, 164); g.fillStyle = '#39424a'; g.fillRect(262, 182, 116, 6); g.fillStyle = ink; g.fillRect(262, 182, 116*clamp(drawDial.rpm/8,0,1), 6);
  const arrow = (x, d, on) => { g.fillStyle = on ? '#2dff7a' : '#14241b'; g.beginPath(); g.moveTo(x + d * 17, 34); g.lineTo(x, 20); g.lineTo(x, 28); g.lineTo(x - d * 13, 28); g.lineTo(x - d * 13, 40); g.lineTo(x, 40); g.lineTo(x, 48); g.fill(); };
  arrow(264, -1, w.m.il.material === IND_ON); arrow(376, 1, w.m.ir.material === IND_ON); dialT.needsUpdate = true;
}
const navC = document.createElement('canvas'); navC.width = 480; navC.height = 280; const navG = navC.getContext('2d'), navT = new T.CanvasTexture(navC); navT.encoding = T.sRGBEncoding;
export function drawNav(w, night) { // heading-up map of the island with this car's route
  const g = navG, dark = night > .3, k = 2.1; g.fillStyle = dark ? '#10161d' : '#dfe4dc'; g.fillRect(0, 0, 480, 280); g.save(); g.translate(240, 196); g.rotate(-PI / 2 - w.h); g.scale(k, k); g.translate(-w.cx, -w.cz);
  chart(g,dark);
  if(state.player?.car===w) paintRoute(g);
  const race=state.race;
  if(race?.me.car===w) {
    g.beginPath();
    for(let d=0;d<=160;d+=2) {
      const pos=race.course.at(race.me.s+d);
      g.lineTo(pos.x,pos.z);
    }
    g.strokeStyle=dark?'#25ebd8':'#007e84'; g.lineWidth=4; g.stroke();
  }
  const P = race ? null : w.path; if (P) { g.strokeStyle = '#2f8cff'; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath(); g.moveTo(w.cx, w.cz); for (let i = Math.max(0, Math.ceil(w.s / DS)); i < Math.min(P.n, w.s / DS + 420); i += 4) g.lineTo(P.X[i], P.Z[i]); g.stroke(); } g.restore();
  g.fillStyle = '#2f8cff'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(240, 178); g.lineTo(254, 212); g.lineTo(240, 204); g.lineTo(226, 212); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = 'rgba(12,16,20,.88)'; g.fillRect(0, 0, 480, 42); g.fillStyle = '#f1f4f6'; g.textBaseline = 'middle'; g.font = '600 22px Overpass,sans-serif'; g.textAlign = 'left'; g.fillText($('#hourV').textContent, 16, 22); g.textAlign = 'right'; g.fillText(sky3.rain > .3 ? '9°C  Rain' : dark ? '12°C' : '18°C', 464, 22);
  const left = P ? P.stopS - w.s : 0; if (left > 5) { g.fillStyle = 'rgba(12,16,20,.88)'; g.fillRect(12, 54, 214, 44); g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = '600 20px Overpass,sans-serif'; g.fillText((w.want === 'L' ? 'Left' : w.want === 'R' ? 'Right' : 'Straight') + ' in ' + Math.round(left / 10) * 10 + ' m', 24, 77); }
  navT.needsUpdate = true;
}
function boxUV(geo, k) { const P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv; for (let i = 0; i < P.count; i++) { const a = Math.abs(N.getX(i)), b = Math.abs(N.getY(i)), c = Math.abs(N.getZ(i)); if (b >= a && b >= c) U.setXY(i, P.getX(i) * k, P.getZ(i) * k); else if (a >= c) U.setXY(i, P.getZ(i) * k, P.getY(i) * k); else U.setXY(i, P.getX(i) * k, P.getY(i) * k); } return geo; }
function flip(g) { const I = g.index, N = g.attributes.normal; for (let i = 0; i < I.count; i += 3) { const a = I.getX(i); I.setX(i, I.getX(i + 1)); I.setX(i + 1, a); } for (let i = 0; i < N.count; i++) N.setZ(i, -N.getZ(i)); return g; } // the same flat shape, facing the other way
const HAND_GEO = new T.SphereGeometry(1, 12, 8).toNonIndexed();
const PALETTES = [ // dash, lower trim, seats, seat insert, carpet, strip
  { dash: 0x2a2c30, low: 0x8d8577, seat: 0x9c8f7c, ins: 0xaea18d, carpet: 0x4d483f, strip: 0x7b5533, metal: false },
  { dash: 0x26282b, low: 0x45484d, seat: 0x3b3e43, ins: 0x5a5e64, carpet: 0x2b2c2e, strip: 0xb9bec3, metal: true },
  { dash: 0x2b2523, low: 0x6b4630, seat: 0x84512f, ins: 0x945f39, carpet: 0x332b26, strip: 0xaeb2b5, metal: true }];
const ballG = new T.SphereGeometry(1, 22, 16).toNonIndexed();
function limb(b, p, q, r1, r2, color) { // rounded, tapered segment between two points
  const A = new T.Vector3(...p), B = new T.Vector3(...q), d = B.clone().sub(A), l = d.length();
  b.add(new T.CylinderGeometry(r2, r1, l, 22, 1, true).toNonIndexed(), new T.Matrix4().compose(A.clone().lerp(B, .5), new T.Quaternion().setFromUnitVectors(UP, d.normalize()), new T.Vector3(1, 1, 1)), color);
  b.put(ballG, ...p, 0, r1, r1, r1, color); b.put(ballG, ...q, 0, r2, r2, r2, color);
}
const OWN = { hatch: 1, sedan: 2, suv: 2, taxi: 1, pickup: 0, van: 0, kestrel: 2, vortex: 1 }; // your own car has one interior per model: what the garage shows is what you drive
export const interiorOf = c => interior(c.type, c.cockpit && OWN[c.type] != null ? OWN[c.type] : c.id % 3, c.type==='sedan' && (!c.free || c.service));
export function interiorCopy(type) { // the same cabin for the garage: shares the shapes, empty, with the wheels straight
  const inner = interior(type, OWN[type]), grp = inner.grp.clone(), from = [], to = []; inner.grp.traverse(o => from.push(o)); grp.traverse(o => to.push(o));
  from.forEach((o, i) => { to[i].visible = !inner.driver.includes(o) && o !== inner.drops; if (o.userData.own) to[i].material = o.userData.own; if (o === inner.wheel) to[i].rotation.x = 0; if (inner.wipers.includes(o)) to[i].rotation.x = 1.52; });
  return grp;
}
function interior(type, pal, fleetSaloon=false) { // a hollow cabin in car space: +x forward, -z left, driver on the left
  const key = type + pal + (fleetSaloon ? '-fleet' : ''); if (INT[key]) return INT[key];
  const c = VT[type], big = type === 'bus' || type === 'truck', C = PALETTES[big ? 1 : pal], grp = new T.Group();
  const soft = new GB(), cloth = new GB(), gloss = new GB(), metal = new GB(), me = new GB();
  const top = type === 'bus' ? 1.98 : type === 'truck' ? 1.78 : CAR_CL + c.hb, hw = big ? c.W / 2 - .08 : (c.W - .2) / 2, roof = type === 'bus' ? 2.95 : type === 'truck' ? 2.72 : top + c.ch - .045, tw = big ? hw : hw * .86;
  const xf = big ? c.L / 2 - .12 : c.co + c.cl / 2, tf = big ? .12 : c.tf, ex = big ? xf - 1.05 : xf - tf - .36, ey = big ? Math.min(roof - .42, top + .6) : Math.min(roof - .12, top + .4), ez = big ? -.62 : -hw * .47;
  const back = big ? ex - .95 : c.co - c.cl / 2, hip = ey - .7, floor = big ? ey - 1.15 : .3, dx = ex + .64;
  const rb = (L, W, H, q) => pillow(L, H, W, q).translate(0, H / 2, 0), put = (b, g, x, y, z, col, rx = 0, ry = 0, rz = 0) => b.put(g, x, y, z, ry, 1, 1, 1, col, rx, rz);
  const prof = (pts, width, bev = .012) => { const s = new T.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: width - 2 * bev, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 3 }); g.translate(0, 0, -width / 2 + bev); return smooth(g, .5); };
  const DARK = 0x17181b, BLACK = 0x0a0b0c, CHROME = 0xc9ced2, LINER = big ? 0xb4b0a6 : pal===0 ? 0x736c62 : 0x393c43;
  // ---- floor, firewall
  cloth.box((back + xf) / 2, floor - .02, 0, xf - back, .04, hw * 2, C.carpet); cloth.box(xf + .02, (floor + top) / 2, 0, .04, top - floor, hw * 2, C.carpet); cloth.box(xf - .1, floor + .1, 0, .3, .05, hw * 2 - .1, C.carpet);
  for (const z of [ez, -ez]) put(soft, rb(.6, .42, .016, .05, .006), ex + .42, floor, z, 0x222326);
  // ---- dashboard: padded top, trim strip, lower panel
  const dw = hw * 2 - .07;
  put(soft, prof([[xf + .02, top - .02], [dx + .3, top + .012], [dx + .1, top + .018], [dx + .03, top + .004], [dx, top - .03], [dx + .004, top - .075], [dx + .06, top - .1], [xf + .02, top - .1]], dw), 0, 0, 0, C.dash);
  put(soft, prof([[xf, top - .1], [dx + .035, top - .095], [dx + .012, top - .13], [dx + .03, top - .21], [dx + .12, top - .33], [xf, top - .33]], dw - .01), 0, 0, 0, C.low);
  (C.metal ? metal : gloss).add(prof([[dx + .03, top - .074], [dx - .004, top - .076], [dx + .004, top - .1], [dx + .03, top - .1]], dw - .01, .003), TR(0, 0, 0), C.strip);
  if (!big) { // glovebox on the passenger side
    soft.box(dx + .0215, top - .165, -ez, .006, .003, .4, BLACK); soft.box(dx + .085, top - .285, -ez, .006, .003, .4, BLACK); metal.box(dx + .012, top - .15, -ez, .012, .014, .09, CHROME); }
  const vent = (y, z, w, h) => { put(metal, rb(.014, w + .014, h + .014, .006, .004), dx - .006, y - h / 2 - .007, z, 0x9aa0a5); gloss.box(dx - .013, y, z, .008, h, w, BLACK); for (let i = 0; i < 4; i++) soft.box(dx - .017, y - h / 2 + (i + .5) * h / 4, z, .01, .003, w, 0x3a3d41); soft.box(dx - .02, y, z, .012, .02, .012, 0x55595e); };
  vent(top - .04, -hw + .115, .11, .05); vent(top - .04, hw - .115, .11, .05);
  // ---- instrument binnacle
  const arch = new T.Shape(); arch.absellipse(0, 0, .222, .155, 0, PI, false); arch.lineTo(-.206, 0); arch.absellipse(0, 0, .206, .14, PI, 0, true); arch.closePath();
  const ag0 = new T.ExtrudeGeometry(arch, { depth: .21, steps: 8, bevelEnabled: true, bevelSize: .004, bevelThickness: .004, bevelSegments: 2, curveSegments: 22 }); ag0.rotateY(PI / 2);
  // Taper the hood into the dash and pull back the corners of the lip.
  const ap=ag0.attributes.position;
  for(let i=0;i<ap.count;i++){
    const x=ap.getX(i), y=ap.getY(i), z=ap.getZ(i), t=clamp(x/.21,0,1);
    ap.setXYZ(i,x+.038*(z/.217)**2*(1-t),y*(1-.7*t*t),z*(1+.15*t));
  }
  put(soft, smooth(ag0, .5), dx - .072, top - .045, ez, C.dash);
  { const h = new T.Shape(); h.absellipse(0, 0, .21, .144, 0, PI, false); h.closePath(); gloss.add(new T.ShapeGeometry(h, 24).rotateY(-PI / 2).toNonIndexed(), TR(dx - .032, top - .045, ez), BLACK); } put(soft, rb(.058, .42, .014, .006), dx - .034, top - .066, ez, C.dash);
  const dial = new T.Mesh(aperture(.302,.098,.044), new T.MeshBasicMaterial({ map: dialT })); dial.position.set(dx - .034, top + .017, ez); dial.rotation.set(0, -PI / 2, 0); const dg = new T.Group(); dg.add(dial); grp.add(dg);
  if(!big) dashDetail({soft,metal,gloss,dx,xf,top,hw,ez,accent:C.strip});
  // ---- centre stack: navigation screen, vents, climate, console
  const cz = big ? ez + .52 : .02, sg = new T.Group(); sg.position.set(dx - .045, top + .022, cz); sg.rotation.set(0,-.16,-.15); grp.add(sg);
  const frame = new T.Mesh(pillow(.039,.165,.269,.016),glossMat2);
  sg.add(frame);
  const nav = new T.Mesh(aperture(.245,.143,.009), new T.MeshBasicMaterial({ map: navT })); nav.position.x = -.0205; nav.rotation.y = -PI / 2; sg.add(nav);
  vent(top - .125, cz - .07, .115, .038); vent(top - .125, cz + .07, .115, .038);
  put(gloss, rb(.012, .27, .075, .012, .004), dx + .008, top - .24, cz, 0x111315, 0, 0, -.05);
  for (const [i, z] of [-.095, 0, .095].entries()) { metal.put(UCYL, dx - .002, top - .203, cz + z, 0, .02, .022, .02, CHROME, 0, PI / 2); gloss.put(UCYL, dx - .014, top - .203, cz + z, 0, .0165, .008, .0165, BLACK, 0, PI / 2); }
  for (let i = 0; i < 2; i++) for (const s of [-1, 1]) soft.box(dx - .002, top - .19 - i * .025, cz + s * .048, .01, .012, .028, 0x4a4e53);
  if (!big) {
    const cy = hip + .09, cl = dx + .1 - (ex - .42); put(soft, rb(cl, .235, cy - floor, .05, .02), ex - .42 + cl / 2, floor, cz, C.low);
    put(gloss, rb(.44, .15, .01, .03, .004), dx - .14, cy - .002, cz, 0x17191b);
    put(soft, rb(.15, .07, .025, .03, .01), dx - .12, cy, cz - .01, DARK); limb(metal, [dx - .12, cy + .02, cz - .01], [dx - .14, cy + .085, cz - .01], .008, .008, CHROME); put(soft, rb(.06, .046, .06, .02, .016), dx - .145, cy + .075, cz - .01, DARK, 0, 0, .2); // gear selector
    for (const x of [dx - .25, dx - .325]) { metal.put(new T.TorusGeometry(.034, .004, 8, 24).toNonIndexed(), x, cy + .009, cz, 0, 1, 1, 1, CHROME, PI / 2); gloss.put(UCYL, x, cy + .006, cz, 0, .032, .006, .032, BLACK); }
    put(soft, rb(.3, .2, .06, .04, .025), ex - .24, cy - .005, cz, C.seat); // armrest
  }
  // ---- seats
  const seatAt = (x, z, w, rest = true) => {
    put(soft, rb(.52, w, .15, .07, .04), x + .06, hip - .16, z, C.seat, 0, 0, .07); put(cloth, rb(.42, w * .56, .03, .05, .012), x + .07, hip - .026, z, C.ins, 0, 0, .07);
    for (const s of [-1, 1]) { put(soft, rb(.46, .085, .09, .04, .035), x + .06, hip - .05, z + s * (w / 2 - .035), C.seat, 0, 0, .07); put(soft, rb(.1, .085, .5, .04, .035), x - .19, hip + .03, z + s * (w / 2 - .035), C.seat, 0, 0, .3); }
    put(soft, rb(.13, w - .04, .6, .05, .045), x - .25, hip - .06, z, C.seat, 0, 0, .3); put(cloth, rb(.03, w * .54, .46, .012, .01), x - .2, hip + .02, z, C.ins, 0, 0, .3);
    if (rest) { for (const s of [-1, 1]) limb(metal, [x - .41, hip + .5, z + s * .05], [x - .43, hip + .6, z + s * .05], .006, .006, CHROME); put(soft, rb(.09, .25, .17, .04, .035), x - .435, hip + .56, z, C.seat, 0, 0, .18); }
    put(soft, rb(.5, w - .1, .1, .03, .01), x + .03, floor + .02, z, DARK);
  };
  seatAt(ex - .12, ez, .5); seatAt(ex - .12, -ez, .5);
  if (!big && ex - back > .95) { const bx = Math.max(back + .42, ex - 1.05); for (const z of [-.36, .36]) seatAt(bx, z * hw / .8, .6, false); soft.box((back + bx - .3) / 2, top - .03, 0, Math.max(.05, bx - .3 - back), .04, hw * 2 - .04, C.dash); }
  // ---- doors
  const x0 = back, x1 = xf - .02, dl = x1 - x0, dm = (x0 + x1) / 2;
  for (const s of [-1, 1]) {
    const z = s * (hw - .03), zi = s * (hw - .062), ax = ex + .16;
    soft.box(dm, (floor + top) / 2 - .01, z, dl, top - floor - .02, .05, C.low); put(soft, rb(dl, .085, .06, .03, .026), dm, top - .058, s * (hw - .035), C.dash);
    put(cloth, rb(.74, .012, .15, .005, .004), ax, hip + .2, zi, C.ins); (C.metal ? metal : gloss).box(ax, top - .085, s * (hw - .07), .95, .014, .012, C.strip);
    put(soft, rb(.6, .085, .055, .035, .022), ax - .03, hip + .115, s * (hw - .085), C.dash); // armrest
    for (let i = 0; i < (s < 0 ? 2 : 1); i++) { put(gloss, rb(.05, .034, .01, .008, .003), ax + .12 + i * .06, hip + .168, s * (hw - .09), BLACK); metal.box(ax + .12 + i * .06, hip + .179, s * (hw - .09), .022, .004, .022, 0x8b9196); }
    limb(metal, [ax + .2, top - .115, s * (hw - .075)], [ax + .31, top - .122, s * (hw - .075)], .008, .006, CHROME); // release
    put(soft, rb(.62, .05, .13, .02, .015), ax + .02, floor + .05, s * (hw - .07), C.dash);
    gloss.put(new T.CylinderGeometry(1, 1, 1, 26).toNonIndexed(), ax + .34, floor + .21, zi, 0, .075, .014, .075, 0x24262a, PI / 2); metal.put(new T.TorusGeometry(.076, .004, 6, 28).toNonIndexed(), ax + .34, floor + .21, s * (hw - .07), 0, 1, 1, 1, 0x8b9196);
    soft.box(dm, top - .045, s * (hw + .004), dl, .09, .06, C.dash); // seals the panel to the outer skin
    // pillars and roof rails
    const bar = (p, q, w, d, tint = LINER) => { const A = new T.Vector3(...p), v = new T.Vector3(...q).sub(A), l = v.length(), ux = v.clone().normalize(), uz = new T.Vector3(0, 0, 1), ax2 = ux.clone().cross(uz).normalize(); uz.copy(ax2).cross(ux).normalize(); cloth.add(UBOX, new T.Matrix4().makeBasis(ax2.multiplyScalar(w), v.clone(), uz.multiplyScalar(d)).setPosition(A.addScaledVector(v, .5)), tint); };
    const hz = s * (hw - .012), tz = s * (tw - .012);
    if(big) bar([xf, top - .03, hz], [xf - tf, roof + .01, tz], .05, .035);
    else surround({cloth,soft,xf,tf,top,roof,hw,tw,s,liner:LINER});
    if (!big) { const B = c.co - (type === 'pickup' ? .25 : .1); bar([B, top - .03, hz], [B - .04, roof + .01, tz], .066, .04, DARK); // right behind the black pillars outside
      bar([back, top - .03, hz], [back + c.tr, roof + .01, tz], .1, .04); if (c.cl > 3) bar([B - 1, top - .03, hz], [B - 1.04, roof + .01, tz], .066, .04, DARK);
      for (const wx of c.wx) { // a dark lining where the door panel would show through the wheel arch
        const e = c.R + .1, a0 = Math.max(x0, wx - e), a1 = Math.min(xf, wx + e); if (a1 - a0 < .02) continue;
        const lining = new T.Shape(); for (let i = 0; i <= 24; i++) { const q = i / 24 * 2 * PI, px = clamp(wx + e * Math.cos(q), a0, a1), py = Math.max(.25, c.R + e * Math.sin(q)); i ? lining.lineTo(px, py) : lining.moveTo(px, py); }
        const flat = new T.ShapeGeometry(lining); put(soft, (s < 0 ? flip(flat) : flat).toNonIndexed(), 0, 0, s * (hw + .003), 0x08090a);
      } }
    else bar([ex - .5, top - .03, hz], [ex - .5, roof, tz], .1, .05);
    const r0 = big ? back : back + c.tr, r1 = xf - tf; cloth.box((r0 + r1) / 2, roof - .012, s * (tw - .025), r1 - r0, .04, .05, LINER);
    limb(soft, [ex - .04, roof - .045, s * (tw - .07)], [ex + .14, roof - .045, s * (tw - .07)], .009, .009, 0x8f8c84); // grab handle
  }
  { const r0 = big ? back : back + c.tr, r1 = xf - tf; cloth.box((r0 + r1) / 2, roof + .012, 0, r1 - r0 + .02, .024, tw * 2, LINER);
    for (const z of [ez, -ez]) put(cloth, rb(.17, .37, .018, .03, .007), r1 - .1, roof - .022, z, LINER, 0, 0, -.04);
    if (!big) { put(soft, rb(.15, .13, .022, .03, .008), r1 - .1, roof - .022, 0, LINER); gloss.box(r1 - .1, roof - .024, 0, .05, .006, .07, 0xe9e6da); } }
  if (big) { soft.box(back, (floor + roof) / 2, 0, .04, roof - floor, hw * 2, C.low); }
  // ---- pedals, column, stalks
  for (const [z, w, h] of [[ez + .16, .05, .13], [ez + .03, .09, .06]]) { const px = Math.min(xf - .12, ex + .86); put(metal, rb(.012, w, h, .008, .004), px, floor + .08, z, 0x7d8388, 0, 0, -.5); limb(soft, [px + .02, floor + .14, z], [px + .08, floor + .34, z], .008, .008, BLACK); }
  const R = big ? .225 : .182, wx = ex + .47, wy = top + (big ? -.05 : -.035), tiltA = big ? -.7 : -.38;
  limb(soft, [wx + .05, wy - .034, ez], [dx + .1, wy - .07, ez], .04, .055, C.dash);
  for (const s of [-1, 1]) { limb(soft, [wx + .07, wy + .005, ez + s * .03], [wx + .05, wy + .03, ez + s * .155], .006, .009, BLACK); }
  // ---- the driver's own body
  const JEANS = 0x2c3c58, SHIRT = 0x47586b, SKIN = 0xb9835f;
  for (const s of [-1, 1]) { const kx = ex + .33, kz = ez + (s > 0 ? .17 : -.15), axk = Math.min(xf - .2, ex + .72), az = ez + (s > 0 ? .13 : -.14);
    limb(me, [ex - .18, hip + .06, ez + s * .09], [kx, hip + .13, kz], .088, .064, JEANS); limb(me, [kx, hip + .13, kz], [axk, floor + .1, az], .062, .045, JEANS);
    me.put(ballG, axk + .05, floor + .055, az, 0, .13, .045, .048, 0x24211f); }
  me.put(ballG, ex - .2, hip + .2, ez, 0, .125, .27, .18, SHIRT); me.box(ex - .085, hip + .08, ez, .03, .03, .26, 0x2a1d14);
  const shoulder = s => [ex - .17, hip + .42, ez + s * .2], elbow = s => [ex + .1, hip + .2, ez + s * .27];
  for (const s of [-1, 1]) limb(me, shoulder(s), elbow(s), .058, .046, SHIRT);
  { const p = [[ex - .2, hip + .52, ez - .2], [ex - .07, hip + .36, ez - .09], [ex - .065, hip + .2, ez + .03], [ex - .1, hip + .05, ez + .17]]; for (let i = 0; i < 3; i++) limb(me, p[i], p[i + 1], .012, .012, 0x1b1c1e); } // seat belt
  const add = (b, m, k = 5) => { const o = new T.Mesh(boxUV(b.build(), k), m); o.userData.own = m; o.castShadow = o.receiveShadow = true; grp.add(o); return o; };
  add(soft, intMat, 6); add(cloth, clothMat, 14); add(gloss, glossMat); add(metal, trimMat); const driver = [add(me, clothMat, 10)];
  // ---- steering wheel and hands (these turn)
  const wheel = new T.Group(), wb = new GB(), wm = new GB(), hb = new GB();
  wheelTrim(wb,wm,R,type==='kestrel'||type==='vortex');
  const grips = [-1, 1].map(s => {
    const a = s * 1.12, er = [0, Math.cos(a), Math.sin(a)], et = [0, -Math.sin(a) * s, Math.cos(a) * s]; // er: away from the hub, et: along the rim, downwards
    const P = (x, q, k) => [x, er[1] * (R + q) + et[1] * k, er[2] * (R + q) + et[2] * k];
    limb(hb, P(-.027, .012, -.026), P(-.029, .014, .024), .0165, .0195, SKIN); limb(hb, P(-.026, .016, -.012), P(-.05, .012, .05), .0185, .0215, SKIN);
    for (let i = 0; i < 4; i++) { const k = -.034 + i * .0205, q = .0098 - (i === 3 ? .0015 : 0); limb(hb, P(-.022, .03, k), P(.01, .034, k), .011, q, SKIN); limb(hb, P(.01, .034, k), P(.029, .012, k), q, q * .95, SKIN); limb(hb, P(.029, .012, k), P(.024, -.012, k), q * .95, q * .85, SKIN); }
    limb(hb, P(-.032, .0, .012), P(-.028, -.018, -.016), .0135, .0115, SKIN); limb(hb, P(-.028, -.018, -.016), P(-.02, -.02, -.044), .0112, .0095, SKIN);
    return new T.Vector3(...P(-.055, .012, .055)); });
  for (const [b, m] of [[wb, intMat], [wm, trimMat], [hb, skinMat]]) { const o = new T.Mesh(b === wb ? boxUV(b.build(), 8) : b.build(), m); o.castShadow = o.receiveShadow = true; wheel.add(o); if (b === hb) driver.push(o); }
  const tilt = new T.Group(); tilt.position.set(wx, wy, ez); tilt.rotation.z = tiltA; tilt.add(wheel); grp.add(tilt);
  const armG = new GB(), seg = (y0, y1, r0, r1, c) => armG.put(new T.CylinderGeometry(r1, r0, y1 - y0, 22, 1).toNonIndexed(), 0, (y0 + y1) / 2, 0, 0, 1, 1, 1, c); seg(0, .8, .047, .034, SHIRT); seg(.78, .84, .037, .036, 0x3c4b5c); seg(.82, 1.02, .027, .023, SKIN);
  const arm = armG.build(), arms = [-1, 1].map(() => { const m = new T.Mesh(arm, skinMat); m.castShadow = m.receiveShadow = true; grp.add(m); driver.push(m); return m; });
  // ---- mirrors
  const mir = new T.Group(); mir.position.set(Math.min(ex + .47, xf - tf + .12), Math.min(roof-.079,ey+.091), ez + .34); mir.rotation.y = Math.atan2(ex - mir.position.x, ez - mir.position.z); mir.visible = !big;
  const shellM = new T.Mesh(rb(.25, .028, .072, .012, .008), glossMat2); shellM.position.set(0, -.036, -.016); mir.add(shellM);
  const glass = new T.Mesh(aperture(.233,.057,.012), new T.MeshBasicMaterial({ map: rearRT.texture })); glass.position.z = .0005; mir.add(glass); grp.add(mir);
  if (!big) {
    const stalk=new GB(), m=mir.position;
    // Route the stalk behind the glass until it clears the top edge.
    const base=[xf-tf+.022,roof-.012,m.z-.04];
    const joint=[m.x+.032,m.y+.051,m.z+.016];
    limb(stalk,[m.x+.026,m.y+.008,m.z+.018],joint,.008,.007,BLACK);
    limb(stalk,joint,base,.007,.009,BLACK);
    stalk.put(pillow(.094,.036,.076,.017),...base,0,1,1,1,BLACK,0,-.32);
    grp.add(new T.Mesh(stalk.build(),glossMat));
    for(const s of [-1,1]){
      const sport=type==='kestrel'||type==='vortex'||(type==='sedan'&&!fleetSaloon);
      const w=sport ? .163 : .198, h=sport ? .061 : .112;
      const g=aperture(w,h,sport ? .014 : .031), uv=g.attributes.uv;
      for(let i=0;i<uv.count;i++) uv.setX(i,(s<0?0:.62)+uv.getX(i)*.38);
      const q=new T.Mesh(g,new T.MeshBasicMaterial({map:rearRT.texture}));
      const housing=new T.Group();
      if(sport) {
        housing.position.set(.585,1.016,s*.988);
        housing.rotation.y=-s*.18;
      } else housing.position.set(xf-c.tf*.42-.059,top+.1025,s*(c.W/2+.1));
      const gasket=new T.Mesh(aperture(w+.014,h+.014,sport ? .019 : .036),glossMat2);
      gasket.rotation.y=q.rotation.y=-PI/2;
      q.position.x=-.0015;
      housing.add(gasket,q);
      grp.add(housing);
    }
  }
  // ---- windscreen: wipers, drops, faint reflection
  const lean = Math.atan2(tf, roof - top), scr = new T.Group(); scr.position.set(xf + .012, top + .015, 0); scr.rotation.z = lean; grp.add(scr);
  const sh = Math.hypot(tf, roof - top), len = Math.min(.6, sh * .88), wipers = [ez - .2, ez + hw * .75].map(z => { const g = new T.Group(); const m = new T.Mesh(new T.BoxGeometry(.01, len, .012), new T.MeshStandardMaterial({ color: 0x0a0a0a })); m.position.y = len / 2; g.add(m); g.position.z = z; scr.add(g); return g; });
  const pane = () => { const g = new T.PlaneGeometry(hw * 2 - .06, sh), P = g.attributes.position; for (let i = 0; i < 4; i++) if (P.getY(i) > 0) P.setX(i, P.getX(i) * tw / hw); return g; };
  const drops = new T.Mesh(pane(), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { t: WET.uTime, wet: WET.uWet, lit: { value: 1 }, sz: { value: new T.Vector2(hw * 1.9, sh) } },
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 u; uniform float t, wet, lit; uniform vec2 sz; float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      void main(){ float a = 0.; for (int i = 0; i < 2; i++) { vec2 p = u * sz * (i == 0 ? 38. : 21.) + float(i) * 7.3, c = floor(p); float r = h(c), life = fract(t * .55 + r * 5.); vec2 q = fract(p) - .5 - (vec2(h(c + 3.1), h(c + 8.7)) - .5) * .5; float d = length(q) / (.1 + .16 * r);
        a += smoothstep(1., .55, d) * (.25 + .75 * smoothstep(0., 1., q.y / .2 + .5)) * step(.45, r) * (1. - life); } gl_FragColor = vec4(vec3(lit), min(a, 1.) * .38 * wet); }` }));
  drops.rotation.y = PI / 2; drops.position.set(.01, sh / 2, 0); scr.add(drops); drops.renderOrder = 5;
  return INT[key] = { grp, driver, wheel, tilt, grips, arms, wipers, drops, eye: new T.Vector3(ex-(big?0:.055), ey-(big?0:.016), ez), mir: mir.position.clone(), elbows: [-1, 1].map(s => new T.Vector3(...elbow(s))),
    hole: [[-1, 0, 0, back - .02], [1, 0, 0, -(xf - .005)], [0, -1, 0, floor - .06], [0, 1, 0, -(roof + .3)], [0, 0, 1, -(hw + .004)], [0, 0, -1, -(hw + .004)]].map(([x, y, z, d]) => new T.Plane(new T.Vector3(x, y, z), d)) };
}
// the painted body is a solid shape: cut a cabin-sized hole in the one we are sitting in
renderer.localClippingEnabled = true;
export const holePlanes = Array.from({ length: 6 }, () => new T.Plane()), holeMats = new Map();
function hollow(mat) { if (!holeMats.has(mat)) { const m = mat.clone(); m.clippingPlanes = holePlanes; m.clipIntersection = true; m.clipShadows = true; holeMats.set(mat, m); } return holeMats.get(mat); }
export function seat(c) { // put the interior into the car we are sitting in, or take it out
  for (const k in INT) if (INT[k].grp.parent) INT[k].grp.parent.remove(INT[k].grp);
  if (seat.undo) { seat.undo(); seat.undo = null; }
  state.hidden = null;
  if (c) {
    const [body, det] = c.m.grp.children, was = body.material; state.hidden = c; c.m.grp.add(interiorOf(c).grp); body.material = hollow(was); det.castShadow = false; if (c.type === 'bus') det.visible = false;
    const exterior=det.userData.exterior;
    if(exterior) { exterior.pane.visible=false; det.geometry=exterior.bare; }
    seat.undo = () => {
      if(exterior) { exterior.pane.visible=true; det.geometry=exterior.trim; }
      body.material = was; det.castShadow = det.visible = true; };
  }
}
