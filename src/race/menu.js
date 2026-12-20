import { challengeMenu } from './challengeMenu.js';
import { installGarage } from '../garage/home.js';
import { circuits } from './circuits.js';
import { models, maxLaps, maxRivals } from './field.js';
import { startRace } from './session.js';
import './race.css';

const get=id=>document.getElementById(id);
const icon=shape=>`<svg viewBox="0 0 32 32" aria-hidden="true">${shape}</svg>`;
const city=icon('<path d="m2 7 9-4 10 4 9-4v22l-9 4-10-4-9 4zM11 3v22m10-18v22"/>');
const flag=icon('<path d="M5 30V4Q11 1 17 4T29 4v16q-6 3-12 0T5 20"/><path fill="currentColor" stroke="none" d="M5 4q6-2 12 0v8q-6-2-12 0zm12 8q6 2 12 0v8q-6 2-12 0z"/>');

const trophy=icon('<path d="M8 4h16v6q0 10-8 10T8 10ZM8 7H3q0 9 7 9m14-9h5q0 9-7 9M16 20v6m-7 2h14"/>');

function stepper(id,label,max,value) {
  return `<div class="race-count"><label for="${id}">${label}</label>
    <div><button aria-label="Fewer ${label}">−</button>
    <input type="number" id="${id}" value="${value}" min="1" max="${max}" inputmode="numeric">
    <button aria-label="More ${label}">+</button></div></div>`;
}
function bind(id) {
  const input=get(id), buttons=input.parentNode.querySelectorAll('button');
  function change(delta=0) {
    input.value=Math.max(1,Math.min(+input.max,Math.floor(+input.value)+delta));
    buttons[0].disabled=input.value==='1';
    buttons[1].disabled=input.value===input.max;
    return +input.value;
  }
  input.onchange=()=>change();
  buttons[0].onclick=()=>change(-1);
  buttons[1].onclick=()=>change(1);
  change();
  return change;
}

export function installModes(show) {
  const garage=get('garage-menu'), bay=get('display-bay'), back=garage.querySelector('.home-back');
  const modes=document.createElement('section');
  modes.id='modes'; modes.hidden=true;
  modes.innerHTML=`<button class="home-back">← Main menu</button>
    <h2>Play</h2>
    <button id="roam" class="mode-choice" title="Explore on foot or by car">${city}<b>Free Roam</b><i aria-hidden="true"></i></button>
    <button id="race" class="mode-choice" title="Compete on closed city streets">${flag}<b>Race</b><i aria-hidden="true"></i></button>
    <button id="challenges" class="mode-choice" title="Earn cash with car and bike skills">${trophy}<b>Challenges</b><i aria-hidden="true"></i></button>`;
  garage.before(modes);
  const setup=document.createElement('div');
  setup.id='race-setup'; setup.hidden=true;
  setup.innerHTML=`<h2>Race</h2>
    <div id="race-models" class="pick" role="group" aria-label="Race vehicle"></div>
    <div class="track-card">
      <button aria-label="Previous circuit">‹</button>
      <svg viewBox="-340 -340 680 680" aria-hidden="true"><polygon/><circle r="37"/></svg>
      <div aria-live="polite"><strong></strong><small></small></div>
      <button aria-label="Next circuit">›</button>
    </div>
    <div class="race-options">${stepper('laps','Laps',maxLaps,2)}${stepper('rivals','Opponents',maxRivals,5)}</div>
    <button id="start-race">Start race <span>→</span></button>`;
  garage.append(setup);
  const laps=bind('laps'), rivals=bind('rivals');
  let selected=0, route=0, restore=null;
  function choose(i) {
    selected=i;
    const [type,name,paint]=models[i];
    bay.dataset.type=type; bay.dataset.paint=paint;
    get('vehicle-name').textContent=name;
    get('vehicle-state').textContent='';
    [...get('race-models').children].forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));
  }
  models.forEach(([,name],i)=>{
    const button=document.createElement('button');
    button.textContent=name;
    button.onclick=()=>choose(i);
    get('race-models').append(button);
  });
  function selectTrack(step) {
    route=(route+step+circuits.length)%circuits.length;
    const track=circuits[route], start=track.at(0), box=setup.querySelector('.track-card');
    box.querySelector('strong').textContent=track.name;
    box.querySelector('small').textContent=(track.len/1000).toFixed(2)+' km  ·  '+track.bends.length+' turns';
    box.querySelector('polygon').setAttribute('points',track.outline.map(p=>p.x+','+p.z).join(' '));
    const dot=box.querySelector('circle');
    dot.setAttribute('cx',start.x); dot.setAttribute('cy',start.z);
    const extent=Math.max(...track.outline.map(p=>Math.max(Math.abs(p.x),Math.abs(p.z))))+45;
    box.querySelector('svg').setAttribute('viewBox',[-extent,-extent,2*extent,2*extent].join(' '));
    dot.setAttribute('r',extent*.13);
  }
  setup.querySelectorAll('.track-card button').forEach((b,i)=>b.onclick=()=>selectTrack(i?1:-1));
  selectTrack(0);
  function reset() {
    if(restore) restore();
    restore=null;
    garage.classList.remove('race-config','challenge-config');
    get('challenge-setup').hidden=true;
    setup.hidden=true;
  }
  const openModes=()=>{
    const focus=garage.classList.contains('challenge-config')?'challenges':restore?'race':'roam';
    reset();
    show(modes,get(focus));
  };
  const slots=get('slots-menu');
  const prepareGarage=installGarage(garage);
  const toSlots=()=>{
    document.dispatchEvent(new Event('showslots'));
    show(slots,slots.querySelector('.slot.last .go') || slots.querySelector('.slot .go'));
  };
  const slotsBack=slots.querySelector('.home-back');
  slotsBack.textContent='← Back';
  slotsBack.onclick=openModes;
  document.addEventListener('toslots',toSlots);
  document.addEventListener('slotchosen',()=>{
    prepareGarage();
    back.textContent='← Saves';
    back.onclick=toSlots;
    show(garage,get('customise'));
  });
  get('enter-city').onclick=openModes;
  get('roam').onclick=toSlots;
  function open(config,panel,focus) {
    garage.classList.remove('lobby');
    const {type,paint}=bay.dataset, name=get('vehicle-name').textContent, info=get('vehicle-state').textContent;
    restore=()=>{
      Object.assign(bay.dataset,{type,paint});
      get('vehicle-name').textContent=name; get('vehicle-state').textContent=info;
    };
    back.textContent='← Back';
    back.onclick=openModes;
    garage.classList.add(config);
    panel.hidden=false;
    show(garage,focus);
  }
  function close(home,focus) {
    get('start').hidden=false;
    if(home) { reset(); show(get('home'),get('enter-city')); }
    else show(garage,focus);
  }
  challengeMenu(garage,open,close);
  get('race').onclick=()=>{
    open('race-config',setup,get('race-models').children[selected]);
    choose(selected);
  };
  get('start-race').onclick=()=>{
    startRace(circuits[route],models[selected],laps(),rivals(),home=>close(home,get('start-race')));
  };
}
