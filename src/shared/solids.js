// Solid things in the city, filled in while it is being built.
export const WALLS = [];  // buildings: [x0, z0, x1, z1]
export const PARKED = []; // scenery cars: { cx, cz, h, L, W }
export const GARAGES = []; // repair shops: { x, z: middle of the bay, nx, nz: the way out to the road, name }
export const STATIONS = []; // gas stations: { x, z: middle of the forecourt, nx, nz: the way out to the road, name, pumps: [{ x, z }] where a car stops to fill up }
export const HOME = { x: 16, z: 70 }; // where the player's own car waits
const POSTS = new Map(); // trunks and poles people must walk around, bucketed in 4 m cells
// Walkers query the same nine cells twice per simulation step. Cache them
// in collision order, invalidating neighbours as the city is built.
const nearby = new Map(), postKey = (i, j) => i * 4096 + j;
export function post(x, z, rad) {
  const i = Math.floor(x / 4), j = Math.floor(z / 4), k = postKey(i, j);
  if (!POSTS.has(k)) POSTS.set(k, []);
  POSTS.get(k).push({ x, z, rad });
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) nearby.delete(postKey(i + a, j + b));
}
export function postsNear(x, z) {
  const i = Math.floor(x / 4), j = Math.floor(z / 4), key = postKey(i, j);
  const cached = nearby.get(key);
  if (cached) return cached;
  const out = [];
  for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const l = POSTS.get(postKey(i + a, j + b)); if (l) out.push(...l); }
  nearby.set(key, out);
  return out;
}
// The walls round a point, without looking at every building in the city. The index rebuilds itself when walls are added.
const CELL = 16, NONE = []; let index = new Map(), known = -1, newest = null;
export function wallsNear(x, z) {
  if (known !== WALLS.length || newest !== WALLS[known - 1]) {
    index = new Map(); known = WALLS.length; newest = WALLS[known - 1];
    for (const w of WALLS) for (let i = Math.floor((w[0] - 2) / CELL); i <= Math.floor((w[2] + 2) / CELL); i++) for (let j = Math.floor((w[1] - 2) / CELL); j <= Math.floor((w[3] + 2) / CELL); j++) { const k = i * 4096 + j; const l = index.get(k); if (l) l.push(w); else index.set(k, [w]); }
  }
  return index.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)) || NONE;
}
