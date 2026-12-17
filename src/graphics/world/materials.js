import * as T from 'three';
import { ground } from '../../shared/ground.js';
import { col } from '../core/build.js';
import { scene } from '../core/renderer.js';
import { reflective, wettable } from './environment.js';
import { FACADES, centreTex, concTex, grassTex, groundTex, lotTex, paverTex, roofTex, speckTex, walkTex } from './textures.js';

// ---------- materials ----------
export const vcMat = (o = {}) => new T.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: .85, metalness: 0 }, o));
export const MAT = {
  centre: new T.MeshStandardMaterial({ map: centreTex, roughness: .92 }),
  walk: new T.MeshStandardMaterial({ map: walkTex, roughness: .9 }),
  mark: new T.MeshStandardMaterial({ map: speckTex, color: col(0xf2f2ee), roughness: .7, polygonOffset: true, polygonOffsetFactor: -2 }),
  yellow: new T.MeshStandardMaterial({ map: speckTex, color: col(0xf0b928), roughness: .7, polygonOffset: true, polygonOffsetFactor: -2 }),
  static: vcMat({ roughness: .75 }),
  metal: vcMat({ roughness: .45, metalness: .5 }),
  roof: vcMat({ map: roofTex, roughness: .95 }),
  ground: new T.MeshStandardMaterial({ map: groundTex, roughness: 1 }),
  car: vcMat({ roughness: .19, metalness: .32, envMapIntensity: 1.35 }),
  ped: vcMat({ roughness: .8 }),
  wheel: vcMat({ roughness: .55, metalness: .2 }),
};
export const FACADE_MATS = FACADES.map((t, i) => new T.MeshStandardMaterial({ map: t.map, emissiveMap: t.em, emissive: 0xffffff, emissiveIntensity: 0, roughness: i === 0 ? .25 : .85, metalness: i === 0 ? .4 : 0, vertexColors: true }));
export const LOT_MATS = { grass: grassTex, paver: paverTex, lot: lotTex, conc: concTex };
for (const k in LOT_MATS) LOT_MATS[k] = vcMat({ map: LOT_MATS[k], roughness: .95 });
for (const m of [MAT.centre, MAT.walk, MAT.mark, MAT.yellow, LOT_MATS.paver, LOT_MATS.lot, LOT_MATS.conc]) wettable(m,m===MAT.mark || m===MAT.yellow);
reflective.add(MAT.ground); reflective.add(LOT_MATS.grass);

export function addMesh(geo, mat, cast = true, recv = true) { const m = new T.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = recv; m.matrixAutoUpdate = false; m.updateMatrix(); scene.add(m); return m; }

// Pane mask in the same eight-by-eight grid as the procedural façade atlas.
// Preserve the rough masonry and wooden mullions between panes.
for (const [i, material] of FACADE_MATS.entries()) {
  material.onBeforeCompile = shader => {
    shader.vertexShader='varying vec3 facadePosition;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nfacadePosition=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader = 'varying vec3 facadePosition;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      vec2 bay = fract(vUv * 8.);
      bay.y = 1. - bay.y;
      bool pane = ${i === 0 ? 'min(min(bay.x,1.-bay.x),min(bay.y,1.-bay.y))>.025' :
        'abs(bay.x-.5)<.295 && abs(bay.x-.5)>.018 && abs(bay.y-.41)>.019 && bay.y>.22 && bay.y<.74'};
      float heightShade=smoothstep(0.,5.,facadePosition.y);
      diffuseColor.rgb*=mix(vec3(.48,.51,.55),vec3(1.),heightShade);
      if (pane) roughnessFactor = .19;
      // Vary the blind position and reflected light across the street.
      vec2 room=floor(vUv*8.);
      float roomLight=fract(sin(dot(room,vec2(93.31,28.52)))*8231.);
      if(pane) {
        // Pale reflected sky above the darker opposite street wall.
        vec3 eye=normalize(cameraPosition-facadePosition);
        float skyBand=smoothstep(-.05,.68,-eye.y);
        float daylight=clamp(1.-emissive.r,0.,1.);
        diffuseColor.rgb*=.82+.34*roomLight;
        diffuseColor.rgb+=vec3(.075,.115,.16)*skyBand*daylight*(.7+.3*roomLight);
        if (roomLight>.76 && bay.y<.23+.38*fract(7.*roomLight))
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.32,.28,.21),.47);
      }
    `).replace('#include <metalnessmap_fragment>', `
      #include <metalnessmap_fragment>
      if (pane) metalnessFactor = .34;
    `);
  };
  material.customProgramCacheKey = () => i===0 ? 'officeGlass' : 'townGlass';
}
