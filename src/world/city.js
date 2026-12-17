import { WALLS, PARKED, HOME } from '../game/solids.js';
import * as T from 'three';
import { shops } from '../state.js';
import { HALF, CURB_HEIGHT, clamp, PI, rint, SHOP_FLOOR, pick, rnd, SIDE, rot, PLAZA, VIS } from '../core/layout.js';
import { GB, tex, grain, UBOX, col, UCYL, Q, UP, M, V, S } from '../core/build.js';
import { addMesh, MAT, FACADE_MATS, LOT_MATS } from './materials.js';
import { CARGEO, PAINTS, VT, WHEEL_LOW } from '../traffic/carModels.js';

// ---------- city blocks (built directly in world space) ----------
const ROOFC = [0xb8b8b4, 0x9a9b98, 0xd2d0c8, 0x7b7d7c, 0x8c8478, 0xc9c1ad, 0x6f7a6a, 0xe0e0dc, 0x5f6466];
// Street shops share a sign and mural atlas. Local +z points out toward the road.

export const trades = [
  ['Juniper', 'COFFEE   •   PASTRIES', '#20564b', '#efaf56'],
  ['Volt', 'AUDIO   &   ELECTRONICS', '#193755', '#65cbd4'],
  ['Marigold', 'CLOTHING   •   GOODS', '#8e3942', '#ffc47a'],
  ['Oliva', 'TRATTORIA   •   PIZZA', '#b34627', '#ffd979'],
  ['Chapter', 'BOOKS   &   PRINTS', '#403450', '#efa783'],
  ['Fleur', 'FLOWERS   •   PLANTS', '#546638', '#f89891']
];
function market() {
  const frames=new GB(), art=new GB(), inside=new GB(), glass=new GB();
  const atlas=tex(2048,2048,g=>{
    for (let i=0;i<trades.length;i++) {
      const [name,sub,bg,accent]=trades[i];
      g.save(); g.translate(0,i*256);
      g.fillStyle=bg; g.fillRect(0,0,1024,256);
      g.strokeStyle=accent; g.lineWidth=4; g.strokeRect(16,14,992,228);
      g.textAlign='center'; g.fillStyle='#fff3d6';
      g.font=i===1?'bold 146px sans-serif':'bold 146px Georgia,serif';
      g.fillText(name,512,155,850);
      g.font='bold 34px sans-serif'; g.fillStyle=accent; g.fillText(sub,512,214);
      for(const x of [80,944]) {
        g.save(); g.translate(x,126); g.rotate(PI/4); g.fillRect(-15,-15,30,30); g.restore();
      }
      g.restore();
      // Painted sun, layered hills and flowering branches in a stone arch
      g.save(); g.translate(1024+i%2*512,Math.floor(i/2)*640);
      g.fillStyle='#e6cca2'; g.fillRect(0,0,512,640);
      g.beginPath(); g.arc(256,257,234,PI,2*PI); g.lineTo(490,620); g.lineTo(22,620); g.closePath(); g.clip();
      g.fillStyle=bg; g.fillRect(0,0,512,640);
      g.fillStyle=accent; g.beginPath(); g.arc(260,217,107,0,2*PI); g.fill();
      for(let j=0;j<5;j++) {
        g.fillStyle=['#ebb773','#c76444','#903c36','#266461','#123e44'][j];
        g.beginPath(); g.moveTo(0,640); g.lineTo(0,250+j*58);
        g.bezierCurveTo(190,120+j*100,305,520-j*35,512,210+j*72); g.lineTo(512,640); g.fill();
      }
      for(const side of [-1,1]) {
        g.save(); g.translate(256+side*65,640); g.scale(side,1);
        for(let j=0;j<17;j++) {
          g.save(); g.translate(145*Math.sin(j*.13),-j*28); g.rotate(j%2?-.7:.85);
          g.fillStyle=['#ffd792','#9bad78','#ffe3ba'][j%3];
          g.beginPath(); g.ellipse(0,-34,12,42,0,0,2*PI); g.fill(); g.restore();
        }
        g.restore();
      }
      g.restore();
    }
    grain(g,2048,2048,12);
  });
  const round=new T.SphereGeometry(1,9,6).toNonIndexed();
  let serial=rint(0,5);
  function frontage(ax,az,bx,bz,h) {
    const len=Math.hypot(bx-ax,bz-az), ux=(bx-ax)/len, uz=(bz-az)/len;
    const nx=-uz,nz=ux, angle=Math.atan2(nx,nz);
    const pos=(u,d)=>({x:ax+ux*u+nx*d,z:az+uz*u+nz*d});
    const box=(b,u,y,d,w,H,D,c,rx=0)=>{
      const {x,z}=pos(u,d); b.put(UBOX,x,y,z,angle,w,H,D,c,rx);
    };
    function panel(b,u,y,d,w,H,x=0,v=0,W=1,V=1) {
      const a=pos(u-w/2,d), e=pos(u+w/2,d);
      const l=(x+2)/2048,r=(x+W-2)/2048,t=1-(v+2)/2048,f=1-(v+V-2)/2048;
      b.quad([a.x,y,a.z],[e.x,y,e.z],[e.x,y+H,e.z],[a.x,y+H,a.z],[[l,f],[r,f],[r,t],[l,t]],0xffffff);
    }
    const stone=0xead5af, gold=0xc49551, dark=0x302921;
    for(const [y,H,D] of [[4,.23,.42],[4.2,.14,.59],[h-.53,.18,.38],[h-.22,.29,.64]])
      box(frames,len/2,y,0,len,H,D,stone);
    for(let j=.32;j<len;j+=.63) box(frames,j,h-.73,.1,.27,.23,.27,stone);
    const end= Math.hypot(ax,az)<Math.hypot(bx,bz) ? 0 : len;
    const margin=3.25, mural=end===0?margin/2:len-margin/2;
    box(frames,mural,2,-.12,margin,4,.24,stone);
    const pattern=serial%6;
    panel(art,mural,.16,.035,margin-.24,3.65,1024+pattern%2*512,Math.floor(pattern/2)*640,512,640);
    const count=Math.max(1,Math.round((len-margin)/8)), width=(len-margin)/count;
    for(let j=0;j<count;j++) {
      const u=(end===0?margin:0)+(j+.5)*width, half=width/2;
      const i=serial++%6, paint=parseInt(trades[i][2].slice(1),16), accent=parseInt(trades[i][3].slice(1),16);
      const windowWidth=half-1;
      function oval(a,y,d,w,H,D,c) {
        const {x,z}=pos(a,d);
        inside.put(round,x,y,z,angle,w,H,D,c);
      }
      shops.push({...pos(u,0),nx,nz,paint,accent,trade:i,half:half-.12});
      box(inside,u,2,-3,width,4,.14,0xd1a67b);
      box(inside,u,SHOP_FLOOR-.04,-1.5,width,.08,3,0x987457);
      box(inside,u,3.55,-1.5,width,.12,3,0xfbe7cd);
      box(inside,u,3.45,-1.7,width*.7,.08,.24,0xffe2a5);
      box(inside,u,.54,-2.25,2,.99,.62,paint);
      box(inside,u,1.05,-2.25,2.15,.09,.73,0xe9bd85);
      box(inside,u+.47,1.24,-2.2,.39,.32,.15,dark);
      box(frames,u,3.46,0,width,.97,.28,paint);
      panel(art,u,3.05,.155,width-.39,.83,0,i*256,1024,256);
      box(frames,u,2.78,0,1.68,.43,.17,paint);
      for(const side of [-1,1]) {
        const edge=u+side*(half-.12), center=u+side*(.78+windowWidth/2);
        box(inside,edge,1.9,-1.5,.18,3.8,3,0xb78e69);
        box(frames,edge,1.95,.04,.26,3.9,.34,stone);
        for(const y of [.24,2.97,3.86]) box(frames,edge,y,.06,.35,.18,.42,stone);
        box(frames,u+side*.74,1.48,0,.15,2.96,.22,paint);
        box(frames,center,.32,0,windowWidth,.64,.19,paint);
        box(frames,center,.67,.03,windowWidth,.09,.29,gold);
        box(frames,center,2.52,0,windowWidth,.07,.14,gold);
        box(frames,center,1.76,0,.05,2.48,.1,paint);
        panel(glass,center,.68,.015,windowWidth,2.31);
        box(inside,center,.65,-.63,windowWidth,.12,.86,0x754937);
        const n=Math.max(2,Math.floor(windowWidth/.5));
        if(i===2) box(inside,center,2.13,-.6,windowWidth,.045,.045,gold);
        for(let k=0;k<n;k++) {
          const a=center+((k+.5)/n-.5)*windowWidth;
          const c=pick([0xd58242,0x3e706c,0xffdea5,0xd94e44,0xa0bbc7,accent]);
          if(i===2) {
            box(inside,a,1.97,-.6,.028,.32,.03,gold);
            box(inside,a,1.52,-.6,.32,.67,.21,c);
            box(inside,a,1.78,-.6,.46,.18,.23,c);
          } else if(i===1) {
            box(inside,a,.94,-.65,.42,.35,.08,dark);
            box(inside,a,.94,-.6,.38,.31,.015,c);
            box(inside,a,.74,-.5,.43,.04,.32,dark);
          } else if(i===5) {
            box(inside,a,.87,-.57,.29,.32,.28,0xb75b39);
            for(let f=0;f<6;f++) {
              const x=a+rnd(-.16,.16), y=rnd(1.2,1.6);
              box(inside,x,(1+y)/2,-.57,.025,y-1,.03,0x38744f);
              box(inside,x,y,-.57,.12,.12,.14,c);
            }
          } else if(i===3) {
            for(const y of [.77,1.36]) {
              box(inside,a,y,-.58,windowWidth/n,.04,.52,0x835238);
              oval(a,y+.05,-.58,.24,.035,.24,0xffefd6);
              oval(a,y+.1,-.58,.21,.06,.21,0xe39a45);
              for(let f=0;f<7;f++) oval(a+.13*Math.cos(f),y+.146,-.58+.13*Math.sin(f),.04,.02,.04,f%3?0xc43d1b:0x47743c);
            }
            box(inside,a,2.14,-.6,.012,.66,.012,dark);
            oval(a,1.87,-.6,.12,.1,.12,0xffbc52);
          } else if(i===0) {
            for(const y of [.76,1.14,1.52]) {
              box(inside,a,y,-.58,windowWidth/n,.04,.46,0x754630);
              for(const off of [-.12,.12]) {
                oval(a+off,y+.07,-.52,.11,.066,.14,0x99461d);
                oval(a+off,y+.105,-.52,.09,.05,.12,pick([0xe8a854,0xf3c37d,0x803f2a]));
              }
            }
          } else {
            for(let r=0;r<3;r++) {
              const y=.73+r*.47;
              box(inside,a,y,-.58,windowWidth/n,.04,.48,0x835238);
              for(let f=-1;f<=1;f++) {
                const H=rnd(.22,.41);
                box(inside,a+f*.15,y+H/2,-.56,.135,H,.21,pick([c,paint,stone,accent]));
              }
            }
          }
        }
      }
      const stripes=15;
      for(let k=0;k<stripes;k++) {
        const a=u+((k+.5)/stripes-.5)*(width-.52), color=k%2?0xf6e4be:paint;
        box(frames,a,2.85,.63,(width-.52)/stripes,.065,1.23,color,.27);
        box(frames,a,2.6,1.21,(width-.52)/stripes,.19,.055,color);
      }
    }
  }
  function finish() {
    addMesh(frames.build(),MAT.static);
    addMesh(inside.build(),new T.MeshBasicMaterial({vertexColors:true}),false,false);
    addMesh(art.build(),new T.MeshBasicMaterial({map:atlas}),false,false);
    addMesh(glass.build(),new T.MeshBasicMaterial({color:0x9ad4e9,transparent:true,opacity:.14,depthWrite:false}),false,false);
  }
  return {frontage,finish};
}

