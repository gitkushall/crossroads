import { SLOTS, activeSlot, backup, forget, load, restoreBackup, useSlot } from '../player/save.js';
import { $ } from '../../shared/layout.js';
import { PRICES } from '../player/settings.js';
import { play } from '../player/player.js';

const CARS = [['hatch', 'Hatchback'], ['sedan', 'Saloon'], ['suv', 'SUV'], ['pickup', 'Pickup'], ['van', 'Van'], ['taxi', 'Taxi'], ['bike', 'Motorbike']], COLOURS = [['Red', 0x8e1717], ['Blue', 0x2a5aa8], ['Green', 0x2f4f3a], ['Orange', 0xd4651c], ['Silver', 0xb8bcc0], ['White', 0xf1f1ee], ['Black', 0x16171a]];
let type = 'hatch', paint = COLOURS[0][1];
function row(id, list, make, choose) {
  list.forEach((item, i) => { const b = document.createElement('button'); make(b, item); b.addEventListener('click', () => { choose(item); show(); }); $(id).append(b); });
}
row('#pickCar', CARS, (b, [, n]) => { b.textContent = n; }, ([t]) => { type = t; });
row('#pickPaint', COLOURS, (b, [n, c]) => { b.className = 'dot'; b.title = n; b.setAttribute('aria-label', n); b.style.background = '#' + c.toString(16).padStart(6, '0'); }, ([, c]) => { paint = c; });
function show() { // a new game: pick any first car. Later: the cars you own
  const s = load(), mine = t => !s || !!s.cars[t];
  const owned = mine(type), name = CARS.find(([t]) => t === type)[1];
  const colour = s?.cars[type]?.paint ?? (type === 'taxi' ? 0xf2c200 : paint);
  const preview = $('#display-bay');
  preview.dataset.type = type;
  preview.dataset.paint = String(colour);
  $('#vehicle-name').textContent = name;
  $('#vehicle-state').textContent = !s ? (type === 'bike' ? 'Yours in every game' : 'First car') : owned ? 'Owned' : '$' + PRICES[type] + ' · Garage only';
  $('#play').disabled = !owned;
  $('#play b').textContent = owned ? 'Enter the city' : 'Preview only';
  $('#owned').textContent = owned ? 'Buy cars, swap and change colours at a garage.' : 'Choose an owned car to play. You can buy this one at a garage.';
  [...$('#pickCar').children].forEach((b, i) => { const [t, n] = CARS[i]; b.classList.toggle('for-sale', !mine(t)); b.title = mine(t) ? n : `Preview ${n} · $${PRICES[t]} at a garage`; b.textContent = mine(t) ? n : `${n} $${PRICES[t]}`; b.setAttribute('aria-pressed', String(t === type)); });
  [...$('#pickPaint').children].forEach((b, i) => b.setAttribute('aria-pressed', String(COLOURS[i][1] === paint)));
  $('#pickPaint').hidden = !!s || type === 'taxi'; $('#owned').hidden = !s; $('#saved').hidden = !s; if (s) $('#saved span').textContent = `Save ${activeSlot()} · You have $${s.money}.`;
}
{ const s = load(); if (s) type = s.type; show(); }
$('#play').addEventListener('click', () => play(type, type === 'taxi' ? 0xf2c200 : paint));
$('#watch').addEventListener('click', () => { $('#start').hidden = true; });
const again = document.createElement('button'); again.id = 'again'; again.textContent = 'Play'; $('#body').prepend(again); again.addEventListener('click', () => { const s = load(); if (s) type = s.type; $('#start').hidden = false; show(); });

// ---- save slots: pick one, start a new game in an empty one, delete, back up
const NAMES = Object.fromEntries(CARS);
const ago = t => { if (!t) return ''; const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`; };
const hours = s => s < 3600 ? `${Math.max(1, Math.round(s / 60))} min played` : `${(s / 3600).toFixed(1)} h played`;
export function chooseSlot(n) { // then pick the car: your own cars, or any first car in an empty slot
  useSlot(n); const s = load(n); type = s ? s.type : 'hatch'; paint = COLOURS[0][1]; show(); $('#start').hidden = false; document.dispatchEvent(new Event('slotchosen'));
}
export function showSlots() {
  const list = $('#slotList'); list.replaceChildren();
  for (let n = 1; n <= SLOTS; n++) {
    const s = load(n), card = document.createElement('div'); card.className = 'slot' + (s ? '' : ' empty') + (n === activeSlot() && s ? ' last' : '');
    const head = document.createElement('strong'); head.textContent = `Save ${n}`;
    const info = document.createElement('span'); info.textContent = s ? [`$${s.money}`, NAMES[s.type], s.jobs ? `${s.jobs} job${s.jobs > 1 ? 's' : ''}` : '', s.played ? hours(s.played) : '', ago(s.at)].filter(Boolean).join(' · ') : 'Empty';
    const go = document.createElement('button'); go.className = 'go'; go.textContent = s ? 'Continue' : 'New game';
    go.addEventListener('click', () => chooseSlot(n));
    card.append(head, info, go);
    if (s) { const del = document.createElement('button'); del.className = 'del'; del.textContent = 'Delete'; del.addEventListener('click', () => { if (del.dataset.sure) { forget(n); showSlots(); } else { del.dataset.sure = '1'; del.textContent = 'Sure? Delete'; setTimeout(() => { if (del.isConnected) { delete del.dataset.sure; del.textContent = 'Delete'; } }, 3000); } }); card.append(del); }
    list.append(card);
  }
}
$('#backupSave').addEventListener('click', () => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([backup()], { type: 'application/json' })); a.download = `crossroads-saves-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
});
$('#restoreSave').addEventListener('click', () => $('#backupFile').click());
$('#backupFile').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; const n = restoreBackup(await f.text());
  $('#slots-menu .hint').textContent = n ? `Loaded ${n} save${n > 1 ? 's' : ''} from the backup.` : 'That file is not a Crossroads backup.'; showSlots();
});
document.addEventListener('showslots', showSlots);
