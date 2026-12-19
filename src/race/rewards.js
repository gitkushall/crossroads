import { load, activeSlot } from '../gameplay/player/save.js';

// Local single-save builds used the unsuffixed key. Like the game's own
// migration, leave those records with save 1. Other slots start fresh.
const key=n=>n===1?'crossroads-challenges':'crossroads-challenges-'+n;
const record=(spec,model)=>spec.id+'-'+model;
const books=new Map();
const empty=()=>({best:{},pending:0});
function read(n) {
  try {
    const data=JSON.parse(localStorage.getItem(key(n)));
    if(data?.best && typeof data.best==='object' && !Array.isArray(data.best) &&
        Number.isSafeInteger(data.pending) && data.pending>=0) {
      for(const [id,t] of Object.entries(data.best)) if(!Number.isFinite(t) || t<=0) delete data.best[id];
      return data;
    }
  } catch { /* Keep session progress in memory if storage is disabled. */ }
  return empty();
}
function write(n,book) {
  books.set(n,book);
  try {localStorage.setItem(key(n),JSON.stringify(book));} catch { /* session only */ }
}
export function resetRewards(n=activeSlot()) {
  write(n,empty());
}
function bookFor(n) {
  if(!books.has(n)) books.set(n,read(n));
  // A previously occupied save was deleted or restarted. Never clear
  // unclaimed winnings that predate a player's first car selection.
  if(books.get(n).occupied && !load(n)) resetRewards(n);
  return books.get(n);
}
export function reward(spec,model,n=activeSlot()) {
  const best=bookFor(n).best[record(spec,model)];
  return {best,cash:best?Math.ceil(spec.cash/3):spec.cash};
}
export const pendingCash=(n=activeSlot())=>bookFor(n).pending;

export function award(run) {
  const q=run.challenge;
  if(!run.complete || !q?.won || q.receipt) return;
  const n=activeSlot(), book=bookFor(n);
  const model=run.me.car.type, {cash,best}=reward(q.spec,model,n);
  const pb=!best || run.elapsed<best;
  if(pb) book.best[record(q.spec,model)]=run.elapsed;
  let balance;
  const s=load(n);
  // Modify only the balance. Preserve fuel, owned cars, job history and
  // every other field in the selected save. Never invent a first car.
  if(s) try {
    const profileKey='crossroads-save-'+n;
    const profile=JSON.parse(localStorage.getItem(profileKey));
    profile.money=s.money+cash;
    localStorage.setItem(profileKey,JSON.stringify(profile));
    balance=profile.money;
    book.occupied=true;
  } catch { /* collect on entry */ }
  if(balance===undefined) book.pending+=cash;
  q.receipt={cash,balance,pb,slot:n};
  write(n,book);
}
export function collect(player) {
  const n=activeSlot(), book=bookFor(n);
  if(!player || !book.pending) return;
  player.money+=book.pending;
  book.pending=0;
  player.save();
  book.occupied=!!load(n);
  write(n,book);
}
