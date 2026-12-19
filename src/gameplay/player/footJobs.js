// Work on foot: errands, guiding a tourist, a photo tour. (Parcel delivery lives in jobs.js.)
import { clamp, pick, rnd } from '../../shared/layout.js';
import { GARAGES } from '../../shared/solids.js';
import { shops, state } from '../../shared/state.js';
import { GOODS } from './goods.js';
import { NAMES, far, inside, kerb, nameOf, pay, shopTo, tip, waiting, walkAway, work } from './work.js';
import { flash } from '../ui/flash.js';
import { news } from '../ui/notices.js';
import { say } from '../ui/talk.js';
import { latch, till } from '../sound/effects.js';

const spread = (list, gap) => { const out = []; for (const s of list) if (out.every(o => far(o, s) > gap)) out.push(s); return out; };
const nearest = (list, from) => list.reduce((a, b) => far(a, from) < far(b, from) ? a : b);

// ---- errands: a shopping list for someone who can't go themselves
export const errand = {
  id: 'errand', title: 'Errands', blurb: 'buy a shopping list for someone', car: false,
  start(P) {
    const at = kerb(null, P.me, 20, 70); if (!at) return null;
    const trades = [...new Set(shops.filter(inside).map(s => s.trade))].sort(() => Math.random() - .5).slice(0, rnd(0, 1) < .5 ? 2 : 3); if (trades.length < 2) return null;
    const list = trades.map(t => { const [item, cost] = pick(GOODS[t]); return { shop: nearest(shops.filter(s => inside(s) && s.trade === t), at), item, cost, got: false }; });
    const name = pick(NAMES), who = waiting(at); who.name = name;
    news(`${name} needs ${list.map(l => `${l.item} from ${nameOf(l.shop)}`).join(', ')}. Buy them, then bring them back.`, 9);
    return { kind: 'errand', who, name, list, stage: 'shop', to: shopTo(list[0].shop), spent: 0, t: 0, fee: 6 + 4 * list.length, par: 80 + 60 * list.length };
  },
  step(J, dt, P) { J.who.watch = far(J.who, P.me) < 12 ? P.me : null; if (J.stage === 'shop') { const left = J.list.filter(l => !l.got); J.to = shopTo(nearest(left.map(l => l.shop), P.me)); J.to.name = `${nameOf(J.to.shop)} (${left.length} to buy)`; } },
  counter(J, s) { const l = J.stage === 'shop' && J.list.find(l => !l.got && l.shop === s); return l ? `Buy ${l.item} for ${J.name} ($${l.cost})` : ''; },
  useCounter(J, s) {
    const P = state.player, l = J.list.find(l => !l.got && l.shop === s); if (!l) return;
    if (P.money < l.cost) { news('You can\'t afford it. Earn some money first, or cancel the job.', 4); return; }
    P.money -= l.cost; J.spent += l.cost; l.got = true; till();
    if (J.list.every(l => l.got)) { J.stage = 'bring'; J.to = { x: J.who.x, z: J.who.z, name: J.name }; news(`That's everything. Take it to ${J.name}.`, 5); }
    else news(`Got the ${l.item}. Still to buy: ${J.list.filter(l => !l.got).map(l => l.item).join(', ')}.`, 5);
  },
  here(J, P) { return J.stage === 'bring' && P.mode === 'walk' && far(P.me, J.who) < 2.4 ? `Give ${J.name} the shopping` : ''; },
  use(J) { const extra = tip(J.fee, J.t, J.par); say(J.who, pick(['Lovely, thank you, dear!', 'You are a star!', 'Perfect. Keep the change.']), 3.5); walkAway(J.who); pay(J.spent + J.fee + extra, `${J.name} paid you back $${J.spent}, plus $${J.fee}${extra ? ` and a $${extra} tip` : ''}.`, 'errand'); },
  stop(J) { walkAway(J.who); },
};

