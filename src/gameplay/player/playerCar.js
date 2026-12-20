import { CARS, DRIVE } from './settings.js';
import { PI, clamp } from '../../shared/layout.js';
import { cars, state } from '../../shared/state.js';
import { VT } from '../../shared/vehicles.js';
import { visuals } from '../../shared/visuals.js';
import { controls, roll } from './carPhysics.js';
import { solve } from './crash.js';
import { power } from './damage.js';
import { burn, dry } from './fuel.js';
import { on, stick } from './input.js';
import { bank, ride } from './suspension.js';
import { thud } from '../sound/effects.js';
import { place } from '../traffic/sim.js';

// A car outside the traffic system: no lane, no route. Traffic only sees its shape.
export function freeCar(type, paint, x, z, h, service) { // service: 'police' or 'ambulance'
  const v = VT[type], c = { service, id: 1e6 + freeCar.n++, free: true, type, paint, L: v.L, W: v.W, k: -1, lane: -1, route: 'S', want: 'S', s: -1, off: 0, off0: 0, lcU: 1, latv: 0, v: 0, a: 0, h, cx: x, cz: z, vx: 0, vz: 0, y: 0, tilt: 0,
    pitch: 0, pv: 0, roll: 0, rv: 0, steer: 0, wheel: 0, spin: 0, yaw: 0, gap: 1e9, sign: 0, braking: true, pts: new Float32Array(16), fx: 0, fz: 0 };
  visuals.addCar(c); place(c); cars.push(c); return c;
}
freeCar.n = 0;
const FEEL = {}; for (const type in CARS) { FEEL[type] = { ...DRIVE }; for (const k in CARS[type]) FEEL[type][k] *= CARS[type][k]; }
export function drive(c, dt, driver) { // driver: true for the keyboard, { gas, back, hand, turn } for a program, nothing for nobody
  const bike = c.type === 'bike' && !c.path, D = c.type === 'bike' && !bike ? DRIVE : FEEL[c.type] || DRIVE, h0 = c.h, /* bikes in a race have their own engine */ live = driver === true && dry(c) ? 0 : c.hurt ? power(c) : 1, ai = driver && driver !== true ? driver : null;
  const up = ai ? ai.gas : driver && on('up'), down = ai ? ai.back : driver && on('down'), hand = !!(ai ? ai.hand : driver ? on('space') : true), turn = ai ? ai.turn : !driver ? 0 : stick.on ? stick.x : +on('right') - +on('left');
  const v0 = c.v, f = c.vx * Math.cos(c.h) + c.vz * Math.sin(c.h);
  const slowing = down && f > .5 || up && f < -.5, reverse = !!down && !up && !slowing; // the pedal against the way you are rolling is the brake
  c.braking = !driver || hand || slowing;
  const want = { gas: live && !slowing && (up || down) ? 1 : 0, brake: slowing ? 1 : 0, hand, turn, reverse, grip: state.grip };
  controls(c, D, want, dt); roll(c, D, want, dt, live); solve(c); if (driver === true) burn(c, dt, want.gas);
  c.v = c.vx * Math.cos(c.h) + c.vz * Math.sin(c.h); c.a = (c.v - v0) / dt; c.ax = (c.ax || 0) + (Math.max(-12, Math.min(12, c.a)) - (c.ax || 0)) * Math.min(1, dt * 14);
  place(c); const bump = ride(c, dt); if (bump > .5 && Math.abs(c.v) > 4 && !(c.kerbT > 0)) { c.kerbT = .25; c.jolt = Math.max(c.jolt || 0, Math.min(.25, Math.abs(c.v) * .012)); if (driver === true) thud(.12, c.cx, c.cz); } c.kerbT = Math.max(0, (c.kerbT || 0) - dt);
  if (bike) { c.foot = clamp((c.foot ?? 1) + (Math.abs(c.v) < 1.4 ? 3.5 : -3.5) * dt, 0, 1); bank(c, h0, dt, c.fell ? 1.25 * c.fell : -(driver ? .07 : .16) * c.foot); } // standing still it rests on the rider's left foot, or on its stand
  if (c.sign) {
    // The signal key clears signed on each new selection. Follow the vehicle's
    // heading through the turn, even when the wheel centres between inputs.
    if (!c.signed) c.signed = { angle: 0, straight: 0 };
    const signal = c.signed;
    if (c.v > .5) {
      const delta = Math.atan2(Math.sin(c.h - h0), Math.cos(c.h - h0));
      signal.angle = Math.max(0, signal.angle + c.sign * delta);
    }
    const settled = c.v > .5 && Math.abs(c.wheel) < .04 && Math.abs(c.twist) < .1 && Math.abs(turn) < .08;
    signal.straight = settled && signal.angle >= 55 * PI / 180 ? signal.straight + dt : 0;
    if (signal.straight >= .45) { c.sign = 0; c.signed = false; }
  }
}
export const flip = h => Math.atan2(Math.sin(h + PI), Math.cos(h + PI));
