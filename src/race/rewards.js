import { load, activeSlot } from '../gameplay/player/save.js';

// Local single-save builds used the unsuffixed key. Like the game's own
// migration, leave those records with save 1. Other slots start fresh.
const key=n=>n===1?'crossroads-challenges':'crossroads-challenges-'+n;
const record=(id,model,tier)=>id+'-'+model+'-'+tier;
const books=new Map();
const empty=()=>({best:{},medals:{},pending:0});
function read(n) {
  try {
    const data=JSON.parse(localStorage.getItem(key(n)));
    if(data?.best && typeof data.best==='object' && !Array.isArray(data.best) &&
        Number.isSafeInteger(data.pending) && data.pending>=0) {
      for(const [id,t] of Object.entries(data.best)) if(!Number.isFinite(t) || t<=0) delete data.best[id];
      if(!data.medals || typeof data.medals!=='object' || Array.isArray(data.medals)) data.medals={};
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
export function reward(task,model,tier,n=activeSlot()) {
  const book=bookFor(n), k=record(task.id,model,tier), best=book.best[k];
  const cash=task.cash[tier];
  // A completed short challenge still opens Medium, but its few-second
  // time would be an impossible personal best on the new route.
  const unlocked=tier===0 || !!book.best[record(task.id,model,tier-1)] ||
    (tier===1 && !!book.best[task.id+'-'+model]);
  return {best,cash:best?Math.ceil(cash/3):cash,medal:book.medals[k]||0,unlocked};
}
export function hasPaint(model,index,n=activeSlot()) {
  return index===0 || Object.entries(bookFor(n).medals).some(([key,rank])=>
    key.endsWith('-'+model+'-'+(index-1)) && rank===3);
}
export const pendingCash=(n=activeSlot())=>bookFor(n).pending;

// A purchase can be the first use of a save slot. Only consume its challenge
// credit after the updated collection and balance have been written together.
export function storeGarage(n,profile) {
  const book=bookFor(n);
  try {
    localStorage.setItem('crossroads-save-'+n,JSON.stringify(profile));
  } catch { return false; }
  book.pending=0;
  book.occupied=true;
  write(n,book);
  return true;
}

export function award(run) {
  const q=run.challenge;
  if(!run.complete || !q?.won || q.receipt) return;
  const n=activeSlot(), book=bookFor(n);
  const {id,tier}=q.spec, model=run.me.car.type, k=record(id,model,tier);
  const {cash:base,best,unlocked}=reward(q.spec.task,model,tier,n);
  if(!unlocked) return;
  const bonus=q.faults===0?Math.round(base*.2):0, cash=base+bonus;
  const newPaint=q.medal===3 && !hasPaint(model,tier+1,n);
  book.medals[k]=Math.max(q.medal,book.medals[k]||0);
  const pb=!best || run.elapsed<best;
  if(pb) book.best[k]=run.elapsed;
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
  q.receipt={cash,bonus,balance,pb,slot:n,newPaint,first:!best};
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
