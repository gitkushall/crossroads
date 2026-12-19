import * as T from 'three';
import { mobile } from './quality.js';
import { camera, scene } from './renderer.js';

// The large static batches use unindexed triangles in world coordinates.
// Share the vertex buffers and give each block a small index and true bounds.
// This lets Three cull independently for the sun, player and mirror cameras.
const blocks=[];
export function addStatic(geometry, material, cast=true, receive=true) {
  function place(g) {
    const mesh=new T.Mesh(g,material);
    mesh.castShadow=cast;
    mesh.receiveShadow=receive;
    mesh.matrixAutoUpdate=false;
    scene.add(mesh);
    return mesh;
  }
  const position=geometry.attributes.position;
  if(geometry.index || position.count<(mobile?60000:120000) || material.transparent ||
    !geometry.boundingSphere || geometry.boundingSphere.radius<90) return place(geometry);

  const size=mobile?96:168;
  const cells=new Map(), point=new T.Vector3();
  for(let i=0;i<position.count;i+=3) {
    const x=Math.floor(position.getX(i)/size), z=Math.floor(position.getZ(i)/size);
    const key=x+z*1024;
    let cell=cells.get(key);
    if(!cell) {
      cell={indices:[],bounds:new T.Box3()};
      cells.set(key,cell);
    }
    cell.indices.push(i,i+1,i+2);
    for(let j=i;j<i+3;j++) cell.bounds.expandByPoint(point.fromBufferAttribute(position,j));
  }
  for(const {indices,bounds} of cells.values()) {
    const g=new T.BufferGeometry();
    for(const [name,attribute] of Object.entries(geometry.attributes)) g.setAttribute(name,attribute);
    g.setIndex(indices);
    g.boundingBox=bounds;
    g.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
    blocks.push(place(g));
  }
}

export function limitDetail(cars,peds) {
  const eye=camera.position, far=scene.fog.far+12;
  // Keep the outer edges of wide views and objects casting into the
  // sunlight's shadow camera, even in dense fog.
  const depth=mobile?far:Math.max(260,far*Math.hypot(1,1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5]));
  for(const mesh of blocks) {
    const sphere=mesh.geometry.boundingSphere;
    mesh.visible=sphere.center.distanceToSquared(eye)<(depth+sphere.radius)**2;
  }
  if(!mobile) return;
  // Keep the silhouettes and contact shadows beyond the close shadow zone.
  // Short actors at a distance need not be submitted to the sun a second time.
  for(const c of cars) {
    const group=c.m.grp, d=group.position.distanceToSquared(eye);
    group.visible=d<far*far;
    group.children[0].castShadow=d<50*50;
    group.children[1].castShadow=d<28*28;
  }
  for(const p of peds) {
    const mesh=p.m.grp, d=mesh.position.distanceToSquared(eye);
    if(d>far*far) mesh.visible=false;
    mesh.castShadow=d<34*34;
  }
}
