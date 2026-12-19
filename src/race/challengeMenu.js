import { state } from '../shared/state.js';
import { activeSlot, useSlot, SLOTS } from '../gameplay/player/save.js';
import { challenges, briefFor } from './objectives.js';
import { reward, collect, pendingCash } from './rewards.js';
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
    <div id="brief" aria-live="polite"><b></b><p></p><div class="prize"><small></small>
      <select id="prize-slot" aria-label="Save to receive challenge rewards"></select></div></div>
    <button id="start-challenge">Start challenge <span>→</span></button>`;
  garage.append(panel);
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
  let vehicle=0, selected=0;
  const buttons=[...get('missions').children], loaners=[...get('loaners').children];
  function refresh() {
    slot.value=activeSlot();
    const [type,name,paint]=vehicles[vehicle], spec=challenges[selected];
    Object.assign(get('display-bay').dataset,{type,paint});
    get('vehicle-name').textContent=name;
    get('vehicle-state').textContent='Challenge loaner';
    loaners.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===vehicle)));
    let wins=0;
    buttons.forEach((b,i)=>{
      const {best,cash}=reward(challenges[i],type);
      b.setAttribute('aria-pressed',String(i===selected));
      b.querySelector('span').textContent=(best?'✓  ':'')+'$'+cash;
      if(best) wins++;
    });
    panel.querySelector('header span').textContent=wins+' / '+challenges.length+' cleared';
    const {best,cash}=reward(spec,type);
    const brief=get('brief');
    brief.querySelector('b').textContent=spec.course.name+'   /   '+spec.seconds+' sec';
    brief.querySelector('p').textContent=briefFor(spec,type);
    brief.querySelector('small').textContent=best?'Best '+best.toFixed(2)+' s   ·   Replay +$'+cash:
      'First win +$'+cash+' for Free Roam';
  }
  buttons.forEach((b,i)=>b.onclick=()=>{selected=i;refresh();});
  loaners.forEach((b,i)=>b.onclick=()=>{vehicle=i;refresh();});
  get('challenges').onclick=()=>{
    open('challenge-config',panel,buttons[selected]);
    refresh();
  };
  get('start-challenge').onclick=()=>{
    const spec=challenges[selected];
    startRace(spec.course,vehicles[vehicle],1,0,home=>{
      wallet();
      if(!home) refresh();
      close(home,get('start-challenge'));
    },spec);
  };
}