export function buildCity(tree, staffShop) {
  const district=market();
  const walls = [new GB(), new GB(), new GB()], roof = new GB(), det = new GB(), parked = new GB();
  const lots = { grass: new GB(), paver: new GB(), lot: new GB(), conc: new GB() };
  const flat = (b, x0, z0, x1, z1, y, c = 0xffffff, sc = 8) => b.quad([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], [[x0 / sc, -z0 / sc], [x0 / sc, -z1 / sc], [x1 / sc, -z1 / sc], [x1 / sc, -z0 / sc]], c);
  const building = (x0, z0, x1, z1, h) => {
    WALLS.push([x0, z0, x1, z1]);
    const wb = walls[Math.min(Math.abs(x0),Math.abs(x1),Math.abs(z0),Math.abs(z1))<16 ? pick([1,2]) : rint(0,2)], tint = new T.Color().setHSL(0, 0, rnd(.8, 1)).convertSRGBToLinear();
    for (const [[ax, az], [bx, bz]] of [[[x0, z1], [x1, z1]], [[x1, z1], [x1, z0]], [[x1, z0], [x0, z0]], [[x0, z0], [x0, z1]]]) {
      const length=Math.hypot(bx-ax,bz-az);
      const distance=((bz-az)*ax-(bx-ax)*az)/length;
      const retail=distance>0 && distance<16 && Math.hypot(ax+bx,az+bz)<260;
      const bottom=retail?4:0;
      if(retail) district.frontage(ax,az,bx,bz,h);
      const u=Math.round(length/3.25)/8,v=Math.max(1,Math.round((h-bottom)/3.5))/8;
      wb.quad([ax, bottom, az], [bx, bottom, bz], [bx, h, bz], [ax, h, az], [[0, 0], [u, 0], [u, v], [0, v]], tint);
    }
    const rc = col(pick(ROOFC)); flat(roof, x0, z0, x1, z1, h, rc, 6);
    const pc = rc.clone().multiplyScalar(1.12), pw = .35, ph = .9, w = x1 - x0, d = z1 - z0;
    det.box((x0 + x1) / 2, h + ph / 2, z0 + pw / 2, w, ph, pw, pc); det.box((x0 + x1) / 2, h + ph / 2, z1 - pw / 2, w, ph, pw, pc);
    det.box(x0 + pw / 2, h + ph / 2, (z0 + z1) / 2, pw, ph, d, pc); det.box(x1 - pw / 2, h + ph / 2, (z0 + z1) / 2, pw, ph, d, pc);
    const n = rint(1, Math.max(1, Math.min(10, Math.floor(w * d / 55))));
    for (let i = 0; i < n; i++) {
      const t = Math.random(), cx = rnd(x0 + 3, x1 - 3), cz = rnd(z0 + 3, z1 - 3);
      if (t < .5) { det.box(cx, h + .6, cz, rnd(1.4, 2.6), 1.2, rnd(1.2, 2), 0xc8cacb); det.put(UCYL, cx, h + 1.25, cz, 0, .45, .1, .45, 0x3a3c3e); }
      else if (t < .68) det.put(UCYL, cx, h + 1.6, cz, 0, rnd(1, 1.6), 3.2, rnd(1, 1.6), pick([0x8d6e52, 0x9fa3a6, 0x6b6f72]));
      else if (t < .85) det.box(cx, h + 1.4, cz, rnd(3, 5), 2.8, rnd(3, 4), rc.clone().multiplyScalar(.85));
      else for (let j = 0; j < 6; j++) det.box(cx + (j % 3) * 1.25 - 1.25, h + .3, cz + Math.floor(j / 3) * 2.1 - 1.05, 1.1, .08, 1.9, 0x22344a);
    }
  };
  const parkingLot = (x0, z0, x1, z1) => {
    flat(lots.lot, x0, z0, x1, z1, .03, 0xffffff, 4);
    const alongX = x1 - x0 >= z1 - z0;
    const A0 = alongX ? x0 : z0, A1 = alongX ? x1 : z1, B0 = alongX ? z0 : x0, B1 = alongX ? z1 : x1;
    const P = (a, b) => alongX ? [a, b] : [b, a];
    for (let b = B0 + 1; b + 11 < B1; b += 13) for (const [bc, dir] of [[b + 2.6, 1], [b + 8.4, -1]]) for (let a = A0 + 1.5; a + 2.6 < A1 - 1; a += 2.7) {
      const [lx, lz] = P(a, bc); parked.box(lx, .045, lz, ...(alongX ? [.1, .01, 5] : [5, .01, .1]), 0xe6e6df);
      if (Math.random() < .65) {
        const t = pick(['sedan', 'sedan', 'hatch', 'suv', 'suv', 'pickup', 'van']), m = CARGEO[t];
        const [cx, cz] = P(a + 1.35, bc), ang = (alongX ? dir * PI / 2 : (dir > 0 ? 0 : PI)) + rnd(-.05, .05);
        Q.setFromAxisAngle(UP, ang); M.compose(V.set(cx, .03, cz), Q, S.set(1, 1, 1));
        PARKED.push({ cx, cz: cz, h: -ang, L: VT[t].L, W: VT[t].W });
        parked.add(m.body, M, col(pick(PAINTS))); parked.add(m.detail, M); parked.add(m.head, M, 0xd5dade); parked.add(m.tail, M, 0x5a1010);
        const v = VT[t], base = M.clone();
        for (const x of v.wx) for (const sz of [-1, 1]) { const w = new T.Matrix4().compose(new T.Vector3(x, v.R, sz * (v.W / 2 - .12)), new T.Quaternion().setFromAxisAngle(UP, sz < 0 ? PI : 0), new T.Vector3(v.R, v.R, v.R)); parked.add(WHEEL_LOW, w.premultiply(base)); }
      }
    }
  };
  let home = false;
  for (let q = 0; q < 4; q++) {
    const xs = [SIDE + .6]; while (xs[xs.length - 1] < 175) xs.push(xs[xs.length - 1] + rnd(16, 34));
    const zs = [SIDE + .6]; while (zs[zs.length - 1] < 175) zs.push(zs[zs.length - 1] + rnd(16, 34));
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
      const [ax, az] = rot(q, xs[i], zs[j]), [bx, bz] = rot(q, xs[i + 1], zs[j + 1]);
      const x0 = Math.min(ax, bx), x1 = Math.max(ax, bx), z0 = Math.min(az, bz), z1 = Math.max(az, bz);
      const near = Math.max(xs[i], zs[j]) < 110, t = Math.random();
      if (q === 0 && i === 0 && !home && zs[j] > 52) { // an open car park where the player's own car waits
        home = true; flat(lots.lot, x0, z0, x1, z1, .03, 0xffffff, 4);
        HOME.x = x0 + 4.5; HOME.z = (z0 + z1) / 2; const lamp = (HOME.z - 2) % 32; HOME.z += lamp < 5 ? 5 : lamp > 27 ? -5 : 0; // no lamp post in the driveway
        HOME.z = clamp(HOME.z, z0 + 3, z1 - 3); flat(lots.lot, HALF + .05, HOME.z - 2.6, x0, HOME.z + 2.6, CURB_HEIGHT + .004, 0xffffff, 4);
      } else if (t < .64 || ((i===0 || j===0) && Math.max(xs[i],zs[j])<55)) {
        const sb = rnd(.6, 3);
        flat(lots.conc, x0, z0, x1, z1, PLAZA, 0xffffff, 4);
        const h = Math.max(xs[i], zs[j]) < 40 ? rnd(7, 32) : rnd(6, 48) * (Math.random() < .2 ? 1.3 : 1);
        building(x0 + sb, z0 + sb, x1 - sb, z1 - sb, (i===0 || j===0) ? rnd(10,19) : h);
      } else if (t < .78 && near) parkingLot(x0 + .5, z0 + .5, x1 - .5, z1 - .5);
      else if (t < .9) {
        flat(lots.grass, x0, z0, x1, z1, .02, 0xffffff, 4);
        const n = Math.floor((x1 - x0) * (z1 - z0) / 45);
        for (let k = 0; k < n; k++) tree(rnd(x0 + 2, x1 - 2), rnd(z0 + 2, z1 - 2), rnd(.8, 1.4));
        flat(lots.paver, (x0 + x1) / 2 - 1.2, z0, (x0 + x1) / 2 + 1.2, z1, .035, 0xffffff, 2);
      } else {
        flat(lots.paver, x0, z0, x1, z1, .02, 0xffffff, 2);
        for (let k = 0; k < 4; k++) tree(rnd(x0 + 3, x1 - 3), rnd(z0 + 3, z1 - 3), rnd(.7, 1));
      }
    }
  }
  district.finish();
  for(const shop of shops) staffShop(shop);
  for (let k = 0; k < 4; k++) for (const sx of [-1, 1]) for (let d = 192; d < VIS;) { // street walls beyond the detailed blocks
    const len = rnd(18, 36), dep = rnd(14, 24), [ax, az] = rot(k, sx * (SIDE + 1.5), d), [bx, bz] = rot(k, sx * (SIDE + 1.5 + dep), d + len - 1.5);
    building(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz), rnd(8, 40)); d += len;
  }
  walls.forEach((b, i) => b.p.length && addMesh(b.build(), FACADE_MATS[i], true, true));
  addMesh(roof.build(), MAT.roof, true, true);
  addMesh(det.build(), MAT.static, true, true);
  for (const k in lots) if (lots[k].p.length) addMesh(lots[k].build(), LOT_MATS[k], false, true);
  if (parked.p.length) addMesh(parked.build(), MAT.car, true, true);
}
