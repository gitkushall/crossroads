import { order } from './field.js';

function time(t) {
  const n=Math.floor(t*100);
  return Math.floor(n/6000)+':'+String(Math.floor(n/100)%60).padStart(2,'0')+'.'+String(n%100).padStart(2,'0');
}
function map(canvas,course) {
  const ctx=canvas.getContext('2d'), {outline}=course;
  const base=document.createElement('canvas');
  base.width=base.height=canvas.width;
  const g=base.getContext('2d'), half=canvas.width/2;
  const scale=(half-24)/Math.max(...outline.map(p=>Math.max(Math.abs(p.x),Math.abs(p.z))));
  const pixel=x=>half+x*scale;
  g.beginPath();
  for(const p of outline) g.lineTo(pixel(p.x),pixel(p.z));
  g.closePath();
  g.lineWidth=10; g.strokeStyle='#c1d1da'; g.stroke();
  g.fillStyle='#ff7748'; g.fillRect(pixel(outline[0].x)-5,pixel(outline[0].z)-16,10,32);
  return race=>{
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(base,0,0);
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
      keys.add(k);
    };
    button.onlostpointercapture=()=>keys.delete(k);
    button.oncontextmenu=e=>e.preventDefault();
  }
  let drawMap;
  const cue=q('#race-cue'), count=q('#race-start');
  function update(r) {
    const {me,course}=r;
    q('#position').textContent=r.rank+' / '+r.field.length;
    q('#lap').textContent=Math.min(r.laps,me.times.length+1)+' / '+r.laps;
    q('#clock').textContent=time(r.elapsed);
    q('#race-speed b').textContent=Math.round(Math.abs(me.car.v)*3.6);
    count.textContent=r.countdown>0?Math.ceil(r.countdown):r.elapsed<.9?'GO!':'';
    const bend=course.turn(me.s), line=r.laps*course.len-me.s;
    cue.classList.toggle('warning',!!r.off || r.wrong || bend.distance<43);
    const turnGrip=me.car.type==='bus'?4.6:me.car.type==='bike'?7:6;
    const safe=Math.sqrt(turnGrip/Math.abs(bend.k));
    // Allow half a second to react, then brake at a comfortable 6 m/s².
    const speed=Math.max(0,me.car.v);
    const brake=speed>safe+1 && bend.distance<speed*.5+(speed*speed-safe*safe)/12;
    const warning=cue.querySelector('small');
    warning.textContent=brake && !r.off && !r.wrong && line>bend.distance ?
      'Brake · '+Math.floor(safe*3.6)+' km/h' : '';
    cue.querySelector('b').textContent=r.off?'Off course · Reset in '+Math.ceil(2.5-r.off):
      r.wrong?'Wrong way':line<bend.distance?'Finish · '+Math.ceil(line)+' m':
      (bend.k>0?'↱ Right':'↰ Left')+(bend.distance>0?' · '+Math.ceil(bend.distance)+' m':'');
    drawMap(r);
  }
  function play(r) {
    root.classList.remove('stopped');
    overlay.hidden=true;
    if(r.me.car.type==='bike') {
      root.classList.add('bike');
      q('.race-keys').textContent='W S   Ride   ·   A D   Steer   ·   Space   Rear brake';
      q('[data-key=hand]').innerHTML='Rear<br>brake';
    }
    drawMap=map(q('canvas'),r.course);
    update(r);
    document.activeElement?.blur();
  }
  function status(r) {
    root.classList.add('stopped');
    overlay.hidden=false;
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
