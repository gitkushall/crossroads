import { camera } from '../core/renderer.js';

// Distant figures reuse their full mesh's skin weights, clothing and movement.
// Store a second set of triangles in the same buffer so zooms never upload new meshes.
export function prepareDistanceMesh(geometry) {
  const { position, skinIndex }=geometry.attributes;
  const remap=new Uint32Array(position.count), cells=new Map();
  for(let i=0;i<position.count;i++) {
    const x=Math.round(position.getX(i)*26), y=Math.round(position.getY(i)*26);
    const z=Math.round(position.getZ(i)*26);
    const key=skinIndex.getX(i)*262144+(y+4)*4096+(z+32)*64+x+32;
    if(!cells.has(key)) cells.set(key,i);
    remap[i]=cells.get(key);
  }
  const index=geometry.index.array, reduced=[];
  for(let i=0;i<index.length;i+=3) {
    const a=remap[index[i]],b=remap[index[i+1]],c=remap[index[i+2]];
    if(a!==b && b!==c && a!==c) reduced.push(a,b,c);
  }
  const both=new index.constructor(index.length+reduced.length);
  both.set(index); both.set(reduced,index.length);
  const attribute=geometry.index;
  attribute.array=both; attribute.count=both.length;
  geometry.userData.full=index.length;
  geometry.setDrawRange(0,index.length);
  // Allow for a swinging arm, a full stride or a fall outside the bind pose.
  geometry.boundingSphere.radius=2.12;
}

export function distanceDetail(mesh) {
  const g=mesh.geometry, n=g.userData.full;
  const distance=mesh.position.distanceTo(camera.position);
  const screenSize=mesh.scale.y*camera.projectionMatrix.elements[5]/Math.max(distance,1);
  const far=screenSize<(g.drawRange.start===0 ? .042 : .053);
  g.setDrawRange(far?n:0,far?g.index.count-n:n);
  mesh.frustumCulled=true;
}
