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
  panel.insertAdjacentHTML('beforeend',`<button id="customise">Garage &amp; customisation</button>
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
    customise.textContent=on?'My garage':'View lobby';
    get('start').scrollTop=0;
  }
  customise.onclick=()=>lobby(!panel.classList.contains('lobby'));
  // The slot picker owns the original buttons and their launch selection.
  // Take the type from its live preview instead of relying on catalogue order.
  const cards=[...grid.children], names=cards.map(b=>b.textContent.split(' $')[0]);
  const keys=cards.map(b=>b.dataset.model);
  const carousel=document.createElement('div');
  carousel.id='browse';
  carousel.innerHTML='<button aria-label="Previous vehicle">‹</button><button aria-label="Next vehicle">›</button>';
  bay.append(carousel);
  [...carousel.children].forEach((b,i)=>b.onclick=()=>{
    const n=keys.indexOf(type);
    cards[(n+(i?1:-1)+keys.length)%keys.length].click();
  });
  grid.insertAdjacentHTML('beforebegin','<div class="garage-row"><b id="collection"></b><span id="credit-note"></span></div>');
  palette.insertAdjacentHTML('beforebegin','<div id="finishes" role="group" aria-label="Paint finish"></div>');
  play.insertAdjacentHTML('beforebegin',`<div class="garage-row" id="receipt" aria-live="polite"></div>
    <div id="purchase"><button id="keep-car"></button></div>`);
  get('purchase').append(play);
  panel.insertAdjacentHTML('beforeend','<div id="garage-help" role="status"></div>');
  const spec=document.createElement('div');
  spec.id='garage-spec';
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
    select();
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
  swatches.forEach((b,i)=>b.addEventListener('click',()=>{
    paint=finish.paints[i];
    render();
  }));
  const previewPaint=f=>f.paints[Math.max(0,finish.paints.indexOf(paint))];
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
    const styling=car?.paint===paint?0:(car?15:0)+finish.cost;
    return price+styling+(repair?repairCost(car):0);
  }
  function render(message='') {
    const car=profile.cars[type], balance=available(), total=quote(), short=total>balance;
    const name=names[keys.indexOf(type)];
    bay.dataset.paint=paint;
    get('vehicle-name').textContent=name;
    get('vehicle-state').textContent=car?'In your garage':'Showroom';
    get('funds').textContent='$'+balance;
    get('collection').textContent=Object.keys(profile.cars).length+' / '+keys.length+' owned';
    get('credit-note').textContent=credit?'Includes $'+credit+' winnings':'Save '+slot;
    cards.forEach((b,i)=>{
      const t=keys[i], owned=!!profile.cars[t];
      b.classList.toggle('for-sale',!owned);
      b.title=names[i]+(owned?' · Owned':' · $'+PRICES[t]);
      b.setAttribute('aria-label',b.title);
      b.setAttribute('aria-pressed',String(t===type));
      b.innerHTML=icons[t]+'<strong>'+names[i]+'</strong><small>'+(owned?'✓':'$'+PRICES[t])+'</small>';
    });
    const speed=Math.round(CARS[type].topSpeed*DRIVE.topSpeed*3.6);
    spec.textContent=speed+' km/h  ·  '+Math.round(100*share({type,fuel:car?.fuel}))+'% fuel  ·  '+Math.round(100*(1-(car?.hurt||0)))+'% condition';
    get('finishes').hidden=palette.hidden=type==='taxi';
    tabs.forEach((b,i)=>{
      const f=finishes[i];
      const price=car?.paint===previewPaint(f)?0:(car?15:0)+f.cost;
      b.textContent=f.name+(price?' $'+price:'');
      b.setAttribute('aria-pressed',String(finish===f));
    });
    swatches.forEach((b,i)=>{
      b.style.background='#'+finish.paints[i].toString(16).padStart(6,'0');
      b.setAttribute('aria-pressed',String(paint===finish.paints[i]));
      b.title=colours[i];
    });
    const action=car?'Apply':'Buy';
    receipt.textContent=short?'Need $'+(total-balance)+' more':total?'Balance after purchase  $'+(balance-total):'Ready for Free Roam';
    if(car?.hurt) {
      const fix=document.createElement('button');
      fix.textContent=repair?'Undo repair':'Repair $'+repairCost(car);
      fix.onclick=()=>{repair=!repair; render();};
      receipt.append(fix);
    } else if(car && car.paint!==paint) {
      const reset=document.createElement('button');
      reset.textContent='Reset paint';
      reset.onclick=select;
      receipt.append(reset);
    }
    keep.hidden=!total || short;
    keep.textContent=action+' $'+total;
    play.disabled=short;
    play.querySelector('b').textContent=short?'$'+total+' required':total?action+' & enter · $'+total:'Enter the city';
    help.textContent=message || (short?'Earn cash from jobs or challenges.':type==='sedan' && finish===finishes[2]?
      'GT includes the rear wing and front splitter.':'Stop at a garage in the city to switch vehicles.');
  }
  function checkout() {
    const total=quote();
    if(slot!==activeSlot() || JSON.stringify(load(slot))!==snapshot || pendingCash(slot)!==credit) {
      read();
      help.textContent='Save changed. Check your selection again.';
      return false;
    }
    if(!total && snapshot!=='null') return true;
    if(total>available()) return false;
    const next={...profile,type,at:Date.now(),money:available()-total,cars:{...profile.cars}};
    next.cars[type]={hurt:0,...profile.cars[type],paint};
    if(repair) Object.assign(next.cars[type],{hurt:0,dents:[],pull:0});
    if(!storeGarage(slot,next)) {
      if(!total) return true;
      help.textContent='Cannot save the purchase. Check browser storage.';
      return false;
    }
    read();
    render('Saved to your garage · $'+total+' paid');
    return true;
  }
  keep.onclick=checkout;
  // Run before the existing play handler so it sees the paid, saved vehicle.
  play.addEventListener('click',e=>{
    if(!checkout()) e.stopImmediatePropagation();
  },true);
  return ()=>{lobby(true);read();};
}
