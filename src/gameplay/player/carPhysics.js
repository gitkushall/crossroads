// How tyres, engine, brakes and steering move a car. One step of drive() runs this a few times.
//
// The car has a speed along its nose (u), a speed sideways (s, + = to the right) and a turning speed (c.twist, + = to the right).
// Each axle has so much grip. Braking, accelerating and cornering share it, so asking for everything at once gives less of each.
// Forces are per kilo of car, so they read as m/s².
import { clamp } from '../../shared/layout.js';
import { VT } from '../../shared/vehicles.js';

const STEPS = 4, G = 9.81, PEAK = .14; // PEAK: the angle (radians) at which a sliding tyre holds best

const curve = x => { const a = Math.abs(x), y = a < 1 ? 1.5 * a - .5 * a * a * a : Math.max(.82, 1 - .06 * (a - 1)); return Math.sign(x) * y; };
const ease = (now, to, up, down) => now + clamp(to - now, -down, up);

// Feet and hands: pedals and wheel take a moment to move, like a real driver's.
export function controls(c, D, want, dt) {
  c.gasPedal = ease(c.gasPedal || 0, want.gas, D.gasSpeed * dt, 9 * dt);
  c.brakePedal = ease(c.brakePedal || 0, want.brake, D.brakeSpeed * dt, 12 * dt);
  const ch = Math.cos(c.h), sh = Math.sin(c.h), u = c.vx * ch + c.vz * sh, s = -c.vx * sh + c.vz * ch, fast = Math.abs(u);
  const base = wheelbase(c), useful = Math.atan(base * D.tyre * want.grip / Math.max(1, u * u)) + PEAK * .8; // more lock than this only scrubs the tyres
  const slide = u > 5 ? Math.atan2(s, u) : 0, catching = Math.abs(slide) > .07 ? slide * D.catch : 0; // hands let the wheel run towards the slide
  const most = Math.min(D.steer, useful), to = clamp(want.turn * most + catching, -D.steer, D.steer);
  const rate = D.steerSpeed * (catching || !want.turn || want.turn * c.wheel < 0 ? 1.4 : want.hand ? .2 + .8 * most / D.steer : .1 + .65 * most / D.steer) * dt; // small, calm movements at speed; quick ones to straighten up, to catch a slide, or with the handbrake on
  c.wheel = ease(c.wheel, to, rate, rate);
}
export const wheelbase = c => VT[c.type].wx[0] - VT[c.type].wx[1];
export const inertia = c => (c.L * c.L + c.W * c.W) / 12; // resistance to turning, per kilo

export function roll(c, D, want, dt, live) {
  const { grip, hand, reverse } = want, h = dt / STEPS, A = D.tyre * grip, I = inertia(c);
  const base = wheelbase(c), a = base / 2, steer = c.wheel + (c.pull || 0);
  let sliding = 0;
  for (let n = 0; n < STEPS; n++) {
    const ch = Math.cos(c.h), sh = Math.sin(c.h); let u = c.vx * ch + c.vz * sh, s = -c.vx * sh + c.vz * ch, w = c.twist || 0;
    const fast = Math.abs(u), way = u < 0 ? -1 : 1;
    // weight moves back when accelerating and forward when braking
    const moved = clamp((c.ax || 0) * D.high / (G * base), -.2, .2), front = D.nose - moved, rear = 1 - front;
    const capF = A * front, capR = A * rear, sideF = A * (.5 - moved), sideR = A * (.5 + moved) * D.tail;
    // along the car
    let push = 0;
    if (c.gasPedal > 0) push = reverse ? -D.engine * live * .7 * Math.max(0, 1 + u / D.reverseSpeed) : D.engine * live * Math.max(0, 1 - Math.pow(Math.max(0, u) / (D.topSpeed * (.45 + .55 * live)), 1.5));
    push *= c.gasPedal;
    const stop = D.brake * grip * c.brakePedal * way;
    let xF = push * D.front - stop * front, xR = push * (1 - D.front) - stop * rear; // brakes work hardest on the axle with the most weight
    // across the car
    const slipF = Math.atan2(s + w * a, Math.max(fast, .5)) - steer * way, slipR = Math.atan2(s - w * a, Math.max(fast, .5));
    let yF = -sideF * curve(slipF / PEAK), yR = -sideR * curve(slipR / PEAK);
    const over = (x, cx, y, cy) => Math.max(1, Math.hypot(x / cx, y / cy));
    const oF = over(xF, capF, yF, sideF); xF /= oF; yF /= oF;
    const locked = hand && Math.hypot(u, s - w * a) > .4;
    if (locked) { const q = Math.hypot(u, s - w * a); xR = -sideR * .8 * u / q; yR = -sideR * .8 * (s - w * a) / q; } // a locked wheel just drags
    else { const oR = over(xR, capR, yR, sideR); xR /= oR; yR /= oR; }
    sliding = Math.max(sliding, locked ? Math.min(1, fast / 5) : 0, fast > 3 ? clamp((Math.max(Math.abs(slipF), Math.abs(slipR)) - PEAK * 1.25) / .2, 0, 1) : 0);
    // speeds along the nose; rolling drag and brakes can stop the car but never push it backwards
    const drag = ((c.gasPedal > .05 || c.brakePedal > .05 ? 0 : D.coast) + .012 * fast + (hand && !locked ? D.handbrake * grip : 0)) * h;
    const was = u; u += (xF + xR - Math.abs(yF * Math.sin(steer)) * way * .5) * h; if (was && Math.sign(u) !== Math.sign(was) && c.brakePedal > 0 && !push) u = 0; u -= Math.sign(u) * Math.min(Math.abs(u), drag);
    // sideways: at speed the tyres slip a little and the forces above decide; when crawling they simply hold
    const speedy = clamp((fast - 1.5) / 2.5, 0, 1);
    const s1 = s + (yF + yR) * h, w1 = w + (yF - yR) * a / I * h;
    const w0 = clamp(u * Math.tan(steer) / base, -3, 3), hold = Math.sqrt(Math.max(.04 * A * A, A * A - (xF + xR) ** 2)) * h, /* what braking leaves over */ s2 = s + clamp(w0 * a - s, -hold, hold), w2 = w + clamp(w0 - w, -hold * a / I, hold * a / I);
    s = s2 + (s1 - s2) * speedy; w = w2 + (w1 - w2) * speedy;
    if (!hand && fast > 4) { // stability control, as every modern car has: calms a spin, leaves the handbrake alone
      const most = A / fast, aim = clamp(u * Math.tan(steer) / base, -most, most); if (Math.abs(w) > Math.abs(aim) || w * aim < 0) w += (aim - w) * Math.min(1, D.calm * h);
    }
    c.vx = ch * u - sh * s; c.vz = sh * u + ch * s; c.twist = Math.abs(w) < 1e-4 ? 0 : w;
    c.cx += c.vx * h; c.cz += c.vz * h; c.h += c.twist * h;
  }
  if ((hand || c.brakePedal > .5) && Math.hypot(c.vx, c.vz) < .12 && Math.abs(c.twist) < .1) c.vx = c.vz = c.twist = 0; // parked
  c.skid = (c.skid || 0) + (sliding - (c.skid || 0)) * Math.min(1, dt * 12);
}
