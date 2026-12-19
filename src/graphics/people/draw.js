import * as T from 'three';
import { HAND, poseHand } from './hands.js';
import { seatPose } from './sitting.js';
import { ridePose, takeOffHelmet } from './riding.js';
import { runArm, runHeight, runLeg } from './run.js';
import { distanceDetail } from './distance.js';
import { walkingSurface } from '../../shared/ground.js';
import { PI, clamp, smooth01 } from '../../shared/layout.js';
import { peds, sky3, state } from '../../shared/state.js';
import { cabinOf } from '../../shared/cabinSpots.js';
import { VT } from '../../shared/vehicles.js';
import { occupiedTrim } from '../cars/trim.js';

const rims=new Map(), rimMat=new T.MeshStandardMaterial({color:0x17181a,roughness:.6});
function rimOf(type) { // traffic cars have no steering wheel inside: they get one with their driver
  if(!rims.has(type)) { const {wheel:w,ez}=cabinOf(type); rims.set(type,new T.TorusGeometry(w.r,.013,8,28).rotateY(Math.PI/2).rotateZ(w.tilt).translate(w.a,w.y,ez)); }
  return new T.Mesh(rims.get(type),rimMat);
}
const emptied=new Map(); // cars whose built-in driver is hidden while a real one leans out of the window
function swapDriver() {
  const now=new Set(state.shouters.map(p=>p.seat.car));
  for(const c of now) if(!emptied.has(c) && c.m) { const det=c.m.grp.children[1], ext=det.userData.exterior; if(!ext || det.geometry!==ext.trim) continue; det.geometry=occupiedTrim(c.type,VT[c.type],null,ext.bare); const rim=rimOf(c.type); c.m.grp.add(rim); emptied.set(c,rim); }
  for(const [c,rim] of emptied) if(!now.has(c)) { rim.removeFromParent(); const det=c.m && c.m.grp.children[1]; if(det && det.userData.exterior) det.geometry=det.userData.exterior.trim; emptied.delete(c); }
}

