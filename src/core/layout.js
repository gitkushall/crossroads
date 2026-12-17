import * as T from 'three';

export const $ = s => document.querySelector(s);
export const rnd = (a, b) => a + Math.random() * (b - a);
export const rint = (a, b) => Math.floor(rnd(a, b + 1));
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const PI = Math.PI;

// ---------- layout (metres). x = east, z = south, y = up ----------
export const LW = 3.5, HALF = 7, SWALK = 4, SIDE = HALF + SWALK, CURB_R = 5;
export const CW_IN = 12.5, CW_OUT = 16.5, CW_MID = 14.5, STOP = 18, ARC = 12, ARM = 260, VIS = 460, BOX = 12.5;
export const LANES = [1.75, 5.25];
export const CURB_HEIGHT = .15, PAINT_HEIGHT = .014, RAMP = 1.35, FLARE = .45;
export const SHOP_FLOOR = .085, PLAZA = .02;

// rotate local frame k (k*90deg about Y) -> world. Arm 0 = south, 1 = east, 2 = north, 3 = west
export function rot(k, x, z) { k = ((k % 4) + 4) % 4; const c = [1, 0, -1, 0][k], s = [0, 1, 0, -1][k]; return [x * c + z * s, -x * s + z * c]; }
export const ROT = [0, 1, 2, 3].map(k => new T.Matrix4().makeRotationY(k * PI / 2));

export const smooth01 = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
