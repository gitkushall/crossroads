import { mobile } from '../core/quality.js';
import { RING, OUTER, QUAY, localDistance, LOCAL_SIDE, streets } from '../../shared/island.js';
import { WET, sun } from './environment.js';
import { ironwork } from './ironwork.js';
import * as T from 'three';
import { HALF, PI, SIDE, pick, rnd, rot } from '../../shared/layout.js';
import { HOME, post, postsNear, WALLS, PARKED } from '../../shared/solids.js';
import { shops } from '../../shared/state.js';
import { GB, M, Q, S, UP, col, grain, tex } from '../core/build.js';
import { ANISO, scene, camera } from '../core/renderer.js';
import { vcMat, LOT_MATS, addMesh } from './materials.js';

// The rear camera shares the geometry but has a much narrower field of view.
// Cache each camera's instance list so mirror updates never invalidate the main view.
export const canopies=[];
const forest=[], rearForest=[], view=new T.Frustum(), clip=new T.Matrix4(), centre=new T.Vector3();
const forward=new T.Vector3();
function cache() {
  return {prior:new T.Vector3(),x:Infinity,y:Infinity,z:Infinity};
}
const main=cache(), rear=cache();
export function cullTrees() {
  updateInstances(camera,forest,main);
}
export function mirrorTrees(cam) {
  if(cam && !rearForest.length) {
    for(const {items,meshes} of forest) {
      const copies=meshes.map(mesh=>{
        const copy=mesh.clone();
        copy.castShadow=false;
        scene.add(copy);
        return copy;
      });
      rearForest.push({items,meshes:copies});
    }
  }
  for(const batch of forest) for(const mesh of batch.meshes) mesh.visible=!cam;
  for(const batch of rearForest) for(const mesh of batch.meshes) mesh.visible=!!cam;
  if(cam) updateInstances(cam,rearForest,rear);
}
function updateInstances(cam,batches,last) {
  const {x,y,z}=cam.position,range=Math.min(cam.far,scene.fog.far);
  const wet=last===main && !mobile && WET.uWet.value>=.02;
  // Allow for long shadows near sunrise, even with a stationary viewer.
  const shadowReach=last===rear?0:Math.min(160,14*sun.position.distanceTo(sun.target.position)/
    Math.max(1,sun.position.y-sun.target.position.y));
  cam.getWorldDirection(forward);
  const {aspect,fov}=cam;
  if(Math.abs(shadowReach-last.shadowReach)<3 && Math.abs(y-last.y)<3 &&
    Math.abs(x-last.x)+Math.abs(z-last.z)<4 && Math.abs(range-last.range)<8 &&
    wet===last.wet && last.aspect===aspect && last.fov===fov && last.prior.dot(forward)>.9995) return;
  Object.assign(last,{x,y,z,range,shadowReach,aspect,fov,wet});
  last.prior.copy(forward);
  view.setFromProjectionMatrix(clip.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
  const limit=(range+Math.max(35,shadowReach))**2;
  for(const {items,meshes} of batches) {
    let n=0;
    for(const item of items) {
      const d2=(item.x-x)**2+(item.z-z)**2;
      if(d2>limit) continue;
      const margin=18+Math.sqrt(d2+(y-5)**2)*.035+shadowReach;
      centre.set(item.x,5,item.z);
      if(view.planes.some(plane=>plane.distanceToPoint(centre)<-margin)) {
        if(!wet) continue;
        centre.y=-5;
        if(view.planes.some(plane=>plane.distanceToPoint(centre)<-margin)) continue;
      }
      for(const mesh of meshes) mesh.setMatrixAt(n,item.matrix);
      meshes[1].setColorAt(n++,item.tint);
    }
    for(const mesh of meshes) {
      mesh.count=n;mesh.instanceMatrix.needsUpdate=true;
    }
    meshes[1].instanceColor.needsUpdate=true;
  }
}

// Layered sprays of leaves. Transparent gaps also cut out the shadow.
function foliageMap() {
  const map = tex(512, 512, g => {
    g.lineCap = 'round';
    function twig(x, y, angle, length, width) {
      const X = x + length * Math.sin(angle), Y = y - length * Math.cos(angle);
      g.strokeStyle = '#7a6542'; g.lineWidth = width;
      g.beginPath(); g.moveTo(x,y); g.lineTo(X,Y); g.stroke();
      if (width > 2) {
        for (let i = 0; i < 7; i++) {
          const t = .15 + i * .137;
          twig(x+(X-x)*t, y+(Y-y)*t, angle + (i%2 ? 1 : -1)*rnd(.4,1.25),
            length * rnd(.35,.52) * (1.25-.55*t), width*.48);
        }
      } else {
        for (let i = 0; i < 10; i++) {
          const t = rnd(.1,1.1), light = rnd(48,84);
          g.save(); g.translate(x+(X-x)*t,y+(Y-y)*t);
          g.rotate(angle + rnd(-1.65,1.65)); g.scale(rnd(.5,1.15),rnd(.6,1.2));
          g.fillStyle = 'hsl('+rnd(64,100)+',42%,'+light+'%)';
          g.beginPath(); g.moveTo(0,0); g.quadraticCurveTo(-19,-17,0,-38);
          g.quadraticCurveTo(18,-20,0,0); g.fill();
          g.strokeStyle = 'rgba(255,255,205,.3)'; g.lineWidth = 1;
          g.beginPath(); g.moveTo(0,0); g.lineTo(0,-30); g.stroke(); g.restore();
        }
      }
    }
    for (const a of [-.74,0,.74]) twig(256,478,a,270,6);
  });
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping;
  map.anisotropy = Math.min(4, ANISO);
  return map;
}

export function buildTrees() {
  const bark = tex(256,512,g => {
    g.fillStyle = '#706357'; g.fillRect(0,0,256,512);
    for (let i=0; i<2000; i++) {
      const x=rnd(0,256), y=rnd(-90,512);
      g.strokeStyle = Math.random()<.5 ? 'rgba(32,25,18,.28)' : 'rgba(202,187,153,.25)';
      g.lineWidth=rnd(.4,3); g.beginPath(); g.moveTo(x,y);
      g.lineTo(x+rnd(-3,3),y+22); g.lineTo(x+rnd(-4,4),y+rnd(32,88)); g.stroke();
    }
    grain(g,256,512,32);
  });
  const woodMat = vcMat({map:bark}), leaves = vcMat({
    map:foliageMap(), side:T.DoubleSide, alphaTest:.33, roughness:1
  });
  // Matching wind on the visible canopy and the shadow pass. Each branch
  // sways more at its tips and stays anchored at the trunk.
  const canopyDepth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:leaves.map,alphaTest:leaves.alphaTest,side:T.DoubleSide});
  leaves.onBeforeCompile=canopyDepth.onBeforeCompile=shader=>{
    shader.uniforms.breezeTime=WET.uTime; shader.uniforms.windRain=WET.uWet;
    shader.vertexShader='uniform float breezeTime,windRain;\n'+shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vec3 treeP=(instanceMatrix*vec4(position,1.)).xyz;
      float gust=sin(.92*breezeTime+dot(treeP.xz,vec2(.27,.19)));
      float wave=sin(breezeTime*2.67+treeP.y*2.2+treeP.z);
      float amount=smoothstep(1.7,6.,treeP.y)*(.032+.068*windRain);
      vec2 wind=amount*vec2(gust+.27*wave,.43*wave);
      transformed.xz+=vec2(dot(wind,instanceMatrix[0].xz),dot(wind,instanceMatrix[2].xz));
    `);
  };
  const stem = new T.CylinderGeometry(.57,1,1,mobile ? 5 : 8,1,true).toNonIndexed();
  const spray = new T.PlaneGeometry(1,1).translate(0,.44,0).toNonIndexed();
  const variants = Array.from({length:9}, () => []);
  function model(i) {
    const wood = new GB(), crown = new GB();
    const breadth = [1,.79,1.13][i%3], height = [1,1.26,.92][i%3];
    function limb(a,b,r) {
      const dir = b.clone().sub(a), mid = a.clone().lerp(b,.5);
      Q.setFromUnitVectors(UP,dir.clone().normalize());
      wood.add(stem,M.compose(mid,Q,S.set(r,dir.length()+.045,r)),0xffffff);
    }
    const foot = new T.Vector3(), base = new T.Vector3(.015,.42,0);
    const fork = new T.Vector3(rnd(-.17,.17),2.25,rnd(-.17,.17));
    limb(foot,base,.33); limb(base,fork,.205);
    let start = fork;
    for (let j=0;j<11;j++) {
      const t=j/10, a=j*2.4+rnd(-.3,.3), radius=breadth*(1.65-.99*t)*rnd(.8,1.16);
      const joint = new T.Vector3(.16*Math.cos(t*4),2.55+height*t*2.75,.14*Math.sin(t*5));
      limb(start,joint,.14-.09*t);
      const elbow = start.clone().add(new T.Vector3(radius*.55*Math.cos(a),rnd(.45,.85),radius*.55*Math.sin(a)));
      limb(start,elbow,.092-.046*t);
      start=joint;
      for (const side of [-1,1]) {
        const h=a+side*rnd(.36,.93);
        const tip=elbow.clone().add(new T.Vector3(radius*.62*Math.cos(h),rnd(.5,1.03),radius*.62*Math.sin(h)));
        limb(elbow,tip,.046-.019*t);
        for (let k=0;k<8;k++) {
          const yaw=k*2.4+h, tilt=rnd(.22,1.95), size=rnd(.95,1.6);
          const origin=tip.clone().lerp(elbow,rnd(0,.46));
          const light=(.43+.46*t+.22*Math.cos(tilt))*rnd(.84,1.14);
          const tint=col(0x9fca75).multiplyScalar(light);
          const width=size*rnd(.82,1.24), roll=rnd(-.38,.38);
          if(mobile && k%2) continue;
          const scale=mobile ? 1.21 : 1;
          crown.put(spray,origin.x,origin.y,origin.z,yaw,width*scale,size*scale,1,tint,tilt,roll);
        }
      }
    }
    return [wood.build(),crown.build()];
  }
  function tree(x,z,s) {
    const matrix = new T.Matrix4().makeRotationY(rnd(0,PI*2));
    matrix.scale(new T.Vector3(s,s*rnd(.94,1.08),s)).setPosition(x,0,z);
    pick(variants).push({matrix,x,z,s,tint:col(pick([0xe2f5d6,0xfff6c3,0xc2e2ce,0xf5ffdc,0xcaddaa]))});
  }
  function plant() {
    // Plant the wider pockets left by the curves, keeping access to the
    // shops and parking bays open. Small lawns follow the street tangent.
    const lawns=new GB(), existing=variants.flat();
    for(const {at,len} of streets) for(const side of [-1,1]) {
      for(let d=side>0?24:34;d<len-22;d+=rnd(15,23)) {
        const {x,z,h}=at(d,side*(LOCAL_SIDE+3.6));
        if(Math.hypot(x-HOME.x,z-HOME.z)<10 ||
          WALLS.some(([a,b,c,e])=>x>a-4 && x<c+4 && z>b-4 && z<e+4) ||
          shops.some(o=>Math.hypot(o.x-x,o.z-z)<7) ||
          PARKED.some(o=>Math.hypot(o.cx-x,o.cz-z)<6) ||
          postsNear(x,z).some(o=>Math.hypot(o.x-x,o.z-z)<4) ||
          existing.some(o=>Math.hypot(o.x-x,o.z-z)<6)) continue;
        tree(x,z,rnd(.81,1.1));
        const corners=[[-3,-1.9],[-3,1.9],[3,1.9],[3,-1.9]];
        const pts=corners.map(([a,b])=>[x+a*Math.cos(h)-b*Math.sin(h),.039,z+a*Math.sin(h)+b*Math.cos(h)]);
        lawns.quad(...pts,corners.map(([a,b])=>[a/4,b/4]),0xffffff);
      }
    }
    if(lawns.p.length) addMesh(lawns.build(),LOT_MATS.grass,false,true);
    const planted=[];
    variants.forEach((all,i) => {
      const items = all.filter(o => localDistance(o.x,o.z)>=LOCAL_SIDE && !(Math.abs(o.z - HOME.z) < 3.6 && o.x > HALF && o.x < HOME.x + 8) && !shops.some(h => { // keep shop doorways clear
        const dx=o.x-h.x, dz=o.z-h.z, out=dx*h.nx+dz*h.nz, side=Math.abs(dx*h.nz-dz*h.nx);
        return out>-.5 && out<6 && side<1.3;
      }));
      planted.push(...items);
      for(const {x,z,s} of items) canopies.push({x,z,s});
      items.forEach(o => post(o.x,o.z,.29*o.s));
      if (!items.length) return;
      const meshes=[];forest.push({items,meshes});
      model(i).forEach((geo,part) => {
        const mesh=new T.InstancedMesh(geo,part ? leaves : woodMat,items.length);
        items.forEach(({matrix,tint},n) => {
          mesh.setMatrixAt(n,matrix);
          if (part) mesh.setColorAt(n,tint);
        });
        if(part) mesh.customDepthMaterial=canopyDepth;
        mesh.castShadow=mesh.receiveShadow=true;
        mesh.frustumCulled=false; // instances span the city; the default test only checks the origin
        meshes.push(mesh);scene.add(mesh);
      });
    });
    ironwork(planted);
  }
  for (let k = 0; k < 4; k++) for (const sx of [-1, 1]) for (let d = 26; d < QUAY-17; d += rnd(9, 15) * (d > 150 ? 1.5 : 1)) {
    if (Math.abs(d-OUTER)<22 || Math.abs(d-RING)<22 || Math.abs((d - 34) % 32) < 3 || Math.abs((d - 34) % 32) > 29) continue;
    const [x, z] = rot(k, sx * (SIDE - .9), d); tree(x, z, rnd(.8, 1.1));
  }
  return { plant, tree };
}
