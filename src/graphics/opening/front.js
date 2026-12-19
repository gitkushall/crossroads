import title from './title.svg';
import avenue from './avenue.webp';
import sprint from './sprint.webp';
import afterdark from './afterdark.webp';

const get=id=>document.getElementById(id);
const shapes={
  watch:'<path d="M2 12S5.5 5 12 5s10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3.25"/>',
  pad:'<path d="M9 6h6c4.5-2 6 2.5 7 10 .5 4.4-2.1 5-4.3 2.4L15.5 16h-7l-2.2 2.4C4 21 1.5 20.4 2 16 3 8.5 4.5 4 9 6Z"/><path d="M5.7 11h4m-2-2v4m7-1h.1m2.6-2.3h.1"/>',
  full:'<path d="M4 9V4h5M4 15v5h5m6 0h5v-5m0-6V4h-5"/>',
  exit:'<path d="M9 4v5H4m0 6h5v5m6 0v-5h5m0-6h-5V4"/>',
  settings:'<path d="m10 2-.6 2.5-2 .9-2.2-1.2-2.8 4L4 10v4l-1.6 1.8 2.8 4 2.2-1.2 2 .9L10 22h4l.6-2.5 2-.9 2.2 1.2 2.8-4L20 14v-4l1.6-1.8-2.8-4-2.2 1.2-2-.9L14 2Z"/><circle cx="12" cy="12" r="3.6"/>',
  sunset:'<path d="M2 17h20M6 21h12M6 17a6 6 0 0 1 12 0M12 3v3M3 8l2 2m16-2-2 2"/>',
  sun:'<circle cx="12" cy="12" r="4.4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/>',
  moon:'<path d="M20.7 14.6a9 9 0 0 1-11.3-11.3 9 9 0 1 0 11.3 11.3Z"/><path d="M17 3v5m-2.5-2.5h5"/>',
  sound:'<path d="M11 4 6 9H2v6h4l5 5ZM15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/>',
  quality:'<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/>',
  sensitivity:'<circle cx="12" cy="12" r="7.6"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/>',
  camera:'<rect x="2" y="6" width="14" height="12" rx="2"/><path d="m16 10 6-4v12l-6-4"/>',
  map:'<path d="m2 5 7-3 6 3 7-3v17l-7 3-6-3-7 3ZM9 2v17m6-14v17"/>',
  bag:'<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M8 7V3h8v4M2 12q10 4 20 0M12 13v3"/>',
  brake:'<circle cx="12" cy="12" r="7"/><path d="M4 5q-5 7 0 14M20 5q5 7 0 14M12 8v5m0 3v-.2"/>',
  run:'<circle cx="15" cy="4" r="2"/><path d="m5 12 4-4 5 1 2 4h5m-8-4-3 6 5 2 1 5m-6-7-3 5H2"/>',
  pause:'<rect x="5" y="4" width="4" height="16" rx="1"/><rect x="15" y="4" width="4" height="16" rx="1"/>',
  interact:'<path d="M13 5h7v14h-7M2 12h13m-5-5 5 5-5 5"/>',
  music:'<path d="M9 18V5l12-2v13"/><ellipse cx="6" cy="18" rx="3" ry="2.5"/><ellipse cx="18" cy="16" rx="3" ry="2.5"/>',
  skip:'<path d="m5 5 10 7-10 7ZM19 5v14"/>',
  folder:'<path d="M2 20V4h7l3 3h10v13Z M12 10v7m-3-3 3 3 3-3"/>',
  reset:'<path d="M4 5v6h6M4 11a8.5 8.5 0 1 1 1 6"/>',
  go:'<path fill="currentColor" stroke="none" d="M5 4q0-2 2-1l14 8q1.5 1 0 2L7 21q-2 1-2-1Z"/>'
};
export const icon=name=>'<svg class="symbol" viewBox="0 0 24 24" aria-hidden="true">'+shapes[name]+'</svg>';
const tool=(id,name,label)=>'<button id="'+id+'" aria-label="'+label+'" title="'+label+'">'+icon(name)+'</button>';

