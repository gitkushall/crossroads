import { CARS, DRIVE } from './settings.js';
import { ground } from '../../shared/ground.js';
import { PI, clamp } from '../../shared/layout.js';
import { cars, state } from '../../shared/state.js';
import { VT } from '../../shared/vehicles.js';
import { visuals } from '../../shared/visuals.js';
import { MASS, dent, power } from './damage.js';
import { touching } from './collide.js';
import { on } from './input.js';
import { thud } from '../sound/effects.js';
import { knockLoose } from '../traffic/loose.js';
import { bodyMotion, place } from '../traffic/sim.js';
import { shout } from '../ui/talk.js';

// A car outside the traffic system: no lane, no route. Traffic only sees its shape.
export function freeCar(type, paint, x, z, h, service) { // service: 'police' or 'ambulance'
  const v = VT[type], c = { service, id: 1e6 + freeCar.n++, free: true, type, paint, L: v.L, W: v.W, k: -1, lane: -1, route: 'S', want: 'S', s: -1, off: 0, off0: 0, lcU: 1, latv: 0, v: 0, a: 0, h, cx: x, cz: z, vx: 0, vz: 0, y: 0, tilt: 0,
    pitch: 0, pv: 0, roll: 0, rv: 0, steer: 0, wheel: 0, spin: 0, yaw: 0, gap: 1e9, sign: 0, braking: true, pts: new Float32Array(16), fx: 0, fz: 0 };
  visuals.addCar(c); place(c); cars.push(c); return c;
}
freeCar.n = 0;
// small circles round the outline stand in for the body
const outline = c => { const r = .42, a = c.L / 2 - r, b = c.W / 2 - r, o = []; for (let i = 0; i < 7; i++) for (const s of [-1, 1]) o.push([a - i * a / 3, s * b, r]); o.push([a, 0, r], [-a, 0, r]); return o; };

