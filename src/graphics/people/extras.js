import * as T from 'three';
import { PI } from '../../shared/layout.js';
import { scene } from '../core/renderer.js';

const bagGeo=new T.BoxGeometry(.32,.31,.15);
const handleGeo=new T.TorusGeometry(.075,.009,5,14,PI);
const bagMats=new Map();
export function giveBag(p,shop) { // in the right hand
  if(!bagMats.has(shop.paint)) bagMats.set(shop.paint,[
    new T.MeshStandardMaterial({color:shop.accent}),new T.MeshStandardMaterial({color:shop.paint})]);
  const [paper,cord]=bagMats.get(shop.paint);
  const bag=new T.Mesh(bagGeo,paper), handle=new T.Mesh(handleGeo,cord);
  bag.position.set(.02,-.36,.04); handle.position.y=.155;
  bag.castShadow=true; bag.add(handle); p.m.B[13].add(bag);
}
export function removePersonMesh(p) { scene.remove(p.m.grp); p.m.grp.geometry.dispose(); p.m.grp.skeleton.dispose(); }
export function showPerson(p, on) { p.m.grp.visible = on; }
