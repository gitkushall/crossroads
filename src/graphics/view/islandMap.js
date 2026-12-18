import { routeTo, guidance, onIsland } from './directions.js';
import { GARAGES } from '../../shared/solids.js';
import { signalAt } from '../../shared/signals.js';
import { trades } from '../../shared/trades.js';
import { shops, state } from '../../shared/state.js';
import { canopies } from '../world/trees.js';
import { chart, QUAY, streets, junctions, RING, OUTER, parks } from '../../shared/island.js';
import './islandMap.css';

const span=840, scale=1080/span;
const wrench='<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.5 5.5 17 10l-3-3 4.5-4.5A6.5 6.5 0 0 0 10 10L2.8 17.2a2.83 2.83 0 0 0 4 4L14 14a6.5 6.5 0 0 0 7.5-8.5Z"/></svg>';
const panel=document.createElement('aside');
panel.id='island-map';
panel.innerHTML=`
  <button id="chart-toggle" aria-label="Island map" aria-controls="chart-sheet" aria-expanded="false" title="Island map (Tab)">
    <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true">
      <path d="M2 5 9 2l6 3 7-3v17l-7 3-6-3-7 3zM9 2v17M15 5v17"/>
    </svg> Map <kbd>Tab</kbd>
  </button>
  <div id="route-cue" hidden><strong></strong><small></small></div>
  <section id="chart-sheet" hidden>
    <header><strong>Harbour Island</strong><div id="chart-tools">
      <button title="Zoom out" aria-label="Zoom out">−</button><button title="Show whole island">Fit</button><button title="Zoom in" aria-label="Zoom in">+</button>
      <button aria-label="Close map">×</button></div></header>
    <div class="chart-area"><canvas width="1080" height="1080" aria-label="North-up map of the island"></canvas></div>
    <footer><span>You</span><span>Car</span><span>Shops</span><span>Job</span><span>${wrench} Garage</span></footer>
    <p></p>
    <button id="route-job" hidden>Route to job</button>
    <button id="route-clear" hidden>Clear route</button>
  </section>`;
document.body.append(panel);
const toggle=panel.querySelector('#chart-toggle'), sheet=panel.querySelector('section');
const ctx=panel.querySelector('canvas').getContext('2d');
const status=panel.querySelector('p');
const help=matchMedia('(pointer:coarse)').matches ? 'Tap to navigate · Drag to pan' :
  'Click to navigate · Scroll to zoom · Drag to pan';