// ---- tourist guide: they follow in your footsteps, so lead them along the pavement
export const guide = {
  id: 'guide', title: 'Tourist guide', blurb: 'walk a lost tourist where they want to go', car: false,
  start(P) {
    const at = kerb(null, P.me, 15, 45); if (!at) return null;
    const places = [...shops.filter(inside).map(s => ({ ...shopTo(s) })), ...GARAGES.map(g => ({ x: g.x + g.nx * 5, z: g.z + g.nz * 5, name: g.name }))].filter(p => far(p, at) > 70 && far(p, at) < 170); if (!places.length) return null;
    const who = waiting(at); who.pace = 1.4; news('A lost tourist is waving at you. Go and talk to them.', 6);
    return { kind: 'guide', who, dest: pick(places), stage: 'meet', to: { x: at.x, z: at.z, name: 'Tourist' }, trail: [], t: 0, lost: 0, shout: 0 };
  },
  here(J, P) { return J.stage === 'meet' && P.mode === 'walk' && far(P.me, J.who) < 2.6 ? 'Talk to the tourist' : ''; },
  use(J, P) {
    const d = far(J.dest, J.who); Object.assign(J, { stage: 'lead', to: J.dest, t: 0, par: d / 1.4 + 30, fee: Math.round(10 + d / 9) }); J.trail.push({ x: P.me.x, z: P.me.z });
    say(J.who, `Excuse me! Could you take me to ${J.dest.name}?`, 4, 'Excuse me! Could you show me the way?'); news(`Walk the tourist to ${J.dest.name}. They follow your footsteps, so don't run off.`, 7);
  },
  step(J, dt, P) {
    const w = J.who, me = P.me; if (J.stage === 'meet') { w.watch = far(w, me) < 15 ? me : null; return; }
    if (P.mode === 'walk' && far(J.trail[J.trail.length - 1], me) > 1.2) J.trail.push({ x: me.x, z: me.z });
    while (J.trail.length > 1 && far(J.trail[0], w) < .9) J.trail.shift();
    const d = far(w, me); w.watch = me; w.pace = clamp(1.3 + (d - 2) * .12, 1.3, 2.9); // hurry to catch up
    w.to = d < 2 ? { x: w.x, z: w.z } : J.trail[0];
    if (d > 22) { J.lost += dt; if ((J.shout -= dt) <= 0) { say(w, pick(['Wait for me!', 'Hey, slow down!', 'Where did you go?']), 2.5); J.shout = 6; } } else J.lost = 0;
    if (P.mode === 'drive' && !J.toldCar) { J.toldCar = true; news('Tourists walk. Get out and walk with them.', 4); }
    if (J.lost > 25) { walkAway(w); work.J = null; news('You lost the tourist. They\'ll ask someone else.', 5); return; }
    if (far(me, J.dest) < 7 && d < 6) { const extra = tip(J.fee, J.t, J.par); say(w, pick(['Thank you so much!', 'Wonderful, cheers!', 'I would never have found it!']), 3.5); walkAway(w); pay(J.fee + extra, `You guided the tourist to ${J.dest.name}: $${J.fee}${extra ? ` and a $${extra} tip` : ''}.`, 'guide'); }
  },
  stop(J) { walkAway(J.who); },
};

// ---- photo tour: a magazine wants pictures of three places
export const photos = {
  id: 'photo', title: 'Photo tour', blurb: 'photograph three places for a magazine', car: false,
  start(P) {
    const all = spread(shops.filter(inside).sort(() => Math.random() - .5), 45); if (all.length < 3) return null;
    const list = []; let from = P.me; for (let i = 0; i < 3; i++) { const s = nearest(all.filter(s => !list.includes(s)), from); list.push(s); from = s; }
    news(`City Life magazine wants photos of ${list.map(nameOf).join(', ')}.`, 7); const J = { kind: 'photo', list, i: 0, t: 0 }; J.to = spot(J); return J;
  },
  here(J, P) { return P.mode === 'walk' && far(P.me, J.to) < 3.5 ? `Take a photo of ${J.to.name}` : ''; },
  use(J, P) {
    const s = J.list[J.i]; if (state.ride.look != null) state.ride.look = Math.atan2(s.z - P.me.z, s.x - P.me.x); flash(); latch(P.me.x, P.me.z); J.i++;
    if (J.i < J.list.length) { J.to = spot(J); news(`Nice shot. ${J.list.length - J.i} to go: ${J.to.name}.`, 4); return; }
    pay(30 + Math.round(Math.max(0, 300 - J.t) / 20), `The magazine bought your photos for $${30 + Math.round(Math.max(0, 300 - J.t) / 20)}.`, 'photo');
  },
  step(J) { J.to.name = `${nameOf(J.list[J.i])} (photo ${J.i + 1} of 3)`; },
};
function spot(J) { const s = J.list[J.i]; return { x: s.x + s.nx * 4.5, z: s.z + s.nz * 4.5, name: nameOf(s), shop: s }; } // across the pavement, so the whole front is in the picture
