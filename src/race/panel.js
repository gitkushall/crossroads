import { progress } from './objectives.js';
import { briefFor, levels, medals, colours } from './missions.js';
import { order } from './field.js';
import { state } from '../shared/state.js';

function time(t) {
  const n=Math.floor(t*100);
  return Math.floor(n/6000)+':'+String(Math.floor(n/100)%60).padStart(2,'0')+'.'+String(n%100).padStart(2,'0');
}

// Zoom to a lane diagram as the player reaches a slalom or stopping box.
function straight(ctx) {
  return ({me,challenge:q})=>{
    const gates=q.spec.gates, scale=q.spec.id==='stop'?2.15:1.45;
    const x=side=>180+side*14, y=s=>293-(s-me.s)*scale;
    ctx.clearRect(0,0,360,360);
    ctx.fillStyle='#273445';ctx.fillRect(78,0,204,360);
    ctx.fillStyle='#9eb2c6';
    for(const side of [-1,1]) {
      ctx.fillRect(x(side*7.2)-2,0,4,360);
      for(let s=Math.floor(me.s/12)*12-48;s<me.s+220;s+=12)
        ctx.fillRect(x(side*3.6)-1.5,y(s),3,5*scale);
    }
    ctx.fillStyle='#d7ae557a'; ctx.fillRect(178,0,4,360);
    for(let i=q.next;i<gates.length && gates[i].s<me.s+215;i++) {
      const gate=gates[i], left=x(gate.side-gate.width/2), top=y(gate.s+gate.depth), w=gate.width*14;
      ctx.fillStyle=i===q.next?'#ff7946':'#fff5df';
      if(gate.depth) {
        ctx.globalAlpha=.3;ctx.fillRect(left,top,w,gate.depth*scale);ctx.globalAlpha=1;
        ctx.fillRect(left,top,w,6);
      }
      ctx.fillRect(left,y(gate.s)-3,w,7);
      for(const u of [left,left+w]) ctx.fillRect(u-4,top-8,8,gate.depth*scale+16);
      if(!gate.depth) {
        ctx.font='bold 25px system-ui';ctx.textAlign='center';
        ctx.fillText(gate.label,gate.side<0?40:320,y(gate.s)+8);
      }
    }
    ctx.save();ctx.translate(x(me.side),293);ctx.rotate(me.car.h-q.spec.course.at(me.s).h);
    ctx.beginPath();ctx.moveTo(0,-24);ctx.lineTo(-15,14);ctx.lineTo(0,8);ctx.lineTo(15,14);
    ctx.closePath();ctx.fillStyle='#51f1d7';ctx.fill();ctx.lineWidth=4;ctx.strokeStyle='#0c1425';ctx.stroke();ctx.restore();
  };
}
function map(canvas,course,challenge) {
  const ctx=canvas.getContext('2d'), {outline}=course;
  const lanes=straight(ctx);
  const base=document.createElement('canvas');
  base.width=base.height=canvas.width;
  const g=base.getContext('2d'), half=canvas.width/2;
  const scale=(half-24)/Math.max(...outline.map(p=>Math.max(Math.abs(p.x),Math.abs(p.z))));
  const pixel=x=>half+x*scale;
  g.beginPath();
  for(const p of outline) g.lineTo(pixel(p.x),pixel(p.z));
  g.closePath();
  g.lineWidth=10; g.strokeStyle='#c1d1da'; g.stroke();
  g.fillStyle='#ff7748';
  if(!challenge) g.fillRect(pixel(outline[0].x)-5,pixel(outline[0].z)-16,10,32);
  return race=>{
    if(challenge && !race.complete && ['stop','slalom'].includes(challenge.spec.id)) {
      const d=challenge.spec.gates[challenge.next].s-race.me.s;
      if(d<110 && course.turn(race.me.s).distance>d) return lanes(race);
    }
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(base,0,0);
    if(challenge) {
      const {spec,next}=challenge;
      for(let i=Math.min(next+4,spec.gates.length-1);i>=next;i--) {
        const gate=spec.gates[i], p=course.at(gate.s,gate.side);
        if(gate.s-race.me.s>course.len) continue;
        ctx.beginPath(); ctx.arc(pixel(p.x),pixel(p.z),i===next?13:7,0,7);
        ctx.fillStyle=i===next?'#ff7544':'#fff5df'; ctx.fill();
        ctx.lineWidth=3; ctx.strokeStyle='#111827'; ctx.stroke();
      }
    }
    for(const r of race.field) {
      if(r.player || r.finish!==null) continue;
      ctx.beginPath(); ctx.arc(pixel(r.car.cx),pixel(r.car.cz),8,0,7);
      ctx.fillStyle='#fff5df'; ctx.fill(); ctx.lineWidth=3; ctx.strokeStyle='#171927'; ctx.stroke();
    }
    const car=race.me.car;
    ctx.save(); ctx.translate(pixel(car.cx),pixel(car.cz)); ctx.rotate(car.h);
    ctx.beginPath();ctx.moveTo(22,0);ctx.lineTo(-14,15);ctx.lineTo(-8,0);ctx.lineTo(-14,-15);
    ctx.closePath();ctx.fillStyle='#00f9dc';ctx.fill();ctx.stroke();ctx.restore();
  };
}

