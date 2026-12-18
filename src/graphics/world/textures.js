import * as T from 'three';
import { ARM, BOX, PI, STOP, pick, rint, rnd } from '../../shared/layout.js';
import { blotches, cracks, grain, tex } from '../core/build.js';
import { ANISO } from '../core/renderer.js';

// ---------- textures ----------
const pxm = 18; // px per metre on road textures
export function asphaltArm() {
  const W = 256, H = 4096, mx = W / 14, my = H / (ARM - BOX);
  return tex(W, H, (g) => {
    g.fillStyle = '#4b4c4e'; g.fillRect(0, 0, W, H);
    blotches(g, W, H, 70, 20, 120, '255,255,255', .015, .045);
    blotches(g, W, H, 70, 20, 120, '0,0,0', .03, .07);
    // patches
    for (let i = 0; i < 9; i++) {
      const x = rnd(0, W - 40), y = rnd(0, H - 80), w = rnd(1.5, 5) * mx, h = rnd(2, 8) * my, l = rint(-8, 6);
      g.fillStyle = `rgba(${70 + l},${70 + l},${73 + l},.55)`; g.fillRect(x, y, w, h);
      g.strokeStyle = 'rgba(20,20,20,.5)'; g.lineWidth = 2; g.strokeRect(x, y, w, h);
    }
    // tyre tracks
    for (const lx of [-5.25, -1.75, 1.75, 5.25]) for (const o of [-.8, .8]) {
      const x = (lx + o + 7) * mx;
      const gr = g.createLinearGradient(x - .4 * mx, 0, x + .4 * mx, 0);
      gr.addColorStop(0, 'rgba(25,25,25,0)'); gr.addColorStop(.5, 'rgba(25,25,25,.16)'); gr.addColorStop(1, 'rgba(25,25,25,0)');
      g.fillStyle = gr; g.fillRect(x - .4 * mx, 0, .8 * mx, H);
    }
    // oil drips in the incoming lanes, densest at the stop line
    for (const lx of [1.75, 5.25]) for (let i = 0; i < 60; i++) {
      const d = STOP + 2 + Math.pow(Math.random(), 2.2) * 60;
      const x = (lx + 7 + rnd(-.35, .35)) * mx, y = (d - BOX) * my, r = rnd(.2, .7) * mx;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(12,12,10,${rnd(.15, .4)})`); gr.addColorStop(1, 'rgba(12,12,10,0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r * .8, r * 1.3, 0, 0, PI * 2); g.fill();
    }
    cracks(g, W, H, 40, 9, .45);
    // concrete gutter along the curbs
    for (const x0 of [0, W - .45 * mx]) {
      g.fillStyle = '#8f8d87'; g.fillRect(x0, 0, .45 * mx, H);
      g.fillStyle = 'rgba(40,40,40,.35)'; for (let y = 0; y < H; y += 1.5 * my) g.fillRect(x0, y, .45 * mx, 1);
    }
    grain(g, W, H, 26, .04, 45);
  });
}
export const centreTex = tex(512, 512, (g, W, H) => {
  g.fillStyle = '#4a4b4d'; g.fillRect(0, 0, W, H);
  blotches(g, W, H, 40, 30, 140, '0,0,0', .04, .08);
  blotches(g, W, H, 30, 30, 140, '255,255,255', .015, .04);
  const m = W / (BOX * 2);
  for (const lx of [-5.25, -1.75, 1.75, 5.25]) for (const o of [-.8, .8]) {
    g.fillStyle = 'rgba(25,25,25,.10)';
    g.fillRect((lx + o + BOX - .3) * m, 0, .6 * m, H); g.fillRect(0, (lx + o + BOX - .3) * m, W, .6 * m);
  }
  cracks(g, W, H, 12, 10, .4);
  grain(g, W, H, 26, .04, 45);
});
export const walkTex = tex(256, 256, (g, W, H) => {
  g.fillStyle = '#a39e94'; g.fillRect(0, 0, W, H);
  blotches(g, W, H, 20, 10, 60, '90,85,75', .04, .12);
  g.fillStyle = 'rgba(70,68,62,.55)'; g.fillRect(0, 0, W, 2); g.fillRect(0, 0, 2, H);
  g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, 2, W, 1); g.fillRect(2, 0, 1, H);
  // Slightly chipped expansion joints with accumulated dirt toward the edge.
  for(let i=0;i<2;i++) {
    g.save();
    if(i) g.transform(0,1,1,0,0,0);
    const edge=g.createLinearGradient(0,0,0,17);
    edge.addColorStop(0,'rgba(48,42,36,.36)');
    edge.addColorStop(1,'rgba(48,42,36,0)');
    g.fillStyle=edge;g.fillRect(0,0,W,17);
    for(let x=0;x<W;x+=3) {
      const wear=Math.sin(x*31+i)*Math.cos(x*.53);
      g.fillStyle='rgba(59,55,47,.4)';
      g.fillRect(x,0,3,1.5+wear*2);
    }
    g.restore();
  }
  grain(g, W, H, 22, .03, 30);
}, [0.5, 0.5]);
export const grassTex = tex(256, 256, (g, W, H) => {
  g.fillStyle = '#56723a'; g.fillRect(0, 0, W, H);
  blotches(g, W, H, 60, 10, 50, '120,140,60', .08, .2);
  blotches(g, W, H, 60, 10, 50, '30,50,20', .08, .2);
  grain(g, W, H, 40);
}, [1, 1]);
export const paverTex = tex(256, 256, (g, W, H) => {
  g.fillStyle = '#a49b8c'; g.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 32) for (let x = -(y / 32 % 2) * 32; x < W; x += 64) {
    const l = rint(-14, 14); g.fillStyle = `rgb(${166 + l},${156 + l},${140 + l})`; g.fillRect(x + 1, y + 1, 62, 30);
  }
  grain(g, W, H, 20);
}, [1, 1]);
export const lotTex = tex(256, 256, (g, W, H) => {
  g.fillStyle = '#56575a'; g.fillRect(0, 0, W, H);
  blotches(g, W, H, 25, 10, 60, '0,0,0', .05, .12);
  cracks(g, W, H, 4, 12, .35); grain(g, W, H, 28, .04, 40);
}, [1, 1]);
export const concTex = tex(256, 256, (g, W, H) => {
  g.fillStyle = '#9d9b95'; g.fillRect(0, 0, W, H);
  blotches(g, W, H, 25, 10, 70, '60,60,55', .05, .12);
  g.fillStyle = 'rgba(50,50,50,.4)'; g.fillRect(0, 0, W, 2); g.fillRect(0, 0, 2, H);
  grain(g, W, H, 22);
}, [1, 1]);
export const roofTex = tex(256, 256, (g, W, H) => {
  g.fillStyle = '#c4c4c2'; g.fillRect(0, 0, W, H);
  blotches(g, W, H, 40, 10, 60, '60,60,60', .05, .14);
  grain(g, W, H, 50, .1, 50);
}, [1, 1]);
export const groundTex = tex(512, 512, (g, W, H) => {
  g.fillStyle = '#7d7a6f'; g.fillRect(0, 0, W, H);
  blotches(g, W, H, 80, 20, 90, '85,105,55', .1, .3);
  blotches(g, W, H, 50, 20, 90, '60,58,52', .05, .15);
  grain(g, W, H, 30);
}, [1, 1]);
function facade(style) {
  const lit = document.createElement('canvas'); lit.width = lit.height = 1024; const lg = lit.getContext('2d'); lg.fillStyle = '#000'; lg.fillRect(0, 0, 1024, 1024);
  const map = tex(1024, 1024, (g, W, H) => {
    const bays = 8, floors = 8, bw = W / bays, fh = H / floors;
    const base = style === 0 ? '#3d5566' : style === 1 ? '#8a4b3a' : '#d8d2c4';
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    if(style!==0) {
      for(let row=0;row<256;row++) for(let x=-8*(row%2);x<W;x+=16) {
        g.fillStyle=Math.random()<.5?'rgba(255,231,188,.15)':'rgba(69,37,21,.1)';
        g.fillRect(x,row*4,15,3.4);
      }
    }
    for (let f = 0; f < floors; f++) for (let b = 0; b < bays; b++) {
      const x = b * bw, y = f * fh;
      if (Math.random() < (style === 0 ? (f % 3 ? .22 : .6) : .38)) { // someone is in
        const c = style === 0 ? pick(['214,228,255', '255,240,214']) : pick(['255,196,120', '255,214,150', '255,180,96', '190,205,255']), m = style === 0 ? [3, 3, bw - 6, fh - 6] : [bw * .2, fh * .22, bw * .6, fh * .52];
        const gr = lg.createLinearGradient(0, y, 0, y + fh), a = rnd(.35, 1); gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(1, `rgba(${c},${a * .45})`);
        lg.fillStyle = gr; lg.fillRect(x + m[0], y + m[1], m[2], m[3]);
      }
      if (style === 0) {
        const gr = g.createLinearGradient(x, y, x + bw, y + fh);
        gr.addColorStop(0, '#6f8fa3'); gr.addColorStop(.5, '#2f4554'); gr.addColorStop(1, '#5b7b8e');
        g.fillStyle = gr; g.fillRect(x + 3, y + 3, bw - 6, fh - 6);
        g.fillStyle = 'rgba(200,220,230,.25)'; g.fillRect(x + bw / 2, y, 2, fh);
      } else {
        g.fillStyle='#e5c89b'; g.beginPath(); g.arc(x+64,y+40,39,PI,2*PI); g.fill();
        g.fillStyle='#334044'; g.beginPath(); g.arc(x+64,y+40,33,PI,2*PI); g.fill();
        g.fillStyle='#efd7b2'; g.fillRect(x+59,y,10,18);
        const lit = Math.random();
        g.fillStyle = style === 1 ? '#6f3c2e' : '#bdb6a6'; g.fillRect(x + bw * .15, y + fh * .18, bw * .7, fh * .62);
        const gr = g.createLinearGradient(x, y, x, y + fh);
        gr.addColorStop(0, lit > .8 ? '#9aa9ae' : '#3a4a55'); gr.addColorStop(1, '#1c262d');
        g.fillStyle = gr; g.fillRect(x + bw * .2, y + fh * .22, bw * .6, fh * .52);
        if (Math.random() < .35) { g.fillStyle = `rgba(${pick(['230,220,200', '200,205,210', '170,120,90'])},.85)`; g.fillRect(x + bw * .2, y + fh * .22, bw * .6, fh * rnd(.1, .4)); }
        for(const ctx of [g,lg]) {
          ctx.fillStyle=ctx===g?'#d2b995':'#000';
          ctx.fillRect(x+62,y+25,4,72); ctx.fillRect(x+24,y+51,80,4);
        }
        // Recessed window returns and rain-darkened stone below the sill.
        const recess=g.createLinearGradient(0,y+27,0,y+60);
        recess.addColorStop(0,'rgba(8,11,15,.72)');
        recess.addColorStop(1,'rgba(8,11,15,0)');
        g.fillStyle=recess;g.fillRect(x+25,y+27,78,33);
        const shadow=g.createLinearGradient(0,y+101,0,y+119);
        shadow.addColorStop(0,'rgba(33,23,17,.54)');
        shadow.addColorStop(.3,'rgba(49,35,24,.23)');
        shadow.addColorStop(1,'rgba(49,35,24,0)');
        g.fillStyle=shadow;g.fillRect(x+14,y+101,100,18);
        for(const dx of [16,106]) g.fillRect(x+dx,y+103,5,16);
        g.fillStyle='#efdbb4'; g.fillRect(x+14,y+96,100,6);
        g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x + bw * .17, y + fh * .74, bw * .66, 4);
      }
    }
    grain(g, W, H, 16);
  });
  const em = new T.CanvasTexture(lit); em.encoding = T.sRGBEncoding; em.wrapS = em.wrapT = T.RepeatWrapping; em.anisotropy = ANISO;
  return { map, em };
}
export const FACADES = [0, 1, 2].map(facade);
export const speckTex = tex(128, 128, (g, W, H) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
  blotches(g, W, H, 14, 4, 22, '90,90,90', .15, .45);
  grain(g, W, H, 50, .12, 90);
});
export const glowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.18, 'rgba(255,255,255,.85)'); gr.addColorStop(.45, 'rgba(255,255,255,.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(c);
})();
