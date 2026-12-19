import { state } from '../shared/state.js';
import { activeSlot, useSlot, SLOTS } from '../gameplay/player/save.js';
import { challenges, mission, briefFor, levels, colours, medals } from './missions.js';
import { reward, collect, pendingCash, hasPaint } from './rewards.js';
import { models } from './field.js';
import { startRace } from './session.js';
import './challenge.css';

const paths={
  speed:'M3 18a10 10 0 1 1 18 0H3Zm9-4 5-6M6 12h1m10 0h1M9 7l.5 1',
  stop:'M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5M9 9h6v6H9z',
  slalom:'M5 21q14 0 9-5L9 10q-5-5 8-6m-3-2 4 2-3 3M4 14v2m16-6v2',
  pass:'M5 21v-8q0-2 2-3l4-2q2-1 2-3V2m-4 4 4-4 4 4M13 12h6v8h-6z',
  slide:'M3 21q12-3 6-8T9 3m3 18q12-3 6-8t0-10M12 4l1 2m0 4 2 2m1 4-1 2',
  express:'M2 6h20v14H2zM2 6l10 8L22 6M2 20l7-8m6 0 7 8'
};
const get=id=>document.getElementById(id);
export function challengeMenu(garage,open,close) {
  const panel=document.createElement('div');
  panel.id='challenge-setup';
  panel.hidden=true;
  panel.innerHTML=`
    <header><h2>Challenges</h2><span></span></header>
    <div id="loaners" role="group" aria-label="Challenge vehicle"><button>Car</button><button>Bike</button></div>
    <div id="missions" role="group" aria-label="Solo challenges">${challenges.map(spec=>`
      <button data-task="${spec.id}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[spec.id]}"/></svg>
        <strong>${spec.name}</strong><span></span>
      </button>`).join('')}</div>
    <div id="levels" role="group" aria-label="Difficulty">${levels.map((name,i)=>`
      <button data-level="${i}"><i></i>${name}</button>`).join('')}</div>
    <div id="brief" aria-live="polite"><b></b><p></p><div class="prize"><small></small>
      <select id="prize-slot" aria-label="Save to receive challenge rewards"></select></div></div>
    <button id="start-challenge">Start challenge <span>→</span></button>`;
  garage.append(panel);
  const strip=document.createElement('div');
  strip.id='loaner-paint';
  strip.setAttribute('role','group');
  strip.setAttribute('aria-label','Challenge paint');
  strip.innerHTML=colours.map(([name,value])=>`<button style="--paint:#${value.toString(16).padStart(6,'0')}" aria-label="${name}"></button>`).join('');
  garage.querySelector('.rotate-car span').after(strip);
  const goals=document.createElement('div');
  goals.id='medal-times';
  goals.innerHTML=medals.slice(1).map((name,i)=>`<div data-medal="${i+1}"><small>${name}</small><b></b></div>`).join('')+
    '<span></span>';
  get('vehicle-size').after(goals);
  const slot=get('prize-slot');
  for(let n=1;n<=SLOTS;n++) slot.add(new Option('Save '+n,n));
  slot.onchange=()=>{useSlot(Number(slot.value));refresh();};
  const credit=document.createElement('div');
  credit.id='challenge-credit';
  get('play').after(credit);
  function wallet() {
    const cash=pendingCash();
    credit.hidden=!cash;
    credit.textContent='+$'+cash+' in challenge rewards on entry';
  }
  get('play').addEventListener('click',()=>{collect(state.player);wallet();});
  document.addEventListener('slotchosen',wallet);
  function showPending() {
    [...get('slotList').children].forEach((card,i)=>{
      const cash=pendingCash(i+1);
      const info=card.querySelector('span');
      if(cash && info && !info.querySelector('.prize-pending')) {
        const label=document.createElement('b');
        label.className='prize-pending';
        label.textContent=' · +$'+cash+' from Challenges';
        info.append(label);
      }
    });
  }
  document.addEventListener('showslots',showPending);
  get('slotList').addEventListener('click',showPending);
  wallet();
  const vehicles=['sedan','bike'].map(type=>models.find(m=>m[0]===type));
  let vehicle=0, selected=0, tier=0, variant=Math.floor(Math.random()*8);
  const paints=[0,0];
  const buttons=[...get('missions').children], loaners=[...get('loaners').children];
  const difficulty=[...get('levels').children], swatches=[...strip.children];
  const start=get('start-challenge');
  function refresh() {
    slot.value=activeSlot();
    const [type,name]=vehicles[vehicle], task=challenges[selected];
    const spec=mission(task,tier,variant);
    const stats=reward(task,type,tier);
    if(!hasPaint(type,paints[vehicle])) paints[vehicle]=0;
    Object.assign(get('display-bay').dataset,{type,paint:colours[paints[vehicle]][1]});
    get('vehicle-name').textContent=name;
    get('vehicle-state').textContent='Challenge loaner  /  '+colours[paints[vehicle]][0];
    loaners.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===vehicle)));
    let wins=0;
    buttons.forEach((b,i)=>{
      const {medal,cash,unlocked}=reward(challenges[i],type,tier);
      b.setAttribute('aria-pressed',String(i===selected));
      b.querySelector('span').textContent=medal?medals[medal]:'$'+cash;
      b.querySelector('span').dataset.medal=medal;
      b.classList.toggle('locked',!unlocked);
      for(let n=0;n<levels.length;n++) if(reward(challenges[i],type,n).best) wins++;
    });
    panel.querySelector('header span').textContent=wins+' / '+challenges.length*levels.length+' cleared';
    difficulty.forEach((b,i)=>{
      const {unlocked,medal}=reward(task,type,i);
      b.classList.toggle('locked',!unlocked);
      b.setAttribute('aria-pressed',String(i===tier));
      b.setAttribute('aria-label',levels[i]+(!unlocked?' locked':medal?' '+medals[medal]:''));
      b.dataset.medal=medal;
    });
    const times=[spec.deadline,spec.silver,spec.gold];
    [...goals.querySelectorAll('b')].forEach((b,i)=>{
      b.textContent=Math.floor(times[i]/60)+':'+String(times[i]%60).padStart(2,'0');
    });
    const hint=goals.querySelector('span');
    hint.textContent='Clean run +20%  ·  Clean gold unlocks '+colours[tier+1][0]+' paint';
    swatches.forEach((b,i)=>{
      b.disabled=!hasPaint(type,i);
      b.title=b.disabled?'Win '+levels[i-1]+' gold to unlock '+colours[i][0]:colours[i][0];
      b.setAttribute('aria-pressed',String(i===paints[vehicle]));
    });
    const brief=get('brief');
    brief.querySelector('b').textContent=spec.course.name+'  /  '+(spec.distance/1000).toFixed(2)+' km  /  '+spec.weather;
    brief.querySelector('p').textContent=briefFor(spec,type);
    brief.querySelector('small').textContent=!stats.unlocked?'Clear '+task.name+' on '+levels[tier-1]:
      stats.best?'Best '+stats.best.toFixed(2)+' s  ·  Replay +$'+stats.cash:
      'First win +$'+stats.cash+' for Free Roam';
    start.disabled=!stats.unlocked;
    start.firstChild.textContent=stats.unlocked?'Start challenge ':'Locked · Finish '+levels[tier-1]+' ';
  }
  buttons.forEach((b,i)=>b.onclick=()=>{selected=i;refresh();});
  loaners.forEach((b,i)=>b.onclick=()=>{vehicle=i;refresh();});
  difficulty.forEach((b,i)=>b.onclick=()=>{tier=i;refresh();});
  swatches.forEach((b,i)=>b.onclick=()=>{paints[vehicle]=i;refresh();});
  get('challenges').onclick=()=>{
    open('challenge-config',panel,buttons[selected]);
    refresh();
  };
  start.onclick=()=>{
    const [type,name]=vehicles[vehicle];
    if(!reward(challenges[selected],type,tier).unlocked) return;
    const spec=mission(challenges[selected],tier,variant);
    startRace(spec.course,[type,name,colours[paints[vehicle]][1]],1,0,(home,last)=>{
      variant=(last.variant+5)%8;
      wallet();
      if(!home) refresh();
      close(home,start);
    },spec);
  };
}
