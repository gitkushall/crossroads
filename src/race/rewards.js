import { load } from '../gameplay/player/save.js';

const key='crossroads-challenges';
const record=(spec,model)=>spec.id+'-'+model;
function read() {
  try {
    const data=JSON.parse(localStorage.getItem(key));
    if(data?.best && typeof data.best==='object' && !Array.isArray(data.best) &&
        Number.isSafeInteger(data.pending) && data.pending>=0) {
      for(const [id,t] of Object.entries(data.best)) if(!Number.isFinite(t) || t<=0) delete data.best[id];
      return data;
    }
  } catch { /* Keep session progress in memory if storage is disabled. */ }
  return {best:{},pending:0};
}
let book=read();
function write() {
  try {localStorage.setItem(key,JSON.stringify(book));} catch { /* session only */ }
}
export function resetRewards() {
  book={best:{},pending:0};
  write();
}
export function reward(spec,model) {
  const best=book.best[record(spec,model)];
  return {best,cash:best?Math.ceil(spec.cash/3):spec.cash};
}
export const pendingCash=()=>book.pending;

// Don't create a profile until the player has picked their first car.
// For an existing profile, change only money and preserve all garage data.
export function award(run) {
  const q=run.challenge;
  if(!run.complete || !q?.won || q.receipt) return;
  const model=run.me.car.type, {cash,best}=reward(q.spec,model);
  const pb=!best || run.elapsed<best;
  if(pb) book.best[record(q.spec,model)]=run.elapsed;
  let balance;
  const s=load();
  if(s) try {
    const profile=JSON.parse(localStorage.getItem('crossroads-save'));
    profile.money=s.money+cash;
    localStorage.setItem('crossroads-save',JSON.stringify(profile));
    balance=profile.money;
  } catch { /* collect on entry */ }
  if(balance===undefined) book.pending+=cash;
  q.receipt={cash,balance,pb};
  write();
}
export function collect(player) {
  if(!player || !book.pending) return;
  player.money+=book.pending;
  book.pending=0;
  player.save();
  write();
}
