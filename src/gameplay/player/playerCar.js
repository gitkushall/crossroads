import { CARS, DRIVE } from './settings.js';
import { ground } from '../../shared/ground.js';
import { PI, clamp } from '../../shared/layout.js';
import { cars, state } from '../../shared/state.js';
import { VT } from '../../shared/vehicles.js';
import { visuals } from '../../shared/visuals.js';
import { personAhead, touching } from './collide.js';
import { on } from './input.js';
import { thud } from '../sound/effects.js';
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
export function drive(c, dt, driver) {
  const D = FEEL[c.type] || DRIVE;
  const grip = state.grip, gas = driver && on('up'), back = driver && on('down'), hand = driver ? on('space') : true, turn = driver ? +on('right') - +on('left') : 0;
  const h0 = c.h, v0 = c.v, ch = Math.cos(c.h), sh = Math.sin(c.h);
  let f = c.vx * ch + c.vz * sh, side = -c.vx * sh + c.vz * ch; // speed along and across the car
  c.braking = !driver || hand || back && f > .5 || gas && f < -.5;
  if (gas) f += (f < -.5 ? D.brake * grip : D.engine * Math.max(0, 1 - Math.pow(Math.max(0, f) / D.topSpeed, 1.5))) * dt;
  if (back) f -= (f > .5 ? D.brake * grip : D.engine * .7 * Math.max(0, 1 + f / D.reverseSpeed)) * dt;
  const drag = (hand ? D.handbrake * grip : gas || back ? 0 : D.coast) + .012 * Math.abs(f);
  f -= Math.sign(f) * Math.min(Math.abs(f), drag * dt);
  const dir = f < 0 ? -1 : 1, room = personAhead(c, dir), safe = Math.sqrt(Math.max(0, 2 * 8 * (room - .25))); // never run anyone over: the car brakes for people
  if (Math.abs(f) > safe) { if (Math.abs(f) > 4 && !c.warned) { c.warned = 1.5; } f = dir * safe; c.braking = true; }
  c.warned = Math.max(0, (c.warned || 0) - dt) || 0;
  const most = D.steer / (1 + Math.pow(Math.abs(f) / D.steerCalm, 1.5));
  c.wheel += clamp(turn * most - c.wheel, -D.steerSpeed * dt * (turn ? 1 : 1.5), D.steerSpeed * dt * (turn ? 1 : 1.5));
  const base = VT[c.type].wx[0] - VT[c.type].wx[1], limit = D.tyre * grip / Math.max(Math.abs(f), 2);
  const rate = clamp(f * Math.tan(c.wheel) / base, -limit, limit) * (hand && Math.abs(f) > 5 ? 1.35 : 1);
  const bite = D.tyre * grip * (hand ? .4 : 1.25) * dt; side -= clamp(side, -bite, bite); // tyres pull the slide back in line
  c.vx = ch * f - sh * side; c.vz = sh * f + ch * side;
  const turnNow = rate * dt, rx = Math.cos(c.h) * base / 2, rz = Math.sin(c.h) * base / 2; // swing about the rear axle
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
    c.cx += nx * deep; c.cz += nz * deep;
    let into = c.vx * nx + c.vz * nz; const other = what.pts ? what : null; if (other) into -= (Math.cos(other.h) * nx + Math.sin(other.h) * nz) * other.v;
    if (into < 0) {
      c.vx -= nx * into * 1.15; c.vz -= nz * into * 1.15; // a little bounce
      c.h += clamp((px * nz - pz * nx) * -into * .006, -.05, .05);
      const rub = 1 - Math.min(.5, -into * .04); c.vx *= rub; c.vz *= rub;
      if (into < -1) { c.bumps = (c.bumps || 0) + 1; thud(Math.min(1, -into / 9), c.cx, c.cz); if (other && !other.free) { other.v *= .4; shout(other, 'bump'); } }
    }
  }
}
export const flip = h => Math.atan2(Math.sin(h + PI), Math.cos(h + PI));
