import { circuits } from './circuits.js';

export const levels=['Easy','Medium','Hard','Extreme'];
export const medals=['','Bronze','Silver','Gold'];
export const colours=[
  ['Tangerine',0xff6126],['Lagoon',0x00b7ad],['Orchid',0x914ceb],
  ['Glacier',0xbceaff],['Bullion',0xffba29]
];
// Bronze is the deadline. Silver and gold are measured against total
// driving time, including penalties, even on a delivery with time extensions.
export const challenges=[
  {id:'speed',name:'Speed trap',targets:[6,8,12,16],cash:[25,75,150,300],limits:[118,151,215,278]},
  {id:'stop',name:'Box stop',targets:[4,5,7,10],cash:[30,85,165,340],limits:[124,155,221,300]},
  {id:'slalom',name:'Slalom',targets:[16,25,36,48],cash:[35,95,180,380],limits:[117,174,238,305]},
  {id:'pass',name:'Clean passes',targets:[12,16,20,28],cash:[40,105,205,420],limits:[130,174,238,314]},
  {id:'slide',name:'Sideways',targets:[1800,3200,5000,7500],cash:[45,115,230,460],limits:[135,188,252,330]},
  {id:'express',name:'Last post',targets:[7,10,14,18],cash:[50,125,250,500],limits:[125,173,233,300]}
];
const [inner,coast,harbour]=circuits;

// Rotate the route around the island, including the direction of its bends.
// The two rings and the links between them are symmetric across both axes.
// The projector reverses exactly the same transform as the road markers.
export function route(base,variant) {
  const angle=variant%4*Math.PI/2, a=Math.round(Math.cos(angle)), b=Math.round(Math.sin(angle));
  const flip=variant%8>=4?-1:1;
  const offset=base===coast?-225:base===harbour?206:0;
  const heading=h=>angle+(flip<0?Math.PI-h:h);
  function at(d,side=0) {
    const p=base.at(d+offset,side*flip);
    return {x:a*flip*p.x-b*p.z,z:b*flip*p.x+a*p.z,h:heading(p.h),k:flip*p.k};
  }
  function project(s,x,z,trackOutside=false) {
    const p=base.project(s+offset,flip*(a*x+b*z),a*z-b*x,trackOutside);
    return p && {...p,s:p.s-offset,side:p.side*flip,h:heading(p.h)};
  }
  function turn(s) {
    const t=base.turn(s+offset);
    return {distance:t.distance,k:flip*t.k};
  }
  return {...base,at,project,turn,outline:base.outline.map((_,i)=>at(i*3))};
}
const gate=(s,label,side=0,width=14,depth=0)=>({s,label,side,width,depth});
const range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
export function mission(task,tier=0,variant=0) {
  const {id,name}=task, target=task.targets[tier], cash=task.cash[tier], deadline=task.limits[tier];
  const base=id==='slide'||(id==='express'&&!tier)?inner:id==='express'?harbour:coast;
  const course=route(base,variant), leg=coast.len/4;
  let brief, gates=[], traffic, misses=0, seconds=deadline, hold=0, minSpeed=0, bonus=0;
  const sign=i=>(i+variant)%2?1:-1;
  if(id==='speed') {
    gates=range(target,i=>{
      const speed=(i%2?90:74)+tier*6+((Math.floor(i/2)+variant)%3)*3;
      const s=leg*Math.floor(i/2)+(i%2?375:172);
      return {...gate(s,speed+' km/h',tier?sign(i)*tier*.8:0,14-tier*2),speed};
    });
    brief='Beat all '+target+' speed cameras. Each sign sets a minimum speed. Miss one and repeat the approach.';
  } else if(id==='stop') {
    minSpeed=65+tier*4;
    hold=[1,1.25,1.5,2][tier];
    gates=range(target,i=>gate(leg*Math.floor(i/2)+(i%2?411:165),'STOP '+(i+1),
      sign(i)*(1.4+tier*.55),10-tier*1.5,32-6*tier));
    brief='Reach '+minSpeed+' km/h before each of '+target+' boxes. Stop inside for '+hold+' s, then accelerate again.';
  } else if(id==='slalom') {
    misses=[3,2,1,0][tier];
    const perLeg=[8,9,10,12][tier];
    gates=range(target,i=>gate(Math.floor(i/perLeg)*leg+48+(i%perLeg)*425/(perLeg-1),
      String(i+1),sign(i)*(2.8+tier*.17),6.6-.36*tier));
    brief='Weave through '+target+' gates. '+(misses?'Miss up to '+misses+'.':'Every gate counts.')+' Slow down for corners.';
  } else if(id==='pass') {
    const gap=[60,57,55,50][tier];
    // Stagger traffic across all four lanes so the kerb is never a free pass.
    traffic=range(target+5,i=>({s:48+gap*i,side:sign(i)*(i%4<2?4.85:1.6),
      cruise:6.5+1.1*tier+(i%3)*.26}));
    gates=[gate([1590,2260,3200,4410][tier],'FINISH')];
    brief='Pass '+target+' different cars cleanly and reach the finish. Contact costs the pass.';
  } else if(id==='slide') {
    gates=[gate([1020,1550,2225,3010][tier],'FINISH')];
    brief='Bank '+target.toLocaleString('en-US')+' drift points and reach the finish. Link slides with the handbrake for up to 3×.';
  } else {
    // Place drops on straights. Keep the painted gate clear of the curve.
    let s=0;
    gates=range(target,i=>{
      s+=tier?189:150;
      while(course.turn(s-12).distance<24) s+=6;
      return gate(s,'DROP '+(i+1),sign(i)*(1+tier*.42),11-tier*1.35);
    });
    bonus=16;
    seconds=deadline-bonus*(target-1);
    brief='Make '+target+' deliveries. Start with '+seconds+' s and earn '+bonus+' s per drop. Drive through every marked gate.';
  }
  const distance=gates.at(-1).s+gates.at(-1).depth;
  return {task,id,name,tier,variant,course,target,deadline,cash,seconds,brief,gates,traffic,misses,hold,minSpeed,bonus,distance,
    gold:Math.round(deadline*(.72+tier*.035)),silver:Math.round(deadline*(.86+tier*.02)),
    hour:[14,17.5,18.45,21][tier],rain:tier===3?1:0,weather:['Day','Sunset','Dusk','Wet night'][tier]};
}
export function briefFor(spec,type) {
  return type==='bike'?spec.brief.replace('handbrake','rear brake'):spec.brief;
}
