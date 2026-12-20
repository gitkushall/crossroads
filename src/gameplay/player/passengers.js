// People who need a lift. Passengers want it smooth: bumps and red lights cost stars. A rush fare only watches the clock.
import { pick } from '../../shared/layout.js';
import { door } from '../sound/effects.js';
import { hushNews, news } from '../ui/notices.js';
import { say } from '../ui/talk.js';
import { dropPerson, person } from './playerWalk.js';
import { beside, clock, far, kerb, pay, timeFor, waiting, walkAway, work } from './work.js';

function doorOf(c, p) { // the side of the car they are standing on
  const s = -(p.x - c.cx) * Math.sin(c.h) + (p.z - c.cz) * Math.cos(c.h) > 0 ? 1 : -1, w = s * (c.W / 2 + .4); return { x: c.cx - Math.cos(c.h) * .5 - Math.sin(c.h) * w, z: c.cz - Math.sin(c.h) * .5 + Math.cos(c.h) * w };
}
const lift = rush => ({
  id: rush ? 'rush' : 'ride', title: rush ? 'Rush fare' : 'Passengers', blurb: rush ? 'They are late. Beat the clock' : 'Give someone a smooth lift', car: true, seats: true,
  start(P) {
    const c = P.car, at = kerb(null, { x: c.cx, z: c.cz }, 30, 170) || kerb(); if (!at) return null;
    news(rush ? 'Someone is in a hurry. Pull up next to them.' : 'Someone needs a lift. Pull up next to them.', 5); return { kind: this.id, stage: 'pickup', who: waiting(at), at, to: { x: at.x, z: at.z, name: 'Passenger' }, t: 0 };
  },
  step(J, dt, P) {
    const c = P.car;
    if (J.stage === 'pickup') {
      const w = J.who; w.watch = { x: c.cx, z: c.cz };
      if (P.mode !== 'drive' || !beside(c, w)) { w.to = { x: J.at.x, z: J.at.z }; J.board = 0; return; }
      w.to = doorOf(c, w); J.board = (J.board || 0) + dt; if (Math.hypot(w.to.x - w.x, w.to.z - w.z) >= .5 && J.board <= 5) return;
      const end = kerb(J.at); dropPerson(w); door(c.cx, c.cz); hushNews(); if (!end) { work.J = null; return; }
      const length = far(J.at, end); Object.assign(J, { stage: 'drive', who: c, at: end, to: { x: end.x, z: end.z, name: 'Drop off' }, t: 0, par: rush ? timeFor(J.at, end, 20) : length / 5 + 35, fee: Math.round(rush ? 10 + length / 7 : 7 + length / 9) });
      c.bumps = c.reds = 0; say(c, rush ? pick(['I\'m late! Step on it!', 'Quick, I\'ll miss my train!', 'Please hurry!']) : pick(['Thanks for stopping!', 'Hi! Not too fast, please.', 'Great, let\'s go.']), 3.5); return;
    }
    const left = J.par - J.t;
    if (rush) { J.to.name = 'Drop off · ' + (left > 0 ? clock(left + .99) : 'late'); if (left < 12 && !J.nagged) { J.nagged = true; say(c, 'Come on, come on!', 2.5); } }
    if (P.mode !== 'drive' || !beside(c, J.at)) return;
    const to = J.at, side = doorOf(c, to), w = person({}, side.x, side.z, c.h); door(c.cx, c.cz); w.script = true; walkAway(w, { x: to.x, z: to.z });
    if (rush) {
      const extra = left > 0 ? Math.round(J.fee * (.5 + Math.min(.5, left / J.par))) : 0, fee = left > 0 ? J.fee : Math.round(J.fee / 2); say(w, left > 0 ? 'Just in time. You\'re the best!' : 'Too late. I missed it.', 3.5);
      pay(fee + extra, left > 0 ? `On time! You earned $${fee} and a $${extra} tip.` : `Too late. They paid half: $${fee}.`, 'rush'); return;
    }
    const stars = Math.max(1, 5 - (c.bumps || 0) - (c.reds || 0) * 2 - (J.t > J.par * 1.6 ? 1 : 0)), extra = Math.round(J.fee * [0, 0, 0, .1, .3, .6][stars]);
    say(w, stars > 4 ? 'Perfect, thank you!' : stars > 2 ? 'Thanks. Bye!' : 'Never again!', 3.5); P.stars = [...(P.stars || []), stars].slice(-20);
    pay(J.fee + extra, `${stars} star${stars > 1 ? 's' : ''}. You earned $${J.fee}${extra ? ` and a $${extra} tip` : ''}.`, 'ride');
  },
  stop(J) { if (J.stage === 'pickup') dropPerson(J.who); else say(J.who, 'OK, I\'ll get out here then.', 3); },
});
export const ride = lift(false), rush = lift(true);
