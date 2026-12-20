// Traffic that has been knocked out of its lane: it slides, stops, the driver swears, and then drives back or waits for a tow.
import { clamp, pick } from '../../shared/layout.js';
import { cars, state } from '../../shared/state.js';
import { visuals } from '../../shared/visuals.js';
import { personAhead } from '../player/collide.js';
import { runInto } from '../people/knocked.js';
import { drive } from '../player/playerCar.js';
import { gone } from '../player/playerWalk.js';
import { shout } from '../ui/talk.js';

const prj = { s: 0, d: 0, sd: 0 }, at = { x: 0, z: 0, h: 0 }, gap = a => Math.atan2(Math.sin(a), Math.cos(a));
export function knockLoose(o) { // from here on it is an ordinary body with wheels
  if (o.free) return; Object.assign(o, { free: true, loose: { t: 0, stage: 'slide' }, vx: Math.cos(o.h) * o.v, vz: Math.sin(o.h) * o.v, y: o.y || 0, tilt: 0, wheel: 0, sign: 0, hazard: true, braking: true, lcU: 1, off: 0, frozen: false, lead: null, detour: null, back: 0, stuck: 0, keep: 0, seen: null });
}
const clearAhead = o => { let best = personAhead(o, 1); const ch = Math.cos(o.h), sh = Math.sin(o.h); for (const c of cars) if (c !== o) for (let j = 0; j < 16; j += 2) { const x = c.pts[j] - o.cx, z = c.pts[j + 1] - o.cz, a = x * ch + z * sh, b = -x * sh + z * ch; if (a > 0 && Math.abs(b) < o.W / 2 + .4) best = Math.min(best, a - o.L / 2 - .8); } return best; };
export function stepLoose(dt) {
  for (let i = cars.length - 1; i >= 0; i--) {
    const o = cars[i], L = o.loose; if (!L) continue; L.t += dt; let ai = null;
    if (L.stage === 'slide') { if (L.t > .7 && Math.hypot(o.vx, o.vz) < .25) { L.stage = 'angry'; L.t = 0; } }
    else if (L.stage === 'angry') { if (!L.said && L.t > .8) { L.said = true; shout(o, 'bump'); } if (L.t > 5.5) { L.stage = (o.hurt || 0) < .62 ? 'back' : 'wreck'; L.t = 0; } }
    else if (L.stage === 'back') { // steer back towards the lane it came from
      const r = o.path.project(o.fx, o.fz, o.s - 25, o.s + 45, prj); if (!r || r.d > 7 || L.t > 30) { L.stage = 'wreck'; L.t = 0; }
      else {
        const s = r.s, sd = r.sd, off = gap(o.h - o.path.hAt(s));
        if (Math.abs(sd) < .6 && Math.abs(off) < .14) { // close enough: back to being traffic
          Object.assign(o, { free: false, loose: null, stands: false, hazard: false, s, off0: sd, off: sd, lcU: .02, lcCool: 12, v: Math.max(0, o.v), a: 0, stopDec: null, next: null, y: 0, tilt: 0, twist: 0, skid: 0, heave: 0, wheelY: null, bodyY: undefined, gap: 1e9 }); continue;
        }
        o.path.at(s + 7, at); const turn = gap(Math.atan2(at.z - o.cz, at.x - o.cx) - o.h), room = clearAhead(o); ai = { gas: o.v < 3.2 && room > 2, back: room < 1.2, hand: false, turn: clamp(turn * 2.2, -1, 1) };
        if (Math.abs(turn) > 1.3) { ai.gas = false; ai.back = o.v > -1.6; ai.turn = -Math.sign(turn); } // facing the wrong way: back round first
      }
    } else if ((o.hurt || 0) < .62 && L.t > 10 && (L.tries = (L.tries || 0) + 1) < 4) { L.stage = 'back'; L.t = 0; } // it still drives: try again
    else if (L.t > 14) { // too broken to drive: taken away while nobody is looking
      const p = state.player, me = p && (p.mode === 'drive' ? [p.car.cx, p.car.cz] : [p.me.x, p.me.z]), d = me ? Math.hypot(me[0] - o.cx, me[1] - o.cz) : 1e9, seen = visuals.toScreen(o.cx, 1, o.cz);
      if (d > 90 || d > 14 && seen && !seen.ahead || L.t > 150) { gone(o); continue; }
    }
    L.still = Math.abs(o.v) < .3 ? (L.still || 0) + dt : 0; o.stands = L.stage === 'wreck' && L.still > 0 || L.stage === 'back' && L.still > 4; drive(o, dt, ai); runInto(o, () => {}); o.blinker = 0;
  }
}
export const OUCH = ['Ow! My leg!', 'What is wrong with you?!', 'Watch where you\'re driving!', 'Are you blind?!', 'I want your number!'];
export const ouch = () => pick(OUCH);
