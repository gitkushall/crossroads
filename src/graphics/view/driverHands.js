import * as T from 'three';
import { col, UP } from '../core/build.js';

// Sections in millimetres with two radii and a skin tone. Transport the
// cross-section along each bend so fingers stay smooth around the rim.
function skinBuilder() {
  const xyz=[], colours=[], indices=[];
  function sweep(rows,point,axis,n=14) {
    const centres=rows.map(([x,y,z])=>point(x,y,z));
    const u=axis.clone(),v=new T.Vector3(),p=new T.Vector3();
    for(let i=0;i<rows.length;i++) {
      const [,,,a,b,tint]=rows[i],colour=col(tint);
      const tangent=centres[Math.min(i+1,rows.length-1)].clone().sub(centres[Math.max(i-1,0)]).normalize();
      v.crossVectors(tangent,u).normalize();
      u.crossVectors(v,tangent);
      const base=xyz.length/3;
      for(let j=0;j<n;j++) {
        const angle=2*Math.PI*j/n;
        p.copy(centres[i]).addScaledVector(u,a*.001*Math.cos(angle)).addScaledVector(v,b*.001*Math.sin(angle));
        xyz.push(p.x,p.y,p.z);
        const shade=.95+.05*Math.cos(angle);
        colours.push(colour.r*shade,colour.g*shade,colour.b*shade);
        if(i) {
          const k=base+j,l=base+(j+1)%n;
          indices.push(k-n,l-n,k,k,l-n,l);
        }
      }
    }
  }
  function finish() {
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colours,3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }
  return {sweep,finish};
}

const skin=0xb57955,warm=0xb16a4b,crease=0x8b503b,light=0xc58a66;
let grips;
export function driverHands() {
  if(grips) return grips;
  grips=[-1,1].map(side=>{
    const {sweep,finish}=skinBuilder();
    const a=side*1.15, c=Math.cos(a),s=Math.sin(a);
    // Local axes are fore/aft, away from the hub and along the rim.
    const point=(x,r,k)=>new T.Vector3(x*.001,c*(r*.001)-side*s*k*.001,
      s*(r*.001)+side*c*k*.001);
    const outward=new T.Vector3(0,c,s),along=new T.Vector3(0,-side*s,side*c);
    sweep([
      [-28,11,-38,1,1,warm],[-29,11,-34,8,9,skin],[-30,10,-29,11,12,skin],
      [-32,10,-16,13,15,skin],[-33,10,0,15,16,skin],[-36,11,16,16,17,skin],
      [-42,13,30,19,18,skin],[-52,14,39,22,19,skin],[-61,13,47,20,19,skin],
      [-68,12,54,15,15,skin],[-72,12,57,2,2,skin]
    ],point,outward,22);
    for(let i=0;i<4;i++) {
      const k=[-31,-10,11,30][i], scale=[1,1.02,.95,.83][i];
      const curl=[0,2,1,-5][i], offset=i===3?-3:0;
      const rows=[
        [-43,12,4,3,skin],[-41,16,2,7.5,skin],[-34,22,1,10.4,warm],
        [-29,25,0,10.5,light],[-24,26,0,10,skin],
        [-18,27,0,9.7,skin],[-9,27,0,9,skin],[-3,27,0,9.5,light],
        [5,26,0,9.1,warm],[10,24,0,8.7,skin],[19,18,-1,8.5,skin],
        [23,12,-1,8.7,warm],[25,5,-1,8,skin],[24,-5-curl,-2,7.5,skin],
        [21,-11-curl,-3,6.6,warm],[18,-14-curl,-3,3.8,warm],[16,-15-curl,-3,.2,warm]
      ];
      sweep(rows.map(([x,y,z,r,t])=>[x+offset,y-.0025*k*k,k+z,r*scale,r*scale*.97,t]),point,along);
    }
    // Thumb pad, web and nail on the driver-facing side of the grip.
    sweep([
      [-45,8,35,5,5,skin],[-42,5,23,14,13,skin],[-39,1,12,15,13,skin],
      [-35,-5,0,15,13,skin],[-31,-12,-10,13,12,skin],[-27,-17,-17,12,11,warm],
      [-25,-19,-21,11,10,skin],[-23,-21,-29,10,9.5,light],
      [-20,-22,-37,9.5,9,skin],[-18,-22,-42,7,7,warm],[-17,-22,-45,.3,.3,warm]
    ],point,outward,18);
    sweep([[-34,-19,-25,.4,.2,crease],[-33.5,-20,-27,4,.8,0xc0816a],
      [-32,-21,-33,5.8,1.2,0xd79e86],[-30,-21,-38,5,1,0xdfae99],
      [-29,-21,-40,3,.6,0xe8beaa],[-28,-21,-41,.2,.1,warm]],point,outward,12);
    return {
      geometry:finish(),axis:along.multiplyScalar(side),
      centre:outward,wrist:point(-61,13,44)
    };
  });
  return grips;
}

