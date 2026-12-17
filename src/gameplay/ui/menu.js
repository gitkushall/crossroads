import { load, forget } from '../player/save.js';
import { $ } from '../../shared/layout.js';
import { play } from '../player/player.js';

const CARS = [['hatch', 'Hatchback'], ['sedan', 'Saloon'], ['suv', 'SUV'], ['pickup', 'Pickup'], ['van', 'Van'], ['taxi', 'Taxi']], COLOURS = [['Red', 0x8e1717], ['Blue', 0x2a5aa8], ['Green', 0x2f4f3a], ['Orange', 0xd4651c], ['Silver', 0xb8bcc0], ['White', 0xf1f1ee], ['Black', 0x16171a]];
const last = load(); let type = last && CARS.some(c => c[0] === last.type) ? last.type : 'hatch', paint = last && COLOURS.some(c => c[1] === last.paint) ? last.paint : COLOURS[0][1];
function row(id, list, make, choose) {
  list.forEach((item, i) => { const b = document.createElement('button'); make(b, item); b.setAttribute('aria-pressed', String(item.includes(type) || item.includes(paint))); b.addEventListener('click', () => { [...$(id).children].forEach(x => x.setAttribute('aria-pressed', String(x === b))); choose(item); }); $(id).append(b); });
}
row('#pickCar', CARS, (b, [, n]) => { b.textContent = n; }, ([t]) => { type = t; });
row('#pickPaint', COLOURS, (b, [n, c]) => { b.className = 'dot'; b.title = n; b.setAttribute('aria-label', n); b.style.background = '#' + c.toString(16).padStart(6, '0'); }, ([, c]) => { paint = c; });
$('#play').addEventListener('click', () => play(type, type === 'taxi' ? 0xf2c200 : paint));
$('#watch').addEventListener('click', () => { $('#start').hidden = true; });
function showSaved() { const s = load(); $('#saved').hidden = !s; if (s) $('#saved span').textContent = `You have $${s.money}.`; }
$('#forget').addEventListener('click', () => { forget(); showSaved(); }); showSaved();
const again = document.createElement('button'); again.id = 'again'; again.textContent = 'Play'; $('#body').prepend(again); again.addEventListener('click', () => { $('#start').hidden = false; showSaved(); });
