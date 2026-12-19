import { circuits } from './circuits.js';

// Distances are metres along the same centreline used by the road markings,
// map and collision checks. Gates are immutable; progress belongs to one run.
const [inner,coast,,chapel]=circuits;
const gate=(s,label,side=0,width=14,depth=0)=>({s,label,side,width,depth});
export const challenges=[
  {id:'speed',name:'Speed trap',course:coast,seconds:18,cash:15,
    brief:'Cross the speed camera at 100 km/h or faster.',
    gates:[gate(222,'100 km/h')]},
  {id:'stop',name:'Box stop',course:coast,seconds:25,cash:25,
    brief:'Reach 80 km/h, then stop inside the orange box for one second.',
    gates:[gate(194,'STOP',0,11,34)]},
  {id:'slalom',name:'Slalom',course:coast,seconds:32,cash:35,
    brief:'Weave through 5 of the 6 gates. Start on the left and alternate sides.',
    gates:Array.from({length:6},(_,i)=>gate(38+46*i,String(i+1),i%2?3.4:-3.4,6))},
  {id:'pass',name:'Clean passes',course:coast,seconds:50,cash:40,
    brief:'Overtake 5 different vehicles without touching them. Stay on the road.',
    traffic:[-1,1,0,1,-1,0,-1,1,0],gates:[]},
  {id:'slide',name:'Sideways',course:inner,seconds:75,cash:45,
    brief:'Slide for 12 m in total. Steer at speed, tap the handbrake and countersteer.',
    gates:[]},
  {id:'express',name:'Last post',course:chapel,seconds:26,cash:60,
    brief:'Deliver to 5 gates before time runs out. Each delivery adds 20 seconds.',
    gates:[204,356,538,752,1036].map((s,i)=>gate(s,'DROP 0'+(i+1),0,i===1?9:14))}
];

export function briefFor(spec,type) {
  return type==='bike'?spec.brief.replace('handbrake','rear brake'):spec.brief;
}

export function objective(spec) {
  return {spec,limit:spec.seconds,next:0,score:0,hold:0,peak:0,flash:'',until:0,won:false};
}
function finish(r,won,reason) {
  r.complete=true;
  r.challenge.won=won;
  r.challenge.reason=reason;
}
function flash(r,text) {
  r.challenge.flash=text;
  r.challenge.until=r.elapsed+1.25;
}
function traffic(r,valid) {
  const {challenge:q,me}=r;
  for(const o of r.field) {
    if(o.player || o.passed) continue;
    const gap=me.s-o.s, clearance=(me.car.L+o.car.L)/2;
    if(gap < -clearance) {o.clean=valid;continue;}
    if(!valid || (gap<=clearance && Math.abs(me.side-o.side)<(me.car.W+o.car.W)/2+.05))
      o.clean=false;
    if(gap<clearance) continue;
    o.passed=true;
    if(o.clean) {q.score++;flash(r,'Clean pass  +1');}
    else flash(r,'Pass missed');
  }
  if(q.score>=5) finish(r,true,'Five clean overtakes');
  else if(r.field.filter(o=>!o.player && !o.passed).length+q.score<5)
    finish(r,false,'Too few cars left to pass');
}

export function advance(r,dt,previous,hit) {
  const {me,challenge:q,elapsed}=r, {id,gates}=q.spec, c=me.car;
  if(elapsed>q.limit+1e-7) {
    r.elapsed=q.limit;
    return finish(r,false,'Time ran out');
  }
  const valid=!!hit && !r.wrong && Math.abs(me.side)<=7.4;
  const speed=c.v*3.6, gate=gates[q.next];
  if(id==='pass') return traffic(r,valid && !hit.collided);
  if(id==='slide') {
    const lateral=Math.abs(c.vz*Math.cos(c.h)-c.vx*Math.sin(c.h));
    // Count road travelled with a real slip angle. Spinning, reversing and
    // pressing the handbrake in a straight line earn nothing.
    q.sliding=valid && !hit.collided && c.v>6 && lateral>c.v*.16 && lateral<c.v &&
      me.s>previous && Math.cos(c.h-hit.h)>.45;
    if(q.sliding) q.score+=Math.hypot(c.v,lateral)*dt;
    if(q.score>=12) finish(r,true,'12 m of controlled sliding');
    return;
  }
  if(id==='stop') {
    if(valid) q.peak=Math.max(q.peak,speed);
    if(me.s>gate.s+gate.depth) return finish(r,false,'You overshot the box');
    q.inBox=valid && me.s>=gate.s+c.L/2 && me.s<=gate.s+gate.depth-c.L/2 &&
      Math.abs(me.side)<=(gate.width-c.W)/2;
    q.hold=q.inBox && q.peak>=80 && Math.hypot(c.vx,c.vz)<.45 ? q.hold+dt : 0;
    if(q.hold>=1) finish(r,true,'Stopped inside the box');
    return;
  }
  if(!gate || previous>=gate.s || me.s<gate.s) return;
  const through=valid && c.v>0 && Math.abs(me.side-gate.side)<=(gate.width-c.W)/2;
  q.next++;
  if(id==='speed') {
    const met=through && speed>=100;
    return finish(r,met,through?Math.floor(speed)+' km/h at the camera':'Outside the speed gate');
  }
  if(through) q.score++;
  if(id==='slalom') {
    flash(r,through?'Gate cleared':'Missed gate');
    if(q.next-q.score>1) finish(r,false,'You missed two gates');
    else if(q.score===5) finish(r,true,'Five gates cleared');
  } else if(!through) finish(r,false,'Missed delivery '+q.next);
  else if(q.next===gates.length) finish(r,true,'All five deliveries made');
  else {q.limit+=20;flash(r,'Delivered  +20 s');}
}

// Used by the HUD and pause card, independent of frame rate.
export function progress(r) {
  const q=r.challenge, speed=Math.max(0,Math.floor(r.me.car.v*3.6));
  switch(q.spec.id) {
    case 'speed':return [speed+' / 100 km/h',speed/100];
    case 'stop':return q.peak<80?[Math.floor(q.peak)+' / 80 km/h',q.peak/160]:
      [q.inBox?'Hold '+q.hold.toFixed(1)+' / 1 s':'Stop in box',.5+q.hold/2];
    case 'slide':return [Math.min(12,q.score).toFixed(1)+' / 12 m',q.score/12];
    default:return [q.score+' / 5',q.score/5];
  }
}
