import { PARKED, postsNear, wallsNear } from '../../shared/solids.js';
import { cars } from '../../shared/state.js';

// Final line-of-sight check for the on-foot camera, including the blended
// approach shot. Check from the subject outwards, even inside the first 80 cm.
export function clearDistance(at, eye, ignore) {
  const [x,y,z] = at;
  const length = Math.hypot(eye.x-x,eye.z-z);
  if (length<.01) return length;
  const dx=(eye.x-x)/length, dz=(eye.z-z)/length, slope=(eye.y-y)/length;
  let room=length;
  function box(a,b,u,v,w,d,roof) {
    // A smaller margin alongside a wall lets the player walk parallel to it.
    const pad = Math.min(.32,Math.max(0,Math.max(Math.abs(a)-w,Math.abs(b)-d)-.04));
    w+=pad; d+=pad;
    if (Math.abs(a)>w+room || Math.abs(b)>d+room) return;
    if (Math.abs(u)<1e-7 && Math.abs(a)>w || Math.abs(v)<1e-7 && Math.abs(b)>d) return;
    const nearX=Math.abs(u)<1e-7 ? -Infinity : (-(Math.sign(u)*w)-a)/u;
    const farX=Math.abs(u)<1e-7 ? Infinity : (Math.sign(u)*w-a)/u;
    const nearZ=Math.abs(v)<1e-7 ? -Infinity : (-(Math.sign(v)*d)-b)/v;
    const farZ=Math.abs(v)<1e-7 ? Infinity : (Math.sign(v)*d-b)/v;
    const near=Math.max(nearX,nearZ);
    if (near<0 || near>=room || near>Math.min(farX,farZ) || y+slope*near>roof) return;
    room=near;
  }
  // The wall index includes a 2 m margin around each cell.
  for (let i=0;i<=Math.ceil(length/3);i++) {
    const t=Math.min(length,i*3);
    for (const [a,b,c,d] of wallsNear(x+t*dx,z+t*dz)) {
      box(x-(a+c)/2,z-(b+d)/2,dx,dz,(c-a)/2,(d-b)/2,Infinity);
    }
  }
  for (const post of postsNear(x+dx*length/2,z+dz*length/2)) {
    const a=post.x-x,b=post.z-z,t=a*dx+b*dz;
    if (t<=0 || t>room+post.rad+.15) continue;
    const r=post.rad+.14, cut=r*r-(a*dz-b*dx)**2;
    if (cut>0) room=Math.min(room,Math.max(.05,t-Math.sqrt(cut)));
  }
  function vehicle(c,roof) {
    if (c===ignore || Math.abs(c.cx-x)>room+c.L || Math.abs(c.cz-z)>room+c.L) return;
    const co=Math.cos(c.h),si=Math.sin(c.h),a=x-c.cx,b=z-c.cz;
    box(a*co+b*si,b*co-a*si,dx*co+dz*si,dz*co-dx*si,c.L/2,c.W/2,roof);
  }
  for (const c of PARKED) vehicle(c,2.25);
  for (const c of cars) {
    if (c.type!=='bike') vehicle(c,(c.y||0)+(c.type==='bus'||c.type==='truck'?3.7:c.type==='van'?2.4:1.85));
  }
  return room;
}

let lastPlayer, obstruction=0;
export function framePedestrian(camera, player, ride, view, dt) {
  if (!player || ride?.role!=='ped' || ride.inside || player.me.inShop || view.from!=='point') {
    lastPlayer=null;
    return;
  }
  const eye=camera.position, at=view.at;
  const dx=eye.x-at[0], dz=eye.z-at[2], length=Math.hypot(dx,dz);
  const room=clearDistance(at,eye,player.car.type==='bike'?player.car:null);
  // Pull in immediately. Ease back after passing a corner.
  obstruction=Math.max(length-room,lastPlayer===player ? obstruction*Math.exp(-dt*7) : 0);
  lastPlayer=player;
  if (length<.01 || (obstruction<.001 && (length>=2.15 || eye.y-at[1]>1.8))) return;
  const distance=Math.max(.025,length-obstruction);
  eye.x=at[0]+dx*distance/length;
  eye.z=at[2]+dz*distance/length;
  // Under shop awnings (2.5 m), look forward over the player's shoulder.
  const tight=Math.max(0,1-distance/2.15);
  const aim=.96*tight*tight;
  const shoulder=at[1]+1.1*Math.sin(tight*Math.PI/2);
  eye.y=Math.min(2.36+Math.max(0,distance-1.15)*2,Math.max(eye.y,shoulder));
  camera.lookAt(at[0]-dx/length*aim,at[1],at[2]-dz/length*aim);
}
