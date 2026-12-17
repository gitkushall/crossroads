import { walkingSurface } from '../../shared/ground.js';
import { PI, clamp, smooth01 } from '../../shared/layout.js';
import { peds, sky3, state } from '../../shared/state.js';

export function drawPeds() {
  for(const p of peds) {
    const {grp,B}=p.m, amp=p.motion, idle=1-amp, t=state.blinkT+p.seed;
    B[14].scale.y=.04+.96*smooth01(0,.09,Math.abs(p.blinkIn));
    grp.position.set(p.x,walkingSurface(p),p.z); grp.rotation.y=-p.h;
    const lying=p.fallen?p.fallen*p.fallen*(3-2*p.fallen):0; grp.rotation.order='YXZ'; grp.rotation.z=1.5*lying; grp.position.y+=.14*lying; // knocked over
    const sample=p.phase*16/PI, frame=Math.floor(sample), k=sample-frame;
    const row=p.cycle[frame], next=p.cycle[(frame+1)%32];
    const g=i=>row[i]+(next[i]-row[i])*k;
    const stride=(p.step || p.stride)*amp, energy=stride/.65;
    const shift=Math.sin(t*.87+.33*Math.sin(t*.44));
    const yaw=g(2)*energy, roll=g(3)*amp*p.roll*.65;
    const sway=g(1)*amp*p.roll+.025*shift*idle;
    const breathing=.006*Math.sin(t*1.95)+.003*Math.cos(t*1.36);
    const pelvis=B[1], chest=B[2], head=B[3];
    pelvis.position.z=sway;
    pelvis.rotation.set(roll+.015*idle*shift,yaw,0,'YXZ');
    // Fit both legs to the ankle tracks. The lower of the two reach limits
    // keeps a planted heel on the pavement when a longer stride needs more room.
    let height=.946-.027*energy+g(0)*energy;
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
      height=Math.min(height,leg.y+Math.sqrt(Math.max(.1,.839*.839-x*x-z*z)));
    }
    pelvis.position.y=height;
    for(let side=0;side<2;side++) {
      const sign=side?1:-1, j=7+side*7, thigh=4+side*3, arm=10+side*2;
      const {x,z,pitch,y}=p.legs[side], drop=height-y;
      const bend=Math.acos(clamp(Math.hypot(x,drop,z)/.84,.02,1));
      const hip=Math.atan2(x,drop)+bend;
      B[thigh].rotation.set(-Math.atan2(z,drop)-pelvis.rotation.x,-yaw,hip,'YXZ');
      B[thigh+1].rotation.z=-2*bend;
      B[thigh+2].rotation.set(Math.atan2(z,drop),-sign*p.outTurn,pitch+2*bend-hip,'ZXY');
      const swing=g(j)*p.armSwing;
      const elbow=clamp(g(j+1),.11,1.15);
      B[arm].rotation.set(-sign*(.106+g(j+2)*.51*amp+idle*.017*shift),
        -sign*(.12+.06*Math.cos(p.phase)),idle*(-.12+breathing*2)+amp*(swing-.035)+p.lean,'ZXY');
      B[arm+1].rotation.z=.18*idle+amp*(.08+.7*elbow);
    }
    if(p.umb) {
      p.umb.visible=!p.carry&&!p.wp[p.i].visit&&sky3.rain>.3;
      if(p.umb.visible) { B[12].rotation.set(.02,0,.35); B[13].rotation.z=1.75; }
    }
    if(p.phone) {
      const u=p.phoneLift;
      B[12].rotation.z+=(.54-B[12].rotation.z)*u;
      B[13].rotation.z+=(1.66-B[13].rotation.z)*u;
      B[12].rotation.x+=(-.06-B[12].rotation.x)*u;
      B[12].rotation.y+=(.42-B[12].rotation.y)*u;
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
      B[13].rotation.z=.115; B[12].rotation.x=-.21;
    }
    chest.rotation.set(g(5)*amp-pelvis.rotation.x*.78+.055*p.turn,
      g(4)*energy-yaw-.16*p.turn,-p.lean-.045*energy-g(6)*amp+breathing,'YXZ');
    head.rotation.set(-.035*p.glance-g(5)*amp*.6,-p.glance-g(4)*energy*.77,
      .68*p.lean-.035-.43*p.phoneLift+.012*amp*Math.cos(2*p.phase)-breathing,'YXZ');
  }
}
