// The world moves in fixed steps of 1/60 s, but screens draw at 60, 120 or 144 pictures a second.
// Each picture shows everyone part-way between the last two steps, turning and leaning included, so motion looks even on any screen.
const CAR = ['cx', 'cz', 'h', 'y', 'tilt', 'pitch', 'roll', 'steer', 'spin', 'heave'], PERSON = ['x', 'z', 'h', 'face', 'phase'], ROUND = new Set(['h', 'face', 'phase', 'spin']), CYCLE = 'phase', TAU = Math.PI * 2;
const JUMP = 4; // metres in one step: that is being moved, not moving

const keep = (list, keys) => { for (const o of list) { const was = o.was || (o.was = []), now = o.now || (o.now = []); for (let i = 0; i < keys.length; i++) { was[i] = o[keys[i]]; now[i] = undefined; } } };
export function remember(cars, peds) { keep(cars, CAR); keep(peds, PERSON); } // call just before the last step
const blend = (list, keys, k) => {
  for (const o of list) {
    const { was, now } = o; if (!was) continue;
    for (let i = 0; i < keys.length; i++) now[i] = o[keys[i]];
    if (Math.abs(now[0] - was[0]) + Math.abs(now[1] - was[1]) > JUMP) continue;
    for (let i = 0; i < keys.length; i++) {
      const a = was[i], b = now[i]; if (a === b || typeof a !== 'number' || typeof b !== 'number') continue;
      let d = b - a; if (ROUND.has(keys[i])) d -= TAU * Math.round(d / TAU); const v = b - d * (1 - k); o[keys[i]] = keys[i] === CYCLE ? (v % TAU + TAU) % TAU : v; // a step runs from 0 to a full turn, never below
    }
  }
};
export function between(cars, peds, k) { blend(cars, CAR, k); blend(peds, PERSON, k); }
const back = (list, keys) => { for (const o of list) if (o.was) for (let i = 0; i < keys.length; i++) o[keys[i]] = o.now[i]; };
export function restoreAll(cars, peds) { back(cars, CAR); back(peds, PERSON); } // the physics never sees the in-between positions