const FEEL = {}; for (const type in CARS) { FEEL[type] = { ...DRIVE }; for (const k in CARS[type]) FEEL[type][k] *= CARS[type][k]; }
export function drive(c, dt, driver) { // driver: true for the keyboard, { gas, back, hand, turn } for a program, nothing for nobody
  const D = FEEL[c.type] || DRIVE, live = c.hurt ? power(c) : 1;
  const grip = state.grip, ai = driver && driver !== true ? driver : null;
  const gas = live && (ai ? ai.gas : driver && on('up')), back = ai ? ai.back : driver && on('down'), hand = ai ? ai.hand : driver ? on('space') : true, turn = ai ? ai.turn : driver ? +on('right') - +on('left') : 0;
  const h0 = c.h, v0 = c.v, ch = Math.cos(c.h), sh = Math.sin(c.h);
  let f = c.vx * ch + c.vz * sh, side = -c.vx * sh + c.vz * ch; // speed along and across the car
  c.braking = !driver || hand || back && f > .5 || gas && f < -.5;
  if (gas) f += (f < -.5 ? D.brake * grip : D.engine * live * Math.max(0, 1 - Math.pow(Math.max(0, f) / (D.topSpeed * (.45 + .55 * live)), 1.5))) * dt;
  if (back) f -= (f > .5 ? D.brake * grip : D.engine * live * .7 * Math.max(0, 1 + f / D.reverseSpeed)) * dt;
  const drag = (hand ? D.handbrake * grip : gas || back ? 0 : D.coast) + .012 * Math.abs(f);
  f -= Math.sign(f) * Math.min(Math.abs(f), drag * dt);
  const most = D.steer / (1 + Math.pow(Math.abs(f) / D.steerCalm, 1.5));
  c.wheel += clamp(turn * most - c.wheel, -D.steerSpeed * dt * (turn ? 1 : 1.5), D.steerSpeed * dt * (turn ? 1 : 1.5));
  const base = VT[c.type].wx[0] - VT[c.type].wx[1], limit = D.tyre * grip / Math.max(Math.abs(f), 2);
  const rate = clamp(f * Math.tan(c.wheel + (c.pull || 0)) / base, -limit, limit) * (hand && Math.abs(f) > 5 ? 1.35 : 1);
  const bite = D.tyre * grip * (hand ? .4 : 1.25) * dt; side -= clamp(side, -bite, bite); // tyres pull the slide back in line
  c.vx = ch * f - sh * side; c.vz = sh * f + ch * side;
  c.twist = (c.twist || 0) * Math.max(0, 1 - 3.2 * dt); if (Math.abs(c.twist) < .02) c.twist = 0; // spinning after a blow
  const turnNow = (rate + c.twist) * dt, rx = Math.cos(c.h) * base / 2, rz = Math.sin(c.h) * base / 2; // swing about the rear axle
  c.h += turnNow; c.cx += c.vx * dt + Math.cos(c.h) * base / 2 - rx; c.cz += c.vz * dt + Math.sin(c.h) * base / 2 - rz;
  solve(c, dt);
  c.v = c.vx * Math.cos(c.h) + c.vz * Math.sin(c.h); c.a = (c.v - v0) / dt;
  place(c); bodyMotion(c, dt, h0); c.steer = c.wheel;
  const g = a => ground(c.cx + Math.cos(c.h) * a, c.cz + Math.sin(c.h) * a), w = VT[c.type].wx, F = g(w[0]), R = g(w[1]), k = Math.min(1, dt * 16); // kerbs
  c.y += ((F + R) / 2 - c.y) * k; c.tilt += ((F - R) / base - c.tilt) * k;
  if (c.sign && Math.abs(c.wheel) > .2) c.signed = true; else if (c.signed && Math.abs(c.wheel) < .04) { c.sign = 0; c.signed = false; } // indicators cancel after the turn
}
function solve(c) {
  c.shape = c.shape || outline(c);
  for (let n = 0; n < 3; n++) {
    let deep = 0, nx = 0, nz = 0, px = 0, pz = 0, what = null;
    const ch = Math.cos(c.h), sh = Math.sin(c.h);
    for (const [a, b, r] of c.shape) { const ox = ch * a - sh * b, oz = sh * a + ch * b; touching(c.cx + ox, c.cz + oz, r, (x, z, d, o) => { if (d > deep) { deep = d; nx = x; nz = z; px = ox; pz = oz; what = o; } }, c); }
    if (!what) break;
    let into = c.vx * nx + c.vz * nz; const other = what.pts ? what : null; if (other) into -= other.free ? other.vx * nx + other.vz * nz : (Math.cos(other.h) * nx + Math.sin(other.h) * nz) * other.v;
    const heavy = other && (MASS[other.type] > 5 || other.service); if (other && !other.free && !heavy && into < -2.2) knockLoose(other); // shoved out of its lane
    const body = other && other.free && !other.service, m1 = MASS[c.type], share = body ? MASS[other.type] / (m1 + MASS[other.type]) : 1; // the lighter one gives way
    c.cx += nx * deep * share; c.cz += nz * deep * share; if (body) { other.cx -= nx * deep * (1 - share); other.cz -= nz * deep * (1 - share); }
    if (into < 0) {
      c.vx -= nx * into * 1.15 * share; c.vz -= nz * into * 1.15 * share; // a little bounce
      const lever = px * nz - pz * nx; c.twist = clamp((c.twist || 0) + lever * -into * .16 * share, -2.6, 2.6);
      if (body) { // pass the rest of the blow on
        other.vx += nx * into * 1.15 * (1 - share); other.vz += nz * into * 1.15 * (1 - share);
        const qx = c.cx + px - other.cx, qz = c.cz + pz - other.cz; other.twist = clamp((other.twist || 0) - (qx * nz - qz * nx) * -into * .16 * (1 - share), -2.6, 2.6); dent(other, qx, qz, -nx, -nz, -into * (1 - share) * 1.6); place(other);
      } else if (other) dent(other, c.cx + px - other.cx, c.cz + pz - other.cz, -nx, -nz, -into);
      const hard = dent(c, px, pz, nx, nz, -into * (body ? share * 1.6 : 1)); if (hard) { c.jolt = Math.min(1, Math.max(c.jolt || 0, hard * 1.6 + .15)); }
      if (-into > 2.2) state.impacts.push({ t: state.blinkT, x: c.cx + px, z: c.cz + pz, nx, nz, k: Math.min(1, -into / 16) });
      const rub = 1 - Math.min(.5, -into * .04); c.vx *= rub; c.vz *= rub;
      if (into < -1) { c.bumps = (c.bumps || 0) + 1; thud(Math.min(1, -into / 9), c.cx, c.cz); if (other && !other.free) { other.v *= heavy ? .8 : .4; shout(other, 'bump'); } }
    }
  }
}
export const flip = h => Math.atan2(Math.sin(h + PI), Math.cos(h + PI));
