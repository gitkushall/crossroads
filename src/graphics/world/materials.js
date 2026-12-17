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
  car: vcMat({ roughness: .3, metalness: .25 }),
  ped: vcMat({ roughness: .8 }),
  wheel: vcMat({ roughness: .55, metalness: .2 }),
};
export const FACADE_MATS = FACADES.map((t, i) => new T.MeshStandardMaterial({ map: t.map, emissiveMap: t.em, emissive: 0xffffff, emissiveIntensity: 0, roughness: i === 0 ? .25 : .85, metalness: i === 0 ? .4 : 0, vertexColors: true }));
export const LOT_MATS = { grass: grassTex, paver: paverTex, lot: lotTex, conc: concTex };
for (const k in LOT_MATS) LOT_MATS[k] = vcMat({ map: LOT_MATS[k], roughness: .95 });
for (const m of [MAT.centre, MAT.walk, MAT.mark, MAT.yellow, LOT_MATS.paver, LOT_MATS.lot, LOT_MATS.conc]) wettable(m);
reflective.add(MAT.ground); reflective.add(LOT_MATS.grass);

export function addMesh(geo, mat, cast = true, recv = true) { const m = new T.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = recv; m.matrixAutoUpdate = false; m.updateMatrix(); scene.add(m); return m; }
