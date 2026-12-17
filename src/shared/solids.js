// Solid things in the city, filled in while it is being built.
export const WALLS = [];  // buildings: [x0, z0, x1, z1]
export const PARKED = []; // scenery cars: { cx, cz, h, L, W }
export const GARAGES = []; // repair shops: { x, z: middle of the bay, nx, nz: the way out to the road, name }
export const HOME = { x: 16, z: 70 }; // where the player's own car waits
const POSTS = new Map(); // trunks and poles people must walk around, bucketed in 4 m cells
export function post(x, z, rad) { const k = Math.floor(x / 4) + ',' + Math.floor(z / 4); (POSTS.get(k) || POSTS.set(k, []).get(k)).push({ x, z, rad }); }
export function postsNear(x, z) {
  const out = [], i = Math.floor(x / 4), j = Math.floor(z / 4);
  for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const l = POSTS.get((i + a) + ',' + (j + b)); if (l) out.push(...l); }
  return out;
}
