// Police cars and ambulances: what makes them look the part.
import * as T from 'three';
import { cars, state } from '../../shared/state.js';
import { VT } from '../../shared/vehicles.js';
import { glowTex } from '../world/textures.js';

const BLUE = new T.MeshStandardMaterial({ color: 0x1030a0, emissive: 0x2a6bff }), RED = new T.MeshStandardMaterial({ color: 0x901010, emissive: 0xff2418 });
function sign(text, ink, bg, w) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 512, 96); g.fillStyle = ink; g.font = '800 68px Overpass,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 52, 490);
  const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return new T.Mesh(new T.PlaneGeometry(w, w * 96 / 512), new T.MeshStandardMaterial({ map: t, roughness: .6 }));
}
export function dressService(c) { // light bar and lettering
  const police = c.service === 'police', v = VT[c.type], top = v.hb + v.ch + (v.R || .34) * .6, g = c.m.grp;
  const box = new T.Box3().setFromObject(g.children[1]), roof = Math.max(top, box.max.y); // sit the light bar on the real roof
  c.lights = [];
  for (const s of [-1, 1]) {
    const m = new T.Mesh(new T.BoxGeometry(.26, .13, .5), s < 0 ? BLUE.clone() : (police ? RED : BLUE).clone()); m.position.set(v.co, roof + .05, s * .3); g.add(m);
    const glow = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: s > 0 && police ? 0xff3020 : 0x3a78ff, blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); glow.scale.setScalar(2.4); glow.position.copy(m.position); g.add(glow); c.lights.push([m, glow]);
    const t = police ? sign('POLICE', '#ffffff', '#16408f', 1.3) : sign('AMBULANCE', '#ffffff', '#c8201c', 2); t.position.set(police ? -.15 : v.co - .4, police ? .62 : .95, s * (c.W / 2 + .012)); t.rotation.y = s > 0 ? 0 : Math.PI; g.add(t);
  }
}
export function drawServiceLights() {
  const t = state.blinkT * 2.6 % 1;
  for (const c of cars) if (c.lights) c.lights.forEach(([m, g], i) => { const on = (t < .5) === (i === 0) && t * 8 % 2 < 1.3; m.material.emissiveIntensity = on ? 3 : .1; g.visible = on; });
}