// Three frames staged in Harbour Island with the game's own renderer.
// Only the selected image is requested. Keep the previous one until decode finishes.
export function front() {
  const start=get('start'), home=get('home');
  // Street plan of Harbour Island, behind the loading indicator.
  get('load').insertAdjacentHTML('afterbegin',`
    <svg class="plan" aria-hidden="true" viewBox="-350 -350 700 700" fill="none" stroke="#364b68">
      <path d="M0 -373V373M-373 0H373" stroke-width="8"/>
      <rect x="-296" y="-296" width="592" height="592" rx="26" stroke-width="7"/>
      <rect x="-148" y="-148" width="296" height="296" rx="26" stroke-width="7"/>
      <path d="M0 88H22C86 88 72 46 126 46H148M-148-58H-126Q-56-58-56-126V-148M-296-154C-198-154-232-98-148-98M0-208C120-208 202-172 202-296M148 98C214 98 222 184 296 184M-296 180C-178 180-142 206-142 296" stroke-width="4"/>
      <path d="M0 373V148H122Q148 148 148 122V-122Q148-148 122-148H0V-296H-270Q-296-296-296-270V0H-373" stroke="#fa7738" stroke-width="2" stroke-dasharray="6 4"/>
    </svg>`);
  home.querySelector('.wordmark').src=title;
  get('load').querySelector('.wordmark').src=title;
  home.querySelector('.location').innerHTML=`
    <svg viewBox="0 0 54 38" aria-hidden="true">
      <path fill="currentColor" d="M8 1h15l6 11-9 8zm19 25 9-8 11 19H33z"/>
      <path fill="var(--hot)" d="M0 37 34 1h19L19 37Z"/>
      <path fill="none" stroke="#291d19" stroke-width="2" stroke-dasharray="5 3" d="M10 37 44 1"/>
    </svg>Harbour Island <b>/</b> <span class="city">London</span>`;
  get('enter-city').innerHTML=icon('go')+'<b>Play</b><i aria-hidden="true"></i>';
  get('watch').innerHTML=icon('watch')+'Watch city';
  get('guide-open').innerHTML=icon('pad')+'Controls';
  const tools=document.createElement('div');
  tools.className='title-tools';
  tools.innerHTML=tool('open-tuning','settings','Settings')+tool('expand','full','Full screen');
  home.append(tools);
  const expand=get('expand');
  expand.hidden=!document.fullscreenEnabled;
  function syncScreen() {
    const full=!!document.fullscreenElement;
    expand.innerHTML=icon(full?'exit':'full');
    expand.title=full?'Exit full screen':'Full screen';
    expand.setAttribute('aria-label',expand.title);
  }
  document.addEventListener('fullscreenchange',syncScreen);
  expand.onclick=async()=>{
    try {
      if(document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { expand.hidden=true; }
  };

  const backdrop=document.createElement('div');
  backdrop.id='street-views';
  backdrop.setAttribute('aria-hidden','true');
  start.prepend(backdrop);
  const views=document.createElement('div');
  views.id='scenery';
  views.setAttribute('role','group');
  views.setAttribute('aria-label','Title screen scenery');
  views.innerHTML=tool('dusk-view','sunset','Sunset backdrop')+tool('day-view','sun','Daytime backdrop')+tool('night-view','moon','Night backdrop');
  home.append(views);
  const sources=[avenue,sprint,afterdark], frames=[], switches=[...views.children];
  let selected=0, wanted;
  function change(i) {
    wanted=i;
    if(!frames[i]) {
      const photo=new Image();
      frames[i]=photo;
      photo.alt='';
      photo.onload=()=>{
        backdrop.append(photo);
        if(i===wanted) change(i);
      };
      photo.onerror=()=>{frames[i]=null;};
      photo.src=sources[i];
    }
    if(!frames[i].isConnected) return;
    for(const img of backdrop.children) img.classList.toggle('current',img===frames[i]);
    start.classList.add('framed');
  }
  function select(i) {
    selected=i;
    switches.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    change(i);
  }
  switches.forEach((b,i)=>b.onclick=()=>select(i));
  select(0);
  get('slots-menu').querySelector('.hint').textContent='Stored in this browser. Back up your saves before clearing browser data.';
  get('backupSave').textContent='Back up';
  get('restoreSave').textContent='Restore';
  return {
    preview(i){change(i);},
    restore(){change(selected);}
  };
}

// Harbour FM appends its shortcuts during boot. Keep those and the existing
// city bindings as the source of the keyboard guide.
export function prepareGuide() {
  const guide=get('guide'), list=guide.querySelector('dl');
  // The tabbed guide renders the active input type into one shared list.
  guide.querySelector('dl.by-touch')?.remove();
  list.classList.remove('by-keys');
  const original=[...list.children];
  const tabs=document.createElement('div');
  tabs.className='presets';
  tabs.setAttribute('role','group');
  tabs.setAttribute('aria-label','Controls by activity');
  tabs.innerHTML='<button>Free Roam</button><button>On track</button><button>Harbour FM</button>';
  list.before(tabs);
  const rows=(items,keys=false)=>items.map(([shape,label,value])=>{
    const row=document.createElement('div');
    const keycaps=value.split(' ').map(k=>'<kbd>'+k+'</kbd>').join(' ');
    row.innerHTML='<dt>'+icon(shape)+label+'</dt><dd>'+(keys?keycaps:value)+'</dd>';
    return row;
  });
  const icons=['pad','sensitivity','run','interact','brake','camera','map','bag','reset','sound','pause','music','skip','sound','folder'];
  original.forEach((row,i)=>{
    const term=row.querySelector('dt');
    if(i===7) term.textContent='Job board';
    if(icons[i]) term.insertAdjacentHTML('afterbegin',icon(icons[i]));
  });
  const keyboard=[original.slice(0,11),rows([
    ['pad','Steer','A D'],['go','Accelerate','W'],['brake','Brake or reverse','S'],
    ['brake','Handbrake or rear brake','Space'],['reset','Reset vehicle','R'],
    ['camera','Change camera','C'],['pause','Pause','Esc']
  ],true),original.slice(11)];
  const touch=[rows([
    ['pad','Walk or steer','Left stick'],['sensitivity','Look around','Swipe'],
    ['run','Run on foot','Hold Run'],['interact','Enter or interact','Use'],
    ['go','Accelerate','Gas'],['brake','Stop or reverse','Brake'],
    ['camera','Camera','View'],['map','Directions','Map'],['bag','Job board','Jobs'],
    ['reset','Roadside help','Tap the hint']
  ]),rows([
    ['pad','Steer','‹  ›'],['go','Accelerate','Gas'],['brake','Brake or reverse','Brake'],
    ['brake','Drift','Hand / rear brake'],['reset','Reset vehicle','Reset'],
    ['camera','Change camera','View'],['pause','Pause','Pause']
  ]),rows([
    ['music','Play or pause','▶ / Ⅱ'],['skip','Change track','Previous / Next'],
    ['sound','Music volume','Slider'],['folder','Music files','Folder +']
  ])];
  function show(index=0) {
    const controls=document.body.classList.contains('touch')?touch:keyboard;
    [...tabs.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
    list.replaceChildren(...controls[index]);
  }
  [...tabs.children].forEach((b,i)=>b.onclick=()=>show(i));
  return show;
}
