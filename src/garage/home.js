import { activeSlot, load } from '../gameplay/player/save.js';
import { PRICES, CARS, START_MONEY, BIKE_PAINT, DRIVE } from '../gameplay/player/settings.js';
import { repairCost } from '../gameplay/player/damage.js';
import { share } from '../gameplay/player/fuel.js';
import { pendingCash, storeGarage } from '../race/rewards.js';
import { finishes, finishOf } from '../shared/finishes.js';
import './home.css';

const colours=['Red','Blue','Green','Orange','Silver','White','Black'];
const get=id=>document.getElementById(id);
const carIcon=(roof,wheel=2.3)=>`<svg viewBox="0 0 48 21" aria-hidden="true">
  <path d="M3 15V9${roof} 43 10Q46 11 46 15H3Z"/>
  <circle cx="11" cy="15" r="${wheel}"/><circle cx="37" cy="15" r="${wheel}"/></svg>`;
const icons={
  kestrel:carIcon('L15 4 24 4 32 9'),vortex:carIcon('V6H13L20 4H26L33 9',2.7),
  sedan:carIcon('L10 8 17 3H28L36 9'),hatch:carIcon('L6 3H26L35 9'),
  taxi:carIcon('L10 8 17 4H19V1H25V4H28L36 9'),
  suv:carIcon('V3H29L35 9',3),pickup:carIcon('H19V3H29L34 9',3),
  van:carIcon('V2H33L40 10'),
  bike:'<svg viewBox="0 0 48 21" aria-hidden="true"><circle cx="12" cy="14" r="5"/><circle cx="36" cy="14" r="5"/><path d="M12 14L22 7H30L23 15H12M36 14L28 2H24M22 7L8 5"/></svg>'
};

