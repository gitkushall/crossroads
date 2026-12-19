import { award } from './rewards.js';
import { state } from '../shared/state.js';
import { clearAll, populate } from '../gameplay/population.js';
import { leaveRide } from '../gameplay/camera/ride.js';
import { wake } from '../gameplay/sound/effects.js';
import { makeField, recover, tick } from './field.js';
import { racePanel } from './panel.js';

// The city clock stays stopped while the closed course has its own fixed
// timestep. Use a ride camera, never a free-roam player or its autosave.
export function startRace(course,model,laps,rivals,exit,spec=null) {
  if(state.player || state.race) return;
  leaveRide();
  const {speed,acc,blinkT,impacts}=state;
  Object.assign(state,{speed:0,acc:0,impacts:[]});
  document.getElementById('start').hidden=true;
  document.body.classList.add('racing');
  wake();
  const sound=document.getElementById('sound');
  if(sound.getAttribute('aria-pressed')!=='true') sound.click();
  const events=new AbortController(), keys=new Set();
  const tone=()=>document.dispatchEvent(new CustomEvent('racetone',{detail:Math.ceil(race.countdown)}));
  const sync=()=>document.dispatchEvent(new Event('racechange'));
  let race, last, pending, frameId;
  const panel=racePanel({pause,restart,leave,view,reset:()=>recover(race),keys});
  function restart() {
    clearAll();
    keys.clear();
    race=state.race=makeField(course,model,laps,rivals,spec);
    const car=race.me.car;
    state.ride={role:'car',who:car,inside:false,yaw:0,pitch:-.045,idle:9,fov:64,h:car.h,swap:false};
    state.impacts.length=0;
    pending=last=0;
    panel.play(race);
    sync(); tone();
  }
  function leave(home) {
    cancelAnimationFrame(frameId);
    events.abort();
    panel.remove();
    leaveRide();
    clearAll();
    Object.assign(state,{speed,acc,blinkT,impacts,race:null});
    populate();
    document.body.classList.remove('racing');
    sync();
    exit(home);
  }
  function view() {
    const r=state.ride;
    r.inside=!r.inside;
    r.yaw=r.pitch=0;
  }
  function pause() {
    if(race.complete) return;
    race.paused=!race.paused;
    keys.clear();
    last=0;
    if(race.paused) panel.status(race);
    else panel.play(race);
    sync();
  }
  const bindings={KeyW:'gas',ArrowUp:'gas',KeyS:'brake',ArrowDown:'brake',
    KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',Space:'hand'};
  function keyboard(e) {
    if(e.ctrlKey || e.altKey || e.metaKey) return;
    const code=e.code, key=bindings[code];
    if(!key && !['KeyR','KeyC','KeyN','Escape'].includes(code)) return;
    e.stopImmediatePropagation();
    if(race.paused || race.complete) {
      if(code==='Escape' && e.type==='keydown' && !e.repeat) race.complete?leave(false):pause();
      return;
    }
    e.preventDefault();
    if(e.type==='keyup') {keys.delete(key);return;}
    if(e.repeat) return;
    if(key) keys.add(key);
    else if(code==='Escape') pause();
    else if(code==='KeyR') recover(race);
    else if(code==='KeyC') view();
  }
  const options={capture:true,signal:events.signal};
  addEventListener('keydown',keyboard,options);
  addEventListener('keyup',keyboard,options);
  addEventListener('blur',()=>{if(!race.paused) pause();},{signal:events.signal});
  function frame(t) {
    const dt=last ? Math.min(.1,(t-last)/1000) : 0;
    last=t;
    if(!race.complete && !race.paused) {
      const controls={gas:keys.has('gas'),back:keys.has('brake'),hand:keys.has('hand'),
        turn:Number(keys.has('right'))-Number(keys.has('left'))};
      const before=Math.ceil(race.countdown);
      pending+=dt;
      while(pending>=1/60) {
        tick(race,1/60,controls);
        pending-=1/60;
      }
      if(Math.ceil(race.countdown)!==before) tone();
      panel.update(race);
      if(race.complete) { award(race); panel.status(race); sync(); }
    }
    frameId=requestAnimationFrame(frame);
  }
  restart();
  frameId=requestAnimationFrame(frame);
}