export function racePanel({pause,restart,leave,view,reset,keys}) {
  const root=document.createElement('div');
  root.id='race-ui';
  root.innerHTML=`
    <div class="race-info">
      <div><small>Position</small><b id="position"></b></div>
      <div><small>Lap</small><b id="lap"></b></div>
      <div><small>Time</small><b id="clock"></b></div>
    </div>
    <div id="objective" hidden>
      <div><small></small><b></b></div>
      <div><small>Time left</small><b></b></div>
      <i></i>
    </div>
    <div id="challenge-run" hidden><small></small><span></span></div>
    <div id="race-cue"><b></b><small></small></div>
    <canvas id="course-map" width="360" height="360" aria-label="Race positions"></canvas>
    <div id="race-speed"><b></b> km/h</div>
    <div id="race-start" role="status"></div>
    <div id="race-tools"><button id="race-view">View <kbd>C</kbd></button><button id="reset-car">Reset <kbd>R</kbd></button><button id="race-pause">Pause <kbd>Esc</kbd></button></div>
    <div class="race-keys">W S &nbsp; Drive &nbsp; · &nbsp; A D &nbsp; Steer &nbsp; · &nbsp; Space &nbsp; Handbrake</div>
    <div class="race-touch">
      <div><button data-key="left" aria-label="Steer left">‹</button><button data-key="right" aria-label="Steer right">›</button></div>
      <div><button data-key="hand">Hand<br>brake</button><button data-key="brake">Brake</button><button data-key="gas">Gas</button></div>
    </div>
    <div id="race-overlay" hidden>
      <section role="dialog" aria-modal="true" aria-labelledby="race-heading">
        <small></small><h2 id="race-heading"></h2>
        <p></p><ol></ol>
        <div class="race-actions">
          <button id="race-resume">Resume</button><button id="race-retry">Restart race</button>
          <button id="race-edit">Race setup</button><button id="race-home">Main menu</button>
        </div>
      </section>
    </div>`;
  document.body.append(root);
  const q=s=>root.querySelector(s), overlay=q('#race-overlay');
  q('#race-view').onclick=view;
  q('#race-pause').onclick=pause;
  q('#reset-car').onclick=reset;
  q('#race-resume').onclick=pause;
  q('#race-retry').onclick=restart;
  q('#race-edit').onclick=()=>leave(false);
  q('#race-home').onclick=()=>leave(true);
  for(const button of root.querySelectorAll('[data-key]')) {
    const k=button.dataset.key;
    button.onpointerdown=e=>{
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      keys.set(e.pointerId,k);
    };
    button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>keys.delete(e.pointerId);
    button.oncontextmenu=e=>e.preventDefault();
  }
  let drawMap;
  const cue=q('#race-cue'), count=q('#race-start');
  function update(r) {
    const {me,course}=r;
    if(r.challenge) updateObjective(r);
    else {
      q('#position').textContent=r.rank+' / '+r.field.length;
      q('#lap').textContent=Math.min(r.laps,me.times.length+1)+' / '+r.laps;
      q('#clock').textContent=time(r.elapsed);
    }
    const kph=Math.abs(me.car.v)*3.6;
    q('#race-speed b').textContent=r.challenge?Math.floor(kph):Math.round(kph);
    count.textContent=r.countdown>0?Math.ceil(r.countdown):r.elapsed<.9?'GO!':'';
    const bend=course.turn(me.s), line=r.challenge?Infinity:r.laps*course.len-me.s;
    cue.classList.toggle('warning',!!r.off || r.wrong || bend.distance<43);
    const turnGrip=me.car.type==='bus'?4.6:me.car.type==='bike'?7:6;
    const safe=Math.sqrt(turnGrip*state.grip/Math.abs(bend.k));
    // Allow half a second to react, with more braking distance in the wet.
    const speed=Math.max(0,me.car.v);
    const brake=speed>safe+1 && bend.distance<speed*.5+(speed*speed-safe*safe)/(12*state.grip);
    const warning=cue.querySelector('small');
    warning.textContent=brake && !r.off && !r.wrong && line>bend.distance ?
      'Brake · '+Math.floor(safe*3.6)+' km/h' :
      r.brakeHold && speed<.5 && !r.challenge?.inBox ? 'Release and brake again to reverse' : '';
    cue.querySelector('b').textContent=r.off?'Off course · Reset in '+Math.ceil(2.5-r.off):
      r.wrong?'Wrong way':line<=0 && !r.complete?'Return to the road':line<bend.distance?'Finish · '+Math.max(0,Math.ceil(line))+' m':
      (bend.k>0?'↱ Right':'↰ Left')+(bend.distance>0?' · '+Math.ceil(bend.distance)+' m':'');
    if(r.challenge && !r.off && !r.wrong && !r.complete) {
      const task=r.challenge, {spec}=task, gate=spec.gates[task.next];
      const d=gate.s-me.s;
      const direction=gate.side<0?'← ':gate.side>0?'→ ':'';
      const message=cue.querySelector('b');
      if(d<bend.distance && !task.inBox) {
        let target=spec.id==='slalom'?'Gate '+gate.label:gate.label;
        if(spec.id==='stop') target=task.peak<spec.minSpeed?'Reach '+spec.minSpeed+' km/h':'Stop box';
        message.textContent=direction+target+' · '+Math.max(0,Math.ceil(d))+' m';
        cue.classList.remove('warning');
        if(gate.depth) {
          if(d<0) message.textContent=direction+(d<-gate.depth?'Reverse into box':'Centre in box');
          if(task.peak>=spec.minSpeed && speed>1 && d<speed*.55+speed*speed/(spec.rain?12:15))
            warning.textContent='Brake now';
        }
      }
      if(task.inBox) {
        message.textContent=task.peak<spec.minSpeed?'Reset to build speed':
          Math.abs(me.car.v)>.45?'Stop here':'Hold '+Math.max(0,spec.hold-task.hold).toFixed(1)+' s';
        warning.textContent='';
      }
      if(spec.id==='pass' && !warning.textContent && task.score>=spec.target) warning.textContent='Reach the finish';
      if(spec.id==='slide' && !warning.textContent) {
        const bike=me.car.type==='bike';
        warning.textContent=task.sliding?'Drift ×'+task.combo.toFixed(1):speed<7?'Build speed':
          task.score>=spec.target?'Reach the finish':bike?'Turn + rear brake':'Turn + handbrake';
      }
      if(task.until>r.elapsed && !brake) warning.textContent=task.flash;
    }
    drawMap(r);
  }
  const objective=q('#objective'), [score,clock]=objective.querySelectorAll('b');
  function updateObjective(r) {
    const [text,ratio]=progress(r), left=Math.max(0,r.challenge.limit-r.elapsed);
    score.textContent=text;
    clock.textContent=time(left).slice(0,-1);
    objective.querySelector('i').style.transform='scaleX('+Math.min(1,ratio)+')';
    objective.classList.toggle('urgent',left<10);
    const {spec,faults}=r.challenge;
    const remaining=Math.max(0,Math.ceil(spec.distance-r.me.s));
    q('#challenge-run span').textContent=remaining+' m  ·  '+(faults?'Clean bonus lost':'Clean +20%');
    root.classList.toggle('final-seconds',left<=10);

  }
  function play(r) {
    q('.race-info').hidden=!!r.challenge;
    objective.hidden=!r.challenge;
    if(r.challenge) {
      const {spec}=r.challenge;
      objective.querySelector('small').textContent=spec.name;
      q('#challenge-run').hidden=false;
      q('#challenge-run small').textContent=levels[spec.tier]+'  /  '+spec.course.name;
      q('canvas').setAttribute('aria-label','Challenge route');
      q('#race-edit').textContent='Challenges';
    }
    root.classList.remove('stopped');
    overlay.hidden=true;
    if(r.me.car.type==='bike') {
      root.classList.add('bike');
      q('.race-keys').textContent='W S   Ride   ·   A D   Steer   ·   Space   Rear brake';
      q('[data-key=hand]').innerHTML='Rear<br>brake';
    }
    drawMap=map(q('canvas'),r.course,r.challenge);
    update(r);
    document.activeElement?.blur();
  }
  function challengeStatus(r) {
    const {spec,reason,receipt,won}=r.challenge;
    const brief=briefFor(spec,r.me.car.type);
    overlay.querySelector('small').textContent=levels[spec.tier]+'  /  '+spec.name+'  /  '+spec.course.name;
    q('#race-heading').textContent=!r.complete?'Paused':won?'Challenge clear!':'Try again';
    overlay.querySelector('p').textContent=r.complete?reason+'  ·  '+time(r.elapsed):brief;
    const list=overlay.querySelector('ol');
    list.replaceChildren();
    const row=document.createElement('li');
    if(receipt) {
      const badge=document.createElement('li');
      badge.className='result-medal';
      badge.dataset.medal=r.challenge.medal;
      badge.textContent=medals[r.challenge.medal]+' medal'+(receipt.bonus?'  ·  Clean +$'+receipt.bonus:'');
      list.append(badge);
      row.className='you';
      const prize=document.createElement('span');
      prize.textContent='+$'+receipt.cash;
      row.append('Save '+receipt.slot+(receipt.balance===undefined?' · Banked for Free Roam':' · Balance $'+receipt.balance),prize);
      if(receipt.pb) overlay.querySelector('p').append('  ·  Personal best');
    } else row.textContent=r.complete?brief:spec.name+'   ·   '+progress(r)[0];
    list.append(row);
    if(receipt) {
      const unlocks=[];
      if(receipt.first && spec.tier<3) unlocks.push(levels[spec.tier+1]);
      if(receipt.newPaint) unlocks.push(colours[spec.tier+1][0]+' paint');
      if(unlocks.length) {
        const note=document.createElement('li');
        note.textContent='Unlocked '+unlocks.join(' and ');
        list.append(note);
      }
    } else if(!r.complete) {
      const note=document.createElement('li');
      note.textContent='Silver '+spec.silver+' s  ·  Gold '+spec.gold+' s, clean';
      const clean=document.createElement('li');
      clean.textContent='Clean run · No collisions, misses or resets';
      list.append(clean);
      list.append(note);
    }
    q('#race-resume').hidden=r.complete;
    q('#race-retry').textContent=won?'Play again':'Retry';
    q(!r.complete?'#race-resume':won?'#race-edit':'#race-retry').focus();
  }
  function status(r) {
    root.classList.add('stopped');
    overlay.hidden=false;
    if(r.challenge) return challengeStatus(r);
    overlay.querySelector('small').textContent=r.course.name+'  /  '+r.laps+(r.laps===1?' lap':' laps');
    q('#race-heading').textContent=!r.complete?'Race paused':r.rank===1?'Victory!':'Finished '+r.rank+' / '+r.field.length;
    overlay.querySelector('p').textContent=r.complete?
      'Time  '+time(r.me.finish)+'   ·   Best lap  '+time(Math.min(...r.me.times)):
      'Follow the arrows. Slow down for amber turns.';
    const list=overlay.querySelector('ol');
    list.replaceChildren();
    for(const [i,racer] of [...r.field].sort(order).entries()) {
      const row=document.createElement('li');
      row.classList.toggle('you',racer.player);
      const score=document.createElement('span');
      score.textContent=racer.finish!==null?time(racer.finish):'Lap '+(racer.times.length+1);
      row.append((i+1)+'   '+racer.name,score);
      list.append(row);
    }
    q('#race-resume').hidden=r.complete;
    q('#race-retry').textContent=r.complete?'Race again':'Restart race';
    q(r.complete?'#race-retry':'#race-resume').focus();
    list.querySelector('.you').scrollIntoView({block:'nearest'});
  }
  return {play,update,status,remove:()=>root.remove()};
}