const stepping={x:0,y:0,pitch:0};
export function drawPeds() {
  if(state.shouters.length||emptied.size) swapDriver();
  const extra=state.shouters.length||state.rider; // the player in their seat, and drivers leaning out to shout
  for(const p of extra?[...peds,...(state.rider?[state.rider]:[]),...state.shouters]:peds) {
    if(p.seat && p.seat.car.driverHidden) { p.m.grp.visible=false; continue; } // we are looking through their eyes
    if(p===state.rider) p.m.grp.visible=true;
    const {grp,B}=p.m, amp=p.motion, idle=1-amp, t=state.blinkT+p.seed;
    B[14].scale.y=.04+.96*smooth01(0,.09,Math.abs(p.blinkIn));
    grp.position.set(p.x,walkingSurface(p),p.z); grp.rotation.y=-p.h;
    const lying=p.fallen?p.fallen*p.fallen*(3-2*p.fallen):0; grp.rotation.order='YXZ'; grp.rotation.x=0; grp.rotation.z=1.5*lying; grp.position.y+=.14*lying; // knocked over
    distanceDetail(grp);
    const sample=p.phase*16/PI, frame=Math.floor(sample), k=sample-frame;
    const row=p.cycle[frame], next=p.cycle[(frame+1)%32];
    const g=i=>row[i]+(next[i]-row[i])*k;
    const stride=(p.step || p.stride)*amp, energy=stride/.65;
    const shift=Math.sin(t*.87+.33*Math.sin(t*.44));
    const yaw=g(2)*energy, roll=g(3)*amp*p.roll*.65;
    const sway=g(1)*amp*p.roll+.025*shift*idle;
    const breathing=.006*Math.sin(t*1.95)+.003*Math.cos(t*1.36);
    const pelvis=B[1], chest=B[2], head=B[3], run=p.run||0, beat=Math.cos(p.phase-.86*2*PI); // beat: 1 when the left knee is forward
    pelvis.position.z=sway;
    pelvis.rotation.set(roll*(1-run)+.015*idle*shift,yaw*(1-run)-.13*beat*run,-.05*run,'YXZ');
    // Fit both legs to the ankle tracks. The lower of the two reach limits
    // keeps a planted heel on the pavement when a longer stride needs more room.
    let height=.946-.027*energy+g(0)*energy; if(run) height+=(runHeight(p.phase/(2*PI))-height)*run;
    for(let side=0;side<2;side++) {
      const sign=side?1:-1, j=7+side*7, leg=p.legs[side];
      const phase=(p.phase/(2*PI)+.5*side)%1;
      const contact=1-smooth01(.39,.60,phase);
      const foot=clamp(g(j+5)+.29,-1.06,.36);
      const pitch=amp*foot*(1-.85*smooth01(.09,.18,phase)*contact);
      const heel=Math.max(0,.081*Math.sin(pitch),-.169*Math.sin(pitch))+.078*Math.cos(pitch);
      const swing=smooth01(.55,.7,phase)*(1-smooth01(.89,1,phase));
      const ankle=heel+amp*swing*clamp(.8+g(j+4)-Math.max(0,heel-.078),.008,.105);
      // Flatten stance speed to match the simulated ground speed between contacts.
      const plant=smooth01(.02,.13,phase)*(1-smooth01(.43,.56,phase));
      const travel=g(j+3)*(1-plant)+(.56-2*phase)*plant;
      const x=travel*stride-sign*idle*p.rest-sign*.095*Math.sin(yaw);
      const z=(g(j+6)-sign*p.stance)*amp-idle*sway;
      const rise = (walkingSurface(p,x+.05,z+sign*.095)-grp.position.y)/p.size;
      leg.x=x; leg.z=z; leg.pitch=pitch; leg.y=ankle+rise+.03+sign*.095*Math.sin(roll);
      if(run>0) {
        runLeg(phase,p.step,stepping);
        leg.x+=(stepping.x-x)*run; leg.z+=(-sign*.052-z)*run; leg.pitch+=(stepping.pitch-pitch)*run;
        leg.y+=(stepping.y+rise+.03-leg.y)*run;
      }
      height=Math.min(height,leg.y+Math.sqrt(Math.max(.1,.839*.839-leg.x*leg.x-leg.z*leg.z)));
    }
    pelvis.position.y=height;
    for(let side=0;side<2;side++) {
      const sign=side?1:-1, j=7+side*7, thigh=4+side*3, arm=10+side*2;
      const {x,z,pitch,y}=p.legs[side], drop=height-y;
      const bend=Math.acos(clamp(Math.hypot(x,drop,z)/.84,.02,1));
      const hip=Math.atan2(x,drop)+bend;
      B[thigh].rotation.set(-Math.atan2(z,drop)-pelvis.rotation.x,-pelvis.rotation.y,hip-pelvis.rotation.z,'YXZ');
      B[thigh+1].rotation.z=-2*bend;
      B[thigh+2].rotation.set(Math.atan2(z,drop),-sign*p.outTurn,pitch+2*bend-hip,'ZXY');
      const swing=g(j)*p.armSwing;
      const elbow=clamp(g(j+1),.11,1.15), jog=run?runArm((p.phase/(2*PI)+.5*side)%1):null;
      B[arm].rotation.set(-sign*(.106+g(j+2)*.51*amp+idle*.017*shift),
        -sign*(.12+.06*Math.cos(p.phase)),idle*(-.12+breathing*2)+amp*(swing-.035)+p.lean,'ZXY');
      B[arm+1].rotation.z=.18*idle+amp*(.08+.7*elbow);
      if(run) {
        const r=B[arm].rotation;
        r.x+=(-sign*.13-r.x)*run; r.y+=(sign*(.42+.3*Math.max(0,jog.swing))-r.y)*run; r.z+=(jog.swing+.16-r.z)*run;
        B[arm+1].rotation.z+=(jog.elbow-B[arm+1].rotation.z)*run;
      }
    }
    let holding=null, held=0;
    if(p.umb) {
      p.umb.visible=!p.carry&&!p.wp[p.i].visit&&sky3.rain>.3&&run<.4&&!p.fallen;
      if(p.umb.visible) {
        B[12].rotation.set(-.04,.24,.02); B[13].rotation.z=2.02; holding='shaft'; held=1;
        p.umb.position.x=.4; p.umb.position.z=-.06; p.umb.rotation.z=.1; // the shaft passes through the fist
      }
    }
    if(p.phone) {
      const u=p.phoneLift*(1-run), a=B[12].rotation, steady=.03*Math.sin(t*1.1);
      a.x+=(-.1-a.x)*u; a.y+=(.5-a.y)*u; a.z+=(.42+steady*.5+.03*amp*Math.cos(p.phase)-a.z)*u;
      B[13].rotation.z+=(2.02+steady-B[13].rotation.z)*u; holding='phone'; held=Math.max(u,.0);
      if(held<1) { poseHand(B,HAND.R,1,{phone:held,grip:(1-held)*.35}); holding=null; held=-1; }
    }
    if(p.wp[p.i].checkout && p.wp[p.i].checkout.customer===p) {
      const exchange=.5+.5*Math.cos(2.36*t);
      B[10].rotation.z=.33+.3*exchange;
      B[11].rotation.z=.97+.31*exchange;
      B[10].rotation.x=.11;
      B[10].rotation.y=-.25;
    }
    if(p.carry) {
      B[12].rotation.z=B[12].rotation.z*.33-.047;
      B[13].rotation.z=.115+run*1.1; B[12].rotation.x=-.13; B[12].rotation.y=0; holding='grip'; held=1;
    }
    poseHand(B,HAND.L,-1,{run}); if(held>=0) poseHand(B,HAND.R,1,holding?{[holding]:held}:{run});
    // Occasional sleeve adjustment with a weight shift during a long wait.
    const wait=idle*(1-lying)*(1-p.phoneLift);
    const gesture=wait*smooth01(.83,.995,Math.sin(.61*t+p.seed));
    if(!p.phone && !p.carry && !p.umb?.visible && !p.wp[p.i].visit && !p.player) {
      const arm=p.seed%2<1 ? 10 : 12;
      B[arm].rotation.z+=gesture*.26;
      B[arm].rotation.x+=(arm===10?-1:1)*gesture*.09;
      B[arm+1].rotation.z+=gesture*(.76+.1*Math.sin(6*t));
    }
    chest.rotation.set((g(5)*amp-pelvis.rotation.x*.78)*(1-run)+(.055+.1*run)*p.turn,
      (g(4)*energy-yaw)*(1-run)+.36*beat*run-.16*p.turn+wait*.055*shift,-p.lean-(.045*energy+g(6)*amp)*(1-run)-.15*run+breathing*(1+run),'YXZ');
    head.rotation.set(-.035*p.glance-g(5)*amp*.6*(1-run),-p.glance-g(4)*energy*.77*(1-run)-.23*beat*run,
      .68*p.lean-.035+.15*run-.5*p.phoneLift*(1-run)+wait*.022*Math.sin(t*1.3)+.012*amp*Math.cos(2*p.phase)-breathing,'YXZ');
    if(p.seat?.car.type==='bike') ridePose(p); else { takeOffHelmet(p); if(p.seat) seatPose(p); }
  }
}
