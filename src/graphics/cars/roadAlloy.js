// Close-up version of the showroom wheels. Only the player's four corners
// need this detail. Keep the brake caliper on the steering knuckle.
import * as T from 'three';
import { GB, UBOX } from '../core/build.js';

export function roadAlloy() {
  const fixed=new GB(), spinning=new GB();
  const profile=(b,points,color)=>b.add(new T.LatheGeometry(
    points.map(([r,z])=>new T.Vector2(r,z)),40).rotateX(Math.PI/2),new T.Matrix4(),color);
  // Axisymmetric tyre and tread grooves don't need a spinning transform.
  profile(fixed,[[.72,-.3],[.89,-.31],[.982,-.26],[1,-.2],[1,-.12],[.98,-.105],
    [1,-.09],[1,-.015],[.976,0],[1,.015],[1,.09],[.98,.105],[1,.12],[1,.2],
    [.982,.26],[.915,.31],[.83,.33],[.74,.31],[.72,-.3]],0x202126);
  profile(fixed,[[.81,.329],[.817,.336],[.83,.331],[.83,.329]],0x36373b);
  const disc=(g,r,z,w,c,n=32)=>g.put(new T.CylinderGeometry(r,r,w,n),0,0,z,0,1,1,1,c,Math.PI/2);
  disc(fixed,.75,-.26,.035,0x141519);
  disc(fixed,.63,.08,.06,0x82848b);
  disc(fixed,.32,.12,.065,0x34363d);
  fixed.box(-.51,0,.147,.17,.4,.13,0xbe231a);
  fixed.box(-.51,0,.21,.126,.33,.031,0xe33125);
  profile(spinning,[[.72,-.31],[.754,-.31],[.754,.307],[.733,.33],[.71,.308],[.72,-.31]],0xdce0e5);
  disc(spinning,.19,.23,.14,0xbac1ca);
  disc(spinning,.11,.303,.025,0x242631);
  const bolt=new T.CylinderGeometry(.024,.024,.025,6),hole=new T.CircleGeometry(.02,5);
  for(let i=0;i<5;i++) {
    const a=i*2*Math.PI/5;
    spinning.put(bolt,.15*Math.sin(a),.15*Math.cos(a),.303,0,1,1,1,0x363940,Math.PI/2);
    for(const s of [-1,1]) {
      const t=a+s*.147;
      spinning.put(UBOX,.434*Math.sin(t),.434*Math.cos(t),.266,0,.065,.583,.054,0xe7e9ef,.075,-a-s*.246);
    }
    for(let j=0;j<4;j++) {
      const t=a+j*Math.PI/10;
      spinning.put(hole,.546*Math.sin(t),.546*Math.cos(t),.114,0,1,1,1,0x22232a);
    }
  }
  return [fixed.build(),spinning.build()];
}