// The sleeve uses a normalised elbow-to-wrist length. Staggered rings give
// it a folded cuff and fabric compression on the inside of the elbow.
let sleeve;
export function forearm() {
  if(sleeve) return sleeve;
  const pos=[],rgb=[],uv=[],idx=[],n=32;
  const rings=[
    [-.045,25,0x293948],[0,48,0x303f50],[.09,52,0x415367],[.17,50,0x46596c],
    [.28,46,0x35465a],[.32,48,0x485b70],[.38,45,0x415266],[.57,40,0x415266],
    [.66,38,0x354659],[.71,41,0x495b70],[.75,37,0x35465a],[.77,35,0x283749],
    [.775,36,0x263546],[.78,37,0x485c70],[.79,37,0x34465b],[.846,35,0x314358],
    [.851,35,0x607085],[.857,34,0x33455a],[.863,31,0x223043],[.863,22,0x141f2d],
    [.852,21,crease],[.868,25,0x975d41],[.89,24,skin],[.95,21,skin],
    [.973,21.5,skin],[.99,20,skin],[1.013,18,skin],[1.035,10,skin],[1.042,0,skin]
  ];
  rings.forEach(([y,r,colour],i)=>{
    const c=col(colour);
    for(let j=0;j<=n;j++) {
      const angle=j*2*Math.PI/n;
      const fold=y<.77?Math.sin(3*angle+y*9)*.035+Math.cos(5*angle-y*7)*.02:0;
      const rad=r*.001*(1+fold);
      pos.push(rad*Math.cos(angle),y+fold*.53,rad*.91*Math.sin(angle));
      // Wrap the woven texture along the sleeve, using a fixed light texel on skin.
      if(i<20) uv.push(4*j/n,6*y);
      else uv.push(2/128,1-2/128);
      const shade=y>=.775 && y<=.857 && j%2 ? .78 : 1;
      rgb.push(c.r*shade,c.g*shade,c.b*shade);
      const a=i*(n+1)+j;
      if(i && j<n) idx.push(a-n-1,a,a-n,a-n,a,a+1);
    }
  });
  sleeve=new T.BufferGeometry();
  sleeve.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  sleeve.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  sleeve.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  sleeve.setIndex(idx);
  sleeve.computeVertexNormals();
  return sleeve;
}

const wrist=new T.Vector3(),direction=new T.Vector3();
export function steerCabin(inner,steer,close=true) {
  // Ease towards the driver's reach at full lock. Both hands stay on the rim.
  const turn=1.12*Math.tanh(steer*4.5/1.12);
  inner.wheel.rotation.x=turn;
  if(!close) return;
  inner.tilt.updateMatrix();
  inner.wheel.updateMatrix();
  for(let i=0;i<2;i++){
    const arm=inner.arms[i], side=i===0?-1:1;
    const lift=-side*Math.sin(turn);
    // Roll about the local rim tangent, keeping the finger curl centred on
    // the leather while the raised wrist bends towards the forearm.
    const grip=inner.grips[i],hand=inner.hands[i];
    hand.quaternion.setFromAxisAngle(grip.axis,lift*(lift>0 ? .62 : .43));
    hand.updateMatrix();
    wrist.copy(grip.wrist).applyMatrix4(hand.matrix).applyMatrix4(inner.wheel.matrix).applyMatrix4(inner.tilt.matrix);
    arm.position.copy(inner.elbows[i]);
    arm.position.y+=lift*(lift>0 ? .1 : .027);
    arm.position.x+=.074*lift;
    arm.position.z-=side*(lift>0 ? .055 : .016)*(1-Math.cos(turn));
    const sleeve=inner.sleeves[i];
    direction.copy(arm.position).sub(sleeve.position);
    sleeve.scale.y=direction.length();
    sleeve.quaternion.setFromUnitVectors(UP,direction.normalize());
    direction.copy(wrist).sub(arm.position);
    arm.scale.y=direction.length();
    arm.quaternion.setFromUnitVectors(UP,direction.normalize());
  }
}
