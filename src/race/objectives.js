export function objective(spec) {
  return {spec,limit:spec.seconds,next:0,score:0,hold:0,peak:0,flash:'',until:0,won:false,
    faults:0,missed:0,combo:1,chain:0,lastSlide:-10,furthest:-5,sliding:false};
}
function finish(r,won,reason) {
  const q=r.challenge;
  r.complete=true;
  q.won=won;
  q.reason=reason;
  if(won) q.medal=!q.faults && r.elapsed<=q.spec.gold?3:r.elapsed<=q.spec.silver?2:1;
}
function flash(r,text) {
  r.challenge.flash=text;
  r.challenge.until=r.elapsed+1.4;
}
export function breakChain(q) {
  q.combo=1;
  q.chain=0;
  q.lastSlide=-10;
  q.sliding=false;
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
    if(q.score>=q.spec.target) continue;
    if(o.clean) {q.score++;flash(r,'Clean pass  +1');}
    else {q.faults++;flash(r,'Pass missed');}
  }
  if(q.score+r.field.filter(o=>!o.player && !o.passed).length<q.spec.target)
    finish(r,false,'Too few vehicles left to pass');
}
function drift(r,dt,previous,hit,valid) {
  const {me,challenge:q,elapsed}=r, c=me.car;
  const lateral=Math.abs(c.vz*Math.cos(c.h)-c.vx*Math.sin(c.h));
  if(!valid || elapsed-q.lastSlide>3.5) breakChain(q);
  // A spin, a reset or repeated slides over the same road cannot farm points.
  q.sliding=valid && c.v>6 && lateral>c.v*.16 && lateral<c.v &&
    me.s>Math.max(previous,q.furthest) && Math.cos(c.h-hit.h)>.45;
  if(q.sliding) {
    const distance=Math.min(Math.hypot(c.v,lateral)*dt,me.s-q.furthest);
    q.chain+=distance;
    q.combo=1+Math.min(4,Math.floor(q.chain/10))*.5;
    q.score+=distance*(7+Math.min(8,lateral))*q.combo*(c.type==='bike'?1.32:1);
    q.lastSlide=elapsed;
  }
  q.furthest=Math.max(me.s,q.furthest);
}
export function advance(r,dt,previous,hit) {
  const {me,challenge:q,elapsed}=r, {spec}=q, {id,gates,target}=spec, c=me.car;
  if(elapsed>q.limit+1e-7) {
    r.elapsed=q.limit;
    return finish(r,false,'Time ran out');
  }
  const valid=!!hit && !r.wrong && Math.abs(me.side)<=7.4;
  if(hit?.collided) q.faults++;
  const speed=c.v*3.6, gate=gates[q.next];
  if(id==='pass' || id==='slide') {
    if(id==='pass') traffic(r,valid && !hit.collided);
    else drift(r,dt,previous,hit,valid && !hit.collided);
    if(r.complete) return;
    // A driver who crossed on the shoulder must rejoin to finish.
    if(valid && me.s>=gate.s) {
      if(q.score<target) return finish(r,false,id==='pass'?'Too few clean passes':'Drift target missed');
      finish(r,true,id==='pass'?q.score+' clean passes':Math.floor(q.score)+' drift points');
    }
    return;
  }
  if(id==='stop') {
    if(valid && me.s<gate.s) q.peak=Math.max(q.peak,speed);
    if(me.s>gate.s+gate.depth+12) { q.repeat=true; return; }
    q.inBox=valid && me.s>=gate.s+c.L/2 && me.s<=gate.s+gate.depth-c.L/2 &&
      Math.abs(me.side-gate.side)<=(gate.width-c.W)/2;
    q.hold=q.inBox && q.peak>=spec.minSpeed && Math.hypot(c.vx,c.vz)<.45 ? q.hold+dt : 0;
    if(q.hold+1e-7<spec.hold) return;
    q.next++;q.score++;q.inBox=false;q.hold=0;q.peak=0;
    if(q.next===target) finish(r,true,'All '+target+' stops made');
    else flash(r,'Stop clear · Go!');
    return;
  }
  if(previous>=gate.s || me.s<gate.s) return;
  const through=valid && !hit.missedGate && c.v>0 && Math.abs(me.side-gate.side)<=(gate.width-c.W)/2;
  if(id==='speed' && (!through || speed<gate.speed)) {
    q.repeat=true;
    return;
  }
  q.next++;
  if(through) q.score++;
  else {q.missed++;q.faults++;}
  if(id==='slalom') {
    // One re-entry can span several gates. Leaving one behind the driver
    // would make every later gate impossible to trigger.
    while(q.next<target && gates[q.next].s<=me.s) {
      q.next++;q.missed++;q.faults++;
    }
    flash(r,through?'Gate cleared':'Miss '+q.missed+' / '+spec.misses);
    if(q.missed>spec.misses) finish(r,false,'Too many missed gates');
    else if(q.next===target) finish(r,true,q.score+' of '+target+' gates cleared');
  } else if(id==='speed') {
    if(q.next===target) finish(r,true,'All '+target+' cameras cleared');
    else flash(r,Math.floor(speed)+' km/h · Clear');
  } else if(!through) finish(r,false,'Missed delivery '+q.next);
  else if(q.next===target) finish(r,true,'All '+target+' deliveries made');
  else {
    const extra=Math.min(spec.bonus,spec.deadline-q.limit);
    q.limit+=extra;
    flash(r,'Delivered  +'+extra+' s');
  }
}
export function progress(r) {
  const q=r.challenge, {spec}=q;
  if(spec.id==='slide') return [Math.floor(q.score)+' / '+spec.target,q.score/spec.target];
  if(spec.id==='slalom') return [q.score+' / '+spec.target,q.next/spec.target];
  return [q.score+' / '+spec.target,q.score/spec.target];
}
