import { QUAY, CORNER, LOCAL_HALF, roadDistance, localDistance, junctionDistance, streetDistance } from '../../shared/island.js';
import { WALLS, PARKED, postsNear } from '../../shared/solids.js';
import { CW_IN, CW_OUT, HALF, SIDE } from '../../shared/layout.js';

// One metre cells. The unused outer row keeps all neighbour lookups in bounds.
const width=QUAY*2+1, count=width*width;
const cell=(x,z)=>(Math.round(z)+QUAY)*width+Math.round(x)+QUAY;
const point=i=>[i%width-QUAY,Math.floor(i/width)-QUAY];
export const onIsland=(x,z)=>Math.max(Math.abs(x),Math.abs(z))<=QUAY &&
  Math.min(Math.abs(x),Math.abs(z))<=CORNER;
const fields=[];
function terrain(drive) {
  const cost=new Uint8Array(count), clearance=drive?1.45:.55;
  for(let x=1-QUAY;x<QUAY;x++) for(let z=1-QUAY;z<QUAY;z++) {
    if(!onIsland(x,z)) continue;
    const a=Math.abs(x), b=Math.abs(z), d=streetDistance(x,z);
    const along=junctionDistance(a,b);
    let crossing=along>=CW_IN && along<=CW_OUT;
    if(!drive && localDistance(x,z)<LOCAL_HALF) {
      const main=roadDistance(a,b);
      crossing=main>HALF && main<SIDE;
    }
    // Drivers can leave parking areas. Through trips strongly prefer the road.
    cost[cell(x,z)]=drive ? (d<HALF-1 ? 10 : 160) :
      d<HALF ? (crossing ? 11 : 55) : d<=SIDE ? 10 : 13;
  }
  function block(x,z,X,Z) {
    for(let a=Math.max(-QUAY,Math.ceil(x-clearance));a<=Math.min(QUAY,X+clearance);a++)
      for(let b=Math.max(-QUAY,Math.ceil(z-clearance));b<=Math.min(QUAY,Z+clearance);b++)
        cost[cell(a,b)]=0;
  }
  for(const wall of WALLS) block(...wall);
  for(const c of PARKED) {
    const cos=Math.abs(Math.cos(c.h)), sin=Math.abs(Math.sin(c.h));
    const dx=(c.L*cos+c.W*sin)/2, dz=(c.W*cos+c.L*sin)/2;
    block(c.cx-dx,c.cz-dz,c.cx+dx,c.cz+dz);
  }
  const posts=new Set();
  for(let x=-QUAY;x<=QUAY;x+=8) for(let z=-QUAY;z<=QUAY;z+=8)
    for(const p of postsNear(x,z)) posts.add(p);
  for(const {x,z,rad} of posts) block(x-rad,z-rad,x+rad,z+rad);
  return cost;
}
function nearest(x,z,valid) {
  if(!Number.isFinite(x) || !Number.isFinite(z)) return -1;
  let best=-1, distance=Infinity;
  const cx=Math.round(x),cz=Math.round(z);
  function visit(a,b) {
    if(Math.abs(a)>QUAY || Math.abs(b)>QUAY) return;
    const i=cell(a,b);
    if(!valid(i)) return;
    const d=(a-x)**2+(b-z)**2;
    if(d<distance || (d===distance && i<best)) {distance=d;best=i;}
  }
  // Search one square rim at a time. Unseen cells are at least r+.5 m
  // away, even when the player is between two grid points.
  for(let r=0;r<=QUAY+Math.max(Math.abs(cx),Math.abs(cz));r++) {
    for(let a=cx-r;a<=cx+r;a++) {
      visit(a,cz-r);
      if(r) visit(a,cz+r);
    }
    for(let b=cz-r+1;b<cz+r;b++) {
      visit(cx-r,b);
      visit(cx+r,b);
    }
    if(distance<(r+.5)**2) break;
  }
  return best;
}
const steps=[1,-1,width,-width,width+1,width-1,1-width,-width-1];
// Work backwards once per destination. Following the next links reroutes
// immediately from any new location without another search on each frame.
export function routeTo(x,z,drive,intoBay=false) {
  const costs=fields[+drive]??=terrain(drive);
  // A garage has an open driveway. Keep the high pavement cost so the
  // approach stays on the road until the turn into the unobstructed bay.
  const goal=nearest(x,z,i=>drive && !intoBay ? costs[i]===10 : costs[i]>0);
  if(goal<0) return null;
  const next=new Int32Array(count).fill(-1), dist=new Int32Array(count).fill(2147483647);
  const queue=[[goal]];
  dist[goal]=0;next[goal]=goal;
  // Settle only as far as the player's current cell. Retain the frontier
  // so a detour extends the same search, with the same tie-breaking order.
  let cursor=0;
  function extend(target) {
    while(cursor<queue.length && dist[target]>=cursor) {
      const d=cursor++;
      const bucket=queue[d];
      if(!bucket) continue;
      for(const i of bucket) {
        if(d!==dist[i]) continue;
        for(let k=0;k<steps.length;k++) {
          const step=steps[k], j=i+step;
          if(!costs[j]) continue;
          const diagonal=k>=4;
          if(diagonal) {
            const row=Math.sign(step)*width;
            if(!costs[i+row] || !costs[j-row]) continue;
          }
          const alt=d+Math.round((costs[i]+costs[j])*(diagonal ? .7071 : .5));
          if(alt>=dist[j]) continue;
          dist[j]=alt;next[j]=i;
          (queue[alt]??=[]).push(j);
        }
      }
      queue[d]=null;
    }
  }
  return {end:point(goal),path(px,pz) {
    let i=onIsland(px,pz)?cell(px,pz):-1;
    if(!costs[i]) i=nearest(px,pz,j=>costs[j]>0);
    if(i<0) return [point(goal)];
    extend(i);
    if(next[i]<0) i=nearest(px,pz,j=>next[j]>=0);
    const line=[[px,pz]];
    while(i!==goal) {
      line.push(point(i));
      i=next[i];
    }
    line.push(point(goal));
    return line;
  }};
}

export function guidance(line,heading,drive) {
  let length=0;
  const distances=[0];
  for(let i=1;i<line.length;i++) {
    length+=Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]);
    distances.push(length);
  }
  const bearing=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0]);
  const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const reach=drive?12:6;
  const ahead=line.find((_,i)=>distances[i]>=reach) || line.at(-1);
  const diff=angle(bearing(line[0],ahead)-heading);
  let action='Continue straight';
  if(Math.abs(diff)>2.45) action='Turn around';
  else if(Math.abs(diff)>.7) action=diff>0?'Turn right':'Turn left';
  else {
    for(let i=reach;i+reach<line.length;i++) {
      const turn=angle(bearing(line[i],line[i+reach])-bearing(line[i-reach],line[i]));
      if(Math.abs(turn)<1) continue;
      action=(turn>0?'Right':'Left')+' in '+Math.round(distances[i])+' m';
      break;
    }
  }
  return {action,metres:Math.round(length)};
}
