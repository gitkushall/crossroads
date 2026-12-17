import { vehSig, walkOf } from '../../shared/signals.js';
import { state } from '../../shared/state.js';
import { GLOWC, LENS, pedHeads, sigHeads } from './furniture.js';

// ---------- signal visuals ----------
export function drawSignals() {
  const flashOn = (state.blinkT % 1) < .5;
  for (const h of sigHeads) {
    const s = vehSig(h.k % 2), idx = s === 'R' ? 0 : s === 'Y' ? 1 : 2, key = 'ryg'[idx];
    h.lenses.forEach((m, i) => { m.material = i === idx ? LENS[key] : LENS.off; h.glow[i].visible = i === idx; if (i === idx) h.glow[i].material.color.setHex(GLOWC[key]); });
  }
  for (const h of pedHeads) {
    const w = walkOf(h.arm), man = w === 'walk', hand = w === 'dont' || (w === 'flash' && flashOn);
    h.man.material = man ? LENS.w : LENS.off; h.hand.material = hand ? LENS.h : LENS.off;
    h.glow.visible = man || hand; h.glow.material.color.setHex(man ? GLOWC.w : GLOWC.h);
  }
}