const cue=panel.querySelector('#route-cue'), clear=panel.querySelector('#route-clear');
const area=panel.querySelector('.chart-area'), jobButton=panel.querySelector('#route-job');
const markers=new Map();
function placeGarages() {
  for(const bay of GARAGES) {
    let button=markers.get(bay);
    if(!button) {
      button=document.createElement('button');
      button.className='bay';
      button.innerHTML=wrench;
      button.title=bay.name;
      button.setAttribute('aria-label','Route to '+bay.name);
      button.onclick=()=>navigate(bay);
      area.append(button);
      markers.set(bay,button);
    }
    // Point back toward the entrance, keeping the road and nearby car visible.
    button.style.left=(50+(bay.x-centreX)*zoom*100/span)+'%';
    button.style.top=(50+(bay.z-centreZ)*zoom*100/span)+'%';
    button.style.transform='translate('+(-50-bay.nx*60)+'%,'+(-50-bay.nz*60)+'%)';
    button.style.setProperty('--angle',Math.atan2(bay.nz,bay.nx)+'rad');
    button.classList.toggle('selected',destination===bay);
  }
}
const gameCanvas=document.querySelector('#c');
let destination, route, line, owner, drive, message='', arrivalTimer;
export const mapOpen=()=>!sheet.hidden;
function setOpen(open,restore=true) {
  drag=null;
  sheet.hidden=!open;
  toggle.setAttribute('aria-expanded',String(open));
  message='';
  if(open) {
    if(document.pointerLockElement) document.exitPointerLock();
    if(last) draw(...last);
  } else if(restore && state.player && !state.player.paused && !state.player.shopping) {
    try { gameCanvas.requestPointerLock?.()?.catch(()=>{}); } catch { /* click the game to retry */ }
  }
}
// Camera drag listens on window. Keep compatibility mouse events inside
// the chart even when a captured pointer leaves its bounds.
panel.addEventListener('mousemove',e=>e.stopPropagation());
toggle.onclick=()=>setOpen(sheet.hidden);
sheet.querySelector('[aria-label="Close map"]').onclick=()=>setOpen(false);
gameCanvas.addEventListener('click',()=>{if(mapOpen()) setOpen(false,false);},true);
addEventListener('keydown',e=>{
  if(!state.player || state.player.shopping || state.player.paused || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
  if(e.code==='Tab' || (e.code==='Escape' && mapOpen())) {
    e.preventDefault();e.stopImmediatePropagation();
    if(!e.repeat) setOpen(sheet.hidden);
  }
},true);
function reset() {
  clearTimeout(arrivalTimer);
  destination=route=line=null;
  cue.hidden=clear.hidden=true;
  message='';
}
clear.onclick=()=>{reset();if(last) draw(...last);};
function navigate(target) {
  reset();
  destination=target;
  updateMap(...last);
  setOpen(false);
}
jobButton.onclick=()=>{if(last?.[3]) navigate({...last[3],job:true});};
function select(x,z) {
  const P=state.player;
  if(!P || !last) return;
  const landmark=parks.find(p=>Math.hypot(x-p.x,z-p.z)<21);
  if(!onIsland(x,z)) {
    message='Choose a spot on the island.';
    draw(...last);return;
  }
  const distance=(a,b)=>Math.hypot(x-a,z-b);
  const shop=shops.filter(s=>distance(s.x,s.z)<5).sort((a,b)=>distance(a.x,a.z)-distance(b.x,b.z))[0];
  const job=last[3];
  let target={x,z,name:'Pinned spot'};
  const bay=GARAGES.find(g=>distance(g.x,g.z)<5);
  if(bay) target=bay;
  else if(job && distance(job.x,job.z)<9) target={...job,job:true};
  else if(P.mode!=='drive' && distance(P.car.cx,P.car.cz)<7) target={x:P.car.cx,z:P.car.cz,name:'Your car'};
  else if(shop) target={x:shop.x+shop.nx,z:shop.z+shop.nz,name:trades[shop.trade][0]};
  else if(landmark) target={x:landmark.x,z:landmark.z-10,name:landmark.name};
  else if(distance(294,335)<17) target={x:294,z:331,name:'Lighthouse'};
  navigate(target);
}
let zoom=1, centreX=0, centreZ=0, drag=null;
function clampPan() {
  const limit=span*.5*(1-1/zoom);
  centreX=Math.max(-limit,Math.min(limit,centreX));
  centreZ=Math.max(-limit,Math.min(limit,centreZ));
  if(last) draw(...last);
}
function zoomAt(factor,x=last?.[0]||0,z=last?.[1]||0) {
  const prior=zoom;
  zoom=Math.max(1,Math.min(4,zoom*factor));
  centreX=x+(centreX-x)*prior/zoom;centreZ=z+(centreZ-z)*prior/zoom;
  clampPan();
}
const [out,fit,plus]=sheet.querySelectorAll('#chart-tools button');
out.onclick=()=>zoomAt(.5);fit.onclick=()=>zoomAt(.1);plus.onclick=()=>zoomAt(2);
function world(e) {
  const r=ctx.canvas.getBoundingClientRect();
  return [centreX+((e.clientX-r.left)/r.width-.5)*span/zoom,centreZ+((e.clientY-r.top)/r.height-.5)*span/zoom];
}
ctx.canvas.addEventListener('wheel',e=>{
  e.preventDefault();e.stopPropagation();zoomAt(e.deltaY<0?1.3:1/1.3,...world(e));
},{passive:false});
ctx.canvas.onpointerdown=e=>{
  if(e.button!==0) return;
  ctx.canvas.setPointerCapture(e.pointerId);
  drag={x:e.clientX,y:e.clientY,cx:centreX,cz:centreZ,moved:false};
};
ctx.canvas.onpointermove=e=>{
  if(!drag) return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(Math.hypot(dx,dy)>4) drag.moved=true;
  if(!drag.moved) return;
  const units=span/zoom/ctx.canvas.getBoundingClientRect().width;
  centreX=drag.cx-dx*units;centreZ=drag.cz-dy*units;clampPan();
};
ctx.canvas.onlostpointercapture=ctx.canvas.onpointercancel=()=>{drag=null;};
ctx.canvas.onpointerup=e=>{
  const pin=drag && !drag.moved;drag=null;
  if(pin) select(...world(e));
};
export function paintRoute(g,large=false) {
  if(!line || !destination) return;
  g.save();g.lineCap=g.lineJoin='round';
  g.beginPath();
  for(const [x,z] of line) g.lineTo(x,z);
  g.strokeStyle='#fff';g.lineWidth=large?7:4;g.stroke();
  g.strokeStyle='#7938dc';g.lineWidth=large?4.6:2.6;g.stroke();
  const [x,z]=route.end;
  dot(g,x,z,large?6:3.4,'#7938dc');
  if(Math.hypot(destination.x-x,destination.z-z)>6) {
    g.setLineDash([2,3]);g.lineWidth=1.6;
    g.beginPath();g.moveTo(x,z);g.lineTo(destination.x,destination.z);g.stroke();
    g.setLineDash([]);dot(g,destination.x,destination.z,large?5:3,'#7938dc');
  }
  g.restore();
}
const blue='#1163da', amber='#ec8718', shop='#b54a69', green='#07834f';
let base, last;
function dot(g,x,z,r,fill,w=1.5) {
  g.fillStyle=fill;g.strokeStyle='white';g.lineWidth=w;
  g.beginPath();g.arc(x,z,r,0,Math.PI*2);g.fill();g.stroke();
}
function label(g,text,x,z,angle=0,size=15) {
  g.save();g.translate(x,z);g.rotate(angle);
  g.textAlign='center';g.textBaseline='middle';
  g.font='bold '+size+'px system-ui';g.lineWidth=3;g.lineJoin='round';
  g.strokeStyle='#fffdf4';g.fillStyle='#274253';
  g.strokeText(text,0,0);g.fillText(text,0,0);g.restore();
}
function background() {
  const c=document.createElement('canvas');c.width=c.height=1080;
  const g=c.getContext('2d');g.setTransform(scale,0,0,scale,540,540);
  chart(g,false,true);
  // Plot the actual planted trees and moorings, once, on the map layer.
  for(const {x,z,s} of canopies) {
    const r=3.6*s;
    g.fillStyle='#6ea169';
    g.beginPath();g.arc(x+.6,z+1,r,0,Math.PI*2);g.fill();
    g.fillStyle='#99c886';
    g.beginPath();g.arc(x,z,r*.9,0,Math.PI*2);g.fill();
  }
  for(let k=0;k<4;k++) {
    g.save();g.rotate(-k*Math.PI/2);
    g.fillStyle='#52717a';g.fillRect(-10,QUAY,20,39);
    g.fillStyle='#ffe3a6';g.fillRect(-7,QUAY+4,14,31);
    for(let i=0;i<3;i++) {
      const x=-208+i*191+k*12,z=QUAY+24+(i+k)%3*14;
      if(Math.abs(x)<40) continue;
      g.fillStyle='#fbf7e1';g.beginPath();g.moveTo(x-6,z-2);g.lineTo(x+3,z-2);
      g.lineTo(x+6,z);g.lineTo(x+3,z+2);g.lineTo(x-6,z+2);g.fill();
    }
    g.restore();
  }
  for(const [x,z] of junctions) dot(g,x,z,4,'#7d929a');
  for(const s of shops) dot(g,s.x,s.z,2.55,shop,.85);
  label(g,'NORTH QUAY',78,-395);
  label(g,'SOUTH QUAY',-78,395);
  label(g,'WEST QUAY',-395,-78,-Math.PI/2);
  label(g,'EAST QUAY',395,78,Math.PI/2);
  label(g,'Coast Road',74,-OUTER);
  label(g,'Inner Ring',-74,RING);
  label(g,'Lighthouse',274,352);
  dot(g,294,335,6,'#d34933');
  for(const park of parks) {
    const {x,z,name}=park;
    const near=GARAGES.find(a=>Math.abs(a.x-x)<70 && Math.abs(a.z-z)<55);
    const dy=near?(near.z<z?24:-24):20;
    dot(g,x,z,10,'#33745b',2);
    g.fillStyle='#fffde9';
    g.beginPath();g.moveTo(x,z-7);g.lineTo(x-5,z+3);g.lineTo(x+5,z+3);g.fill();
    g.fillRect(x-1,z+3,2,3);
    label(g,name,x,z+dy,0,13);
  }
  label(g,'N',361,-382,0,22);
  g.fillStyle='#163947';g.beginPath();g.moveTo(361,-368);g.lineTo(371,-340);
  g.lineTo(361,-347);g.lineTo(351,-340);g.fill();
  g.fillRect(-384,366,100,4);label(g,'100 m',-334,350);
  return c;
}
function draw(x,z,h,to) {
  base??=background();
  ctx.save();ctx.setTransform(scale*zoom,0,0,scale*zoom,540,540);
  ctx.translate(-centreX,-centreZ);
  ctx.drawImage(base,-span/2,-span/2,span,span);
  if(zoom>=2) {
    for(const street of streets) {
      const {x,z,h}=street.at(street.len*.5);
      label(ctx,street.name,x,z,Math.atan(Math.tan(h)),Math.max(6,18/zoom));
    }
  }
  if(zoom>1.4) {
    for(const [j,[a,b]] of junctions.entries()) for(const side of [-1,1]) {
      const ink={R:'#ca3534',Y:'#f6a51c',G:'#10945d'};
      dot(ctx,a+side*9,b,2.7,ink[signalAt(j,1)],.8);
      dot(ctx,a,b+side*9,2.7,ink[signalAt(j,0)],.8);
    }
  }
  const P=state.player;
  if(P.mode!=='drive') dot(ctx,P.car.cx,P.car.cz,7,amber,2);
  paintRoute(ctx,true);
  if(to) dot(ctx,to.x,to.z,7,green,2);
  placeGarages();
  jobButton.hidden=!to || !!destination?.job;
  ctx.translate(x,z);ctx.rotate(h);
  ctx.fillStyle=blue;ctx.strokeStyle='white';ctx.lineWidth=2.6;ctx.lineJoin='round';
  ctx.beginPath();ctx.moveTo(13,0);ctx.lineTo(-9,9);ctx.lineTo(-5,0);ctx.lineTo(-9,-9);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.restore();
  status.textContent=message || (destination ? 'Route to '+destination.name : help);
}
export function updateMap(x,z,h,to,radar) {
  const P=state.player;
  if(P!==owner) {reset();zoom=1;centreX=centreZ=0;owner=P;setOpen(false,false);}
  if(!P) return;
  // The HUD also passes the nearest repair suggestion through the job slot.
  if(GARAGES.includes(to)) to=null;
  last=[x,z,h,to];
  if(destination?.job) {
    if(!to) reset();
    else if(to.x!==destination.x || to.z!==destination.z || to.name!==destination.name) {
      destination={...to,job:true};
      route=null;
    }
  }
  if(P.shopping || P.paused) setOpen(false,false);
  if(destination) {
    const bay=GARAGES.includes(destination);
    if(!route || drive!==(P.mode==='drive')) {
      drive=P.mode==='drive';
      route=routeTo(destination.x,destination.z,drive,bay);
    }
    if(route) {
      line=route.path(x,z);
      const {action,metres}=guidance(line,h,drive);
      const [gx,gz]=route.end;
      const remaining=Math.hypot(destination.x-gx,destination.z-gz);
      // Match the mechanic's service zone and stopped speed in gameplay.
      const inBay=bay && drive && Math.abs(P.car.cx-destination.x)<3.6 &&
        Math.abs(P.car.cz-destination.z)<3.6;
      const arrived=bay && drive ? inBay && Math.abs(P.car.v)<.6 : metres<=(drive?8:3);
      const walk=arrived && drive && !bay && remaining>7;
      let instruction=action;
      if(walk) instruction='Continue on foot';
      else if(arrived) instruction=inBay ? 'Arrived at the mechanic' : 'Arrived';
      else if(inBay) instruction='Stop in the bay';
      else if(bay && drive && metres<=18) {
        const turn=Math.atan2(-destination.nz,-destination.nx)-h;
        instruction=Math.cos(turn)>.75 ? 'Drive into the bay' :
          Math.cos(turn)<-.75 ? 'Turn around' : (Math.sin(turn)>0?'Bay on the right':'Bay on the left');
      }
      cue.hidden=clear.hidden=false;
      cue.querySelector('strong').textContent=instruction;
      cue.querySelector('small').textContent=(destination.job?'Job · ':'')+destination.name+' · '+
        (walk ? Math.round(remaining)+' m on foot' : metres+' m');
      if(arrived && !walk) {
        line=route=destination=null;clear.hidden=true;
        arrivalTimer=setTimeout(()=>{cue.hidden=true;},4500);
      }
      if(radar) paintRoute(radar);
    } else reset();
  }
  if(mapOpen()) draw(...last);
}
