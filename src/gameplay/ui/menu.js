import { load, forget } from '../player/save.js';
import { $ } from '../../shared/layout.js';
import { PRICES } from '../player/settings.js';
import { play } from '../player/player.js';

const CARS = [['hatch', 'Hatchback'], ['sedan', 'Saloon'], ['suv', 'SUV'], ['pickup', 'Pickup'], ['van', 'Van'], ['taxi', 'Taxi']], COLOURS = [['Red', 0x8e1717], ['Blue', 0x2a5aa8], ['Green', 0x2f4f3a], ['Orange', 0xd4651c], ['Silver', 0xb8bcc0], ['White', 0xf1f1ee], ['Black', 0x16171a]];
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
  $('#vehicle-state').textContent = !s ? 'First car' : owned ? 'Owned' : '$' + PRICES[type] + ' · Garage only';
  $('#play').disabled = !owned;
  $('#play b').textContent = owned ? 'Enter the city' : 'Preview only';
  $('#owned').textContent = owned ? 'Buy cars and change colours at a garage.' : 'Choose an owned car to play. You can buy this one at a garage.';
  [...$('#pickCar').children].forEach((b, i) => { const [t, n] = CARS[i]; b.classList.toggle('for-sale', !mine(t)); b.title = mine(t) ? n : `Preview ${n} · $${PRICES[t]} at a garage`; b.textContent = mine(t) ? n : `${n} $${PRICES[t]}`; b.setAttribute('aria-pressed', String(t === type)); });
  [...$('#pickPaint').children].forEach((b, i) => b.setAttribute('aria-pressed', String(COLOURS[i][1] === paint)));
  $('#pickPaint').hidden = !!s || type === 'taxi'; $('#owned').hidden = !s; $('#saved').hidden = !s; if (s) $('#saved span').textContent = `You have $${s.money}.`;
}
{ const s = load(); if (s) type = s.type; show(); }
$('#play').addEventListener('click', () => play(type, type === 'taxi' ? 0xf2c200 : paint));
$('#watch').addEventListener('click', () => { $('#start').hidden = true; });
$('#forget').addEventListener('click', () => { forget(); show(); });
const again = document.createElement('button'); again.id = 'again'; again.textContent = 'Play'; $('#body').prepend(again); again.addEventListener('click', () => { const s = load(); if (s) type = s.type; $('#start').hidden = false; show(); });
