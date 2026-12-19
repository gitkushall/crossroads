import * as T from 'three';
import { VT } from '../../shared/vehicles.js';
import { GB, col } from '../core/build.js';
import { scene } from '../core/renderer.js';
import { mobile } from '../core/quality.js';
import { bodyShell, CAR_CL, CARGEO, WHEEL_LOW } from '../cars/carModels.js';
import { MAT } from './materials.js';

// A full set of wheels, trim and lights is shared by every car of a type.
// Distant lots use one draw, retaining wheel arches, glazing and paint.
const shapes=new Map(), paints=new Map();
const tyre=new T.CylinderGeometry(1,1,.62,10).rotateX(Math.PI/2).toNonIndexed();
function shape(type) {
  if(shapes.has(type)) return shapes.get(type);
  const c=VT[type], m=CARGEO[type], identity=new T.Matrix4();
  const close=new GB(), far=new GB(), shell=new GB();
  shell.add(bodyShell(c,true),identity);
  shell.box(c.co+(c.tr-c.tf)*.5,CAR_CL+c.hb+c.ch-.055,0,c.cl-c.tf-c.tr+.06,.07,(c.W-.2)*.86+.05,0xffffff);
  far.add(m.glass,identity,0x24343f);
  close.add(m.detail,identity);
  for(const b of [close,far]) {
    b.add(m.head,identity,0xd5dade);
    b.add(m.tail,identity,0x5a1010);
  }
  for(const x of c.wx) for(const side of [-1,1]) {
    const w=new T.Matrix4().makeRotationY(side<0?Math.PI:0).scale(new T.Vector3().setScalar(c.R));
    w.setPosition(x,c.R,side*(c.W/2-.12));
    close.add(WHEEL_LOW,w);
    far.add(tyre,w,0x17181a);
  }
  const entry={shell:shell.build(),far:far.build(),close:close.build()};
  shapes.set(type,entry);
  return entry;
}

export function parkingDisplay(cars) {
  const lod=new T.LOD(), close=new T.Group(), far=new GB();
  lod.name='Parked cars';
  const centre=new T.Vector3();
  for(const c of cars) {centre.x+=c.cx;centre.z+=c.cz;}
  centre.divideScalar(cars.length);
  lod.position.copy(centre);
  for(const {type,cx,cz,ang,paint} of cars) {
    const model=shape(type);
    const matrix=new T.Matrix4().makeRotationY(ang).setPosition(cx-centre.x,.03,cz-centre.z);
    if(!paints.has(paint)) {
      const material=MAT.car.clone();
      material.color.copy(col(paint));
      paints.set(paint,material);
    }
    for(const mesh of [new T.Mesh(CARGEO[type].body,paints.get(paint)),new T.Mesh(model.close,MAT.car)]) {
      mesh.matrixAutoUpdate=false;
      mesh.matrix.copy(matrix);
      mesh.castShadow=mesh.receiveShadow=true;
      close.add(mesh);
    }
    far.add(model.shell,matrix,col(paint));
    far.add(model.far,matrix);
  }
  const distant=new T.Mesh(far.build(),MAT.car);
  distant.castShadow=distant.receiveShadow=true;
  lod.addLevel(close,0);
  lod.addLevel(distant,mobile?52:76);
  scene.add(lod);
}