export function installGarage(panel) {
  const bay=get('display-bay'), grid=get('pickCar'), palette=get('pickPaint'), play=get('play');
  const heading=panel.querySelector('h2');
  heading.innerHTML='My garage <small id="funds"></small>';
  panel.insertAdjacentHTML('beforeend',`<button id="customise">My garage</button>
    <button id="orbit" aria-label="Automatic camera orbit" title="Automatic camera orbit"></button>`);
  const orbit=get('orbit'), customise=get('customise');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  function auto(on) {
    orbit.setAttribute('aria-pressed',String(on));
    orbit.innerHTML=on?'Ⅱ':'▶';
    orbit.hidden=motion.matches;
  }
  auto(!motion.matches);
  motion.addEventListener('change',()=>auto(!motion.matches));
  orbit.onclick=()=>auto(orbit.getAttribute('aria-pressed')!=='true');
  function lobby(on) {
    panel.classList.toggle('lobby',on);
    panel.querySelector('.home-back').textContent=on?'← Saves':'← Lobby';
    get('start').scrollTop=0;
  }
  customise.onclick=()=>{
    lobby(false);
    const owned=profile.cars[type]?type:profile.type || 'bike';
    const card=cards[keys.indexOf(owned)];
    card.click();
    card.focus({preventScroll:true});
    if(grid.scrollWidth>grid.clientWidth) {
      const offset=card.getBoundingClientRect().left-grid.getBoundingClientRect().left;
      grid.scrollLeft+=offset+(card.offsetWidth-grid.clientWidth)/2;
    }
  };
  panel.querySelector('.home-back').addEventListener('click',e=>{
    if(panel.matches('.lobby,.race-config,.challenge-config')) return;
    e.stopImmediatePropagation();
    lobby(true);
    select();
    customise.focus({preventScroll:true});
  },true);
  // The slot picker owns the original buttons and their launch selection.
  // Take the type from its live preview instead of relying on catalogue order.
  const cards=[...grid.children], names=cards.map(b=>b.textContent.split(' $')[0]);
  const keys=cards.map(b=>b.dataset.model);
  const carousel=document.createElement('div');
  carousel.id='browse';
  carousel.innerHTML='<button aria-label="Previous vehicle">‹</button><div id="catalogue" role="group" aria-label="Browse vehicles"></div><button aria-label="Next vehicle">›</button>';
  panel.append(carousel);
  const rail=get('catalogue');
  const order=['bike',...keys.filter(t=>t!=='bike')];
  const lock='<svg viewBox="0 0 20 22" aria-hidden="true"><path d="M5 10V7a5 5 0 0 1 10 0v3" fill="none" stroke="currentColor" stroke-width="2.5"/><rect x="2" y="9" width="16" height="12" rx="3" fill="currentColor"/><path d="M10 13v4" stroke="#111b2e" stroke-width="2.5"/></svg>';
  const tiles=order.map(t=>{
    const b=document.createElement('button'), i=keys.indexOf(t);
    b.dataset.model=t;
    b.innerHTML='<img alt="" draggable="false" src="/vehicles/'+t+'.webp"><strong>'+names[i]+'</strong><small>'+lock+'<span>$'+PRICES[t]+'</span></small>';
    b.onclick=()=>cards[i].click();
    rail.append(b);
    return b;
  });
  const arrows=carousel.querySelectorAll(':scope > button');
  arrows.forEach((b,i)=>b.onclick=()=>{
    const n=order.indexOf(type);
    tiles[(n+(i?1:-1)+order.length)%order.length].click();
  });
  function centreTile(){
    if(!panel.classList.contains('lobby')) return;
    const tile=tiles[order.indexOf(type)];
    rail.scrollLeft=tile.offsetLeft+(tile.offsetWidth-rail.clientWidth)/2;
  }
  window.addEventListener('resize',centreTile);
  grid.insertAdjacentHTML('beforebegin','<div class="garage-row"><b id="collection"></b><span id="credit-note"></span></div>');
  palette.insertAdjacentHTML('beforebegin','<div id="finishes" role="group" aria-label="Paint finish"></div>');
  play.insertAdjacentHTML('beforebegin',`<div class="garage-row" id="receipt" aria-live="polite"></div>
    <div id="purchase"><button id="keep-car"></button></div>`);
  get('purchase').append(play);
  panel.insertAdjacentHTML('beforeend','<div id="garage-help" role="status"></div>');
  const spec=document.createElement('div');
  spec.id='garage-spec';
  spec.setAttribute('role','status');
  bay.querySelector('.vehicle-heading').append(spec);
  const keep=get('keep-car'), receipt=get('receipt'), help=get('garage-help');
  let slot,profile,credit,type,paint,finish,snapshot,repair=false;
  const available=()=>profile.money+credit;
  function read() {
    slot=activeSlot();
    const saved=load(slot);
    snapshot=JSON.stringify(saved);
    profile=saved || {money:START_MONEY,bag:[],lesson:0,cars:{bike:{paint:BIKE_PAINT,hurt:0}}};
    credit=pendingCash(slot);
    cards[keys.indexOf(profile.type || 'bike')].click();
  }
  function select() {
    type=bay.dataset.type;
    const colour=type==='kestrel'?1:type==='vortex'?3:0;
    paint=profile.cars[type]?.paint ?? (type==='taxi'?0xf2c200:finishes[0].paints[colour]);
    finish=finishOf(paint);
    repair=false;
    render();
  }
  cards.forEach(b=>b.addEventListener('click',select));
  const swatches=[...palette.children];
  // The starter bike has its own orange. Keep that swatch available so
  // trying another colour and returning to orange costs nothing.
  function colourAt(f,i) {
    if(type==='bike' && profile.cars.bike.paint===BIKE_PAINT && f===finishes[0] && i===3) return BIKE_PAINT;
    return f.paints[i];
  }
  swatches.forEach((b,i)=>b.addEventListener('click',()=>{
    paint=colourAt(finish,i);
    render();
  }));
  const previewPaint=f=>f===finish?paint:colourAt(f,paint===BIKE_PAINT?3:Math.max(0,finish.paints.indexOf(paint)));
  const repaintCost=(value,f)=>{
    const car=profile.cars[type];
    return car?.paint===value?0:(car?15:0)+f.cost;
  };
  const tabs=finishes.map(f=>{
    const b=document.createElement('button');
    b.textContent=f.name;
    b.onclick=()=>{
      paint=previewPaint(f);
      finish=f;
      render();
    };
    get('finishes').append(b);
    return b;
  });
  function quote() {
    const car=profile.cars[type];
    const price=car?0:PRICES[type];
    return price+repaintCost(paint,finish)+(repair?repairCost(car):0);
  }
  function render(message='') {
    const car=profile.cars[type], balance=available(), total=quote(), short=total>balance;
    const name=names[keys.indexOf(type)];
    bay.dataset.paint=paint;
    get('vehicle-name').textContent=name;
    get('vehicle-state').innerHTML=car?'Owned':lock+' Locked · $'+PRICES[type];
    get('funds').textContent='$'+balance;
    const count=Object.keys(profile.cars).length;
    get('collection').textContent=count+' vehicle'+(count===1?'':'s')+' owned';
    get('credit-note').textContent=credit?'Includes $'+credit+' winnings':'Save '+slot;
    cards.forEach((b,i)=>{
      const t=keys[i], owned=!!profile.cars[t];
      b.hidden=!owned;
      b.title=names[i];
      b.setAttribute('aria-label',b.title);
      b.setAttribute('aria-pressed',String(t===type));
      b.innerHTML=owned?icons[t]+'<strong>'+names[i]+'</strong>':'';
    });
    tiles.forEach((b,i)=>{
      const t=order[i], owned=!!profile.cars[t];
      b.tabIndex=t===type?0:-1;
      b.querySelector('small').hidden=owned;
      b.setAttribute('aria-label',names[keys.indexOf(t)]+(owned?', owned':', locked, $'+PRICES[t]));
      b.setAttribute('aria-pressed',String(t===type));
    });
    requestAnimationFrame(centreTile);
    const speed=Math.round(CARS[type].topSpeed*DRIVE.topSpeed*3.6);
    spec.textContent=car?speed+' km/h  ·  '+Math.round(100*share({type,fuel:car.fuel}))+'% fuel  ·  '+Math.round(100*(1-(car.hurt||0)))+'% condition':
      short?'Earn $'+(total-balance)+' more from jobs or challenges':speed+' km/h  ·  $'+(balance-total)+' left after purchase';
    get('finishes').hidden=palette.hidden=type==='taxi';
    tabs.forEach((b,i)=>{
      const f=finishes[i];
      const price=repaintCost(previewPaint(f),f);
      b.textContent=f.name+(price?' $'+price:'');
      b.setAttribute('aria-pressed',String(finish===f));
    });
    swatches.forEach((b,i)=>{
      const value=colourAt(finish,i);
      b.style.background='#'+value.toString(16).padStart(6,'0');
      b.setAttribute('aria-pressed',String(paint===value));
      const cost=repaintCost(value,finish);
      b.title=colours[i]+(cost?' · $'+cost:' · Current paint');
      b.setAttribute('aria-label',b.title);
    });
    const repaint=car && car.paint!==paint;
    receipt.textContent=short?'Need $'+(total-balance)+' more':total?'Balance after changes  $'+(balance-total):'Ready for Free Roam';
    if(car?.hurt) {
      const fix=document.createElement('button');
      fix.textContent=repair?'Undo repair':'Repair $'+repairCost(car);
      fix.onclick=()=>{repair=!repair; render();};
      receipt.append(fix);
    }
    if(repaint) {
      const reset=document.createElement('button');
      reset.textContent='Reset paint';
      reset.onclick=()=>{
        paint=car.paint;
        finish=finishOf(paint);
        render();
      };
      receipt.append(reset);
    }
    keep.hidden=!total;
    keep.disabled=short;
    keep.textContent=short?'Need $'+(total-balance)+' more':(car?'Apply':'Buy')+' · $'+total;
    play.hidden=!!total;
    play.disabled=!!total;
    play.querySelector('b').textContent='Enter the city';
    let hint='Choose a colour to preview it. Repaints start at $15.';
    if(type==='taxi') hint='The taxi keeps its yellow paint.';
    if(type==='sedan' && finish===finishes[2]) hint='GT includes the rear wing and front splitter.';
    if(short) hint='Earn cash from jobs or challenges.';
    if(repaint && repair) hint='Paint $'+repaintCost(paint,finish)+' + repair $'+repairCost(car);
    help.textContent=message || hint;
  }
  function checkout() {
    const total=quote();
    if(slot!==activeSlot() || JSON.stringify(load(slot))!==snapshot || pendingCash(slot)!==credit) {
      read();
      spec.textContent=help.textContent='Save changed. Check your selection again.';
      return false;
    }
    if(!total && snapshot!=='null') return true;
    if(total>available()) return false;
    const next={...profile,type,at:Date.now(),money:available()-total,cars:{...profile.cars}};
    next.cars[type]={hurt:0,...profile.cars[type],paint};
    if(repair) Object.assign(next.cars[type],{hurt:0,dents:[],pull:0});
    if(!storeGarage(slot,next)) {
      if(!total) return true;
      spec.textContent=help.textContent='Cannot save the purchase. Check browser storage.';
      return false;
    }
    read();
    render('Saved to your garage · $'+total+' paid');
    return true;
  }
  keep.onclick=()=>{
    if(checkout()) {
      spec.textContent=panel.classList.contains('lobby')?'Added to My garage':spec.textContent;
      play.focus({preventScroll:true});
    }
  };
  // Run before the existing play handler so it sees the paid, saved vehicle.
  play.addEventListener('click',e=>{
    if(!profile?.cars[type] || quote() || !checkout()) e.stopImmediatePropagation();
  },true);
  return ()=>{lobby(true);read();};
}
