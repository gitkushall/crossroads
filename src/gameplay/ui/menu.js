import { SLOTS, activeSlot, backup, forget, load, restoreBackup, useSlot } from '../player/save.js';
import { $ } from '../../shared/layout.js';
import { PRICES } from '../player/settings.js';
import { play } from '../player/player.js';
import { setView } from '../camera/controls.js';
import { cam, goal } from '../camera/orbit.js';

const CARS = [['hatch', 'Hatchback'], ['sedan', 'Saloon'], ['suv', 'SUV'], ['pickup', 'Pickup'], ['van', 'Van'], ['taxi', 'Taxi'], ['bike', 'Motorbike'], ['kestrel', 'Kestrel'], ['vortex', 'Vortex']], COLOURS = [['Red', 0x8e1717], ['Blue', 0x2a5aa8], ['Green', 0x2f4f3a], ['Orange', 0xd4651c], ['Silver', 0xb8bcc0], ['White', 0xf1f1ee], ['Black', 0x16171a]];
let type = 'hatch', paint = COLOURS[0][1];
function row(id, list, make, choose) {
  list.forEach((item, i) => { const b = document.createElement('button'); make(b, item); b.addEventListener('click', () => { choose(item); show(); }); $(id).append(b); });
}
row('#pickCar', CARS, (b, [t, n]) => { b.dataset.model=t; b.textContent = n; }, ([t]) => { type = t; });
row('#pickPaint', COLOURS, (b, [n, c]) => { b.className = 'dot'; b.title = n; b.setAttribute('aria-label', n); b.style.background = '#' + c.toString(16).padStart(6, '0'); }, ([, c]) => { paint = c; });
function show() { // a new game: pick any first car. Later: the cars you own
  const s = load(), mine = t => !s || !!s.cars[t];
  const owned = mine(type), name = CARS.find(([t]) => t === type)[1];
  const colour = s?.cars[type]?.paint ?? (type === 'taxi' ? 0xf2c200 : paint);
  const preview = $('#display-bay');
  preview.dataset.type = type;
  preview.dataset.paint = String(colour);
  $('#vehicle-name').textContent = name;
  $('#play').disabled = !owned;
  $('#play b').textContent = owned ? 'Enter the city' : `$${PRICES[type]} at a garage`;
  [...$('#pickCar').children].forEach((b, i) => { const [t, n] = CARS[i]; b.classList.toggle('for-sale', !mine(t)); b.title = mine(t) ? n : `Preview ${n} · $${PRICES[t]} at a garage`; b.textContent = mine(t) ? n : `${n} $${PRICES[t]}`; b.setAttribute('aria-pressed', String(t === type)); });
  [...$('#pickPaint').children].forEach((b, i) => b.setAttribute('aria-pressed', String(COLOURS[i][1] === paint)));
  $('#pickPaint').hidden = !!s || type === 'taxi'; $('#vehicle-state').textContent = s ? `$${s.money}` : '';
}
{ const s = load(); if (s) type = s.type; show(); }
$('#play').addEventListener('click', () => play(type, type === 'taxi' ? 0xf2c200 : paint));
$('#watch').addEventListener('click', () => { setView('aerial'); Object.assign(cam, goal, { dist: goal.dist * 1.35 }); }); // always the crossroads, never the roof you happened to leave from
$('#again').addEventListener('click', () => { const s = load(); if (s) type = s.type; $('#start').hidden = false; show(); });

// ---- save slots: pick one, start a new game in an empty one, delete, back up
const NAMES = Object.fromEntries(CARS);
const ago = t => { if (!t) return ''; const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`; };
const hours = s => s < 3600 ? `${Math.max(1, Math.round(s / 60))} min played` : `${(s / 3600).toFixed(1)} h played`;
export function chooseSlot(n) { // then pick the car: your own cars, or any first car in an empty slot
  useSlot(n); const s = load(n); type = s ? s.type : 'hatch'; paint = COLOURS[0][1]; show(); $('#start').hidden = false; document.dispatchEvent(new Event('slotchosen'));
}
const PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>', BIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';
const tag = (name, cls, text) => { const e = document.createElement(name); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
export function showSlots() { // one card per save: the vehicle, the money, how far you got; an empty one is a plain "+ New game"
  const list = $('#slotList'); list.replaceChildren();
  for (let n = 1; n <= SLOTS; n++) {
    const s = load(n), last = !!s && n === activeSlot(), card = tag('div', 'slot' + (s ? '' : ' empty') + (last ? ' last' : '')), pic = tag('div', 'pic'), info = tag('div', 'info');
    if (s) { const img = tag('img'); img.src = `/vehicles/${s.type}.webp`; img.alt = ''; img.draggable = false; pic.append(img); if (last) pic.append(tag('em', 'badge', 'Last played')); } else pic.innerHTML = PLUS;
    info.append(tag('strong', '', `Save ${n}`)); if (s) info.append(tag('b', '', `$${s.money}`), tag('span', '', NAMES[s.type]), tag('small', '', [s.jobs ? `${s.jobs} job${s.jobs > 1 ? 's' : ''}` : 'No jobs yet', s.played ? hours(s.played) : ''].filter(Boolean).join(' · ')), tag('small', '', s.at ? 'Last played ' + ago(s.at) : ''));
    const go = tag('button', 'go', s ? 'Continue' : 'New game'); go.addEventListener('click', () => chooseSlot(n)); card.append(pic, info, go);
    if (s) {
      const del = tag('button', 'del'); del.innerHTML = BIN; del.setAttribute('aria-label', `Delete save ${n}`); card.append(del);
      del.addEventListener('click', () => { if (del.dataset.sure) { forget(n); showSlots(); } else { del.dataset.sure = '1'; del.textContent = 'Delete?'; setTimeout(() => { if (del.isConnected) { delete del.dataset.sure; del.innerHTML = BIN; } }, 3000); } });
    }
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
document.addEventListener('showslots', () => { // nobody has played yet: three empty slots say nothing to a new player, so Play goes straight to the vehicles
  showSlots(); if (Array.from({ length: SLOTS }, (_, i) => load(i + 1)).some(Boolean)) return;
  const back = !$('#garage-menu').hidden; queueMicrotask(() => back ? $('#slots-menu .home-back').click() : chooseSlot(1)); // from the vehicles, Back goes to Play instead
});
