// Remembers money, belongings and the car on this computer only.
const KEY = 'crossroads-save';
export function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && typeof s.money === 'number' && isFinite(s.money) && Array.isArray(s.bag) ? s : null; } catch { return null; } }
export function save(P) { try { localStorage.setItem(KEY, JSON.stringify({ money: P.money, bag: P.bag.slice(-40), earned: P.earned || 0, jobs: P.jobs || 0, stars: P.stars || [], type: P.car.type, paint: P.car.paint, hurt: +(P.car.hurt || 0).toFixed(2) })); } catch { /* private window: play on without saving */ } }
export function forget() { try { localStorage.removeItem(KEY); } catch { /* nothing saved */ } }
