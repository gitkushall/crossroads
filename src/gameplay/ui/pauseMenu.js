// The pause menu's two inner pages: Settings (sound, volume, look speed, graphics) and Restart (start this save over, or switch save).
import { $ } from '../../shared/layout.js';
import { sky3, state } from '../../shared/state.js';
import { prefs, setPref } from '../player/prefs.js';
import { activeSlot, forget, load } from '../player/save.js';
import { quit } from '../player/player.js';
import { chooseSlot } from './menu.js';
import { skipLessons } from './lessons.js';

const pages = { '#pauseMain': 'Paused', '#settings': 'Settings', '#controls': 'Controls', '#restart': 'Saves' }, page = id => { for (const p in pages) $(p).hidden = p !== id; $('#pauseTitle').textContent = pages[id]; $('#sofar').hidden = id !== '#pauseMain'; };
const pauseHome = () => page('#pauseMain'); document.addEventListener('pausehome', pauseHome); // each time the game pauses
const clock = h => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h % 1 * 60)).padStart(2, '0')}`;

function fill() {
  const on = $('#sound').getAttribute('aria-pressed') === 'true'; $('#setSound').setAttribute('aria-pressed', String(on)); $('#setSound').textContent = on ? 'On' : 'Off';
  $('#setVolume').value = prefs.volume; $('#setLook').value = prefs.look; $('#setLookV').textContent = prefs.look.toFixed(1) + '×'; $('#setInvert').checked = prefs.invert;
  for (const b of $('#setQuality').children) b.setAttribute('aria-pressed', String(b.dataset.q === prefs.quality)); $('#setHour').value = sky3.hour; $('#setHourV').textContent = clock(sky3.hour); $('#setRain').checked = sky3.wantRain > 0;
}
$('#openSettings').addEventListener('click', () => { fill(); page('#settings'); });
$('#setSound').addEventListener('click', () => { $('#sound').click(); setPref('sound', $('#sound').getAttribute('aria-pressed') === 'true'); fill(); });
$('#setVolume').addEventListener('input', e => setPref('volume', +e.target.value));
$('#setLook').addEventListener('input', e => { setPref('look', +e.target.value); fill(); });
$('#setInvert').addEventListener('change', e => setPref('invert', e.target.checked));
for (const b of $('#setQuality').children) b.addEventListener('click', () => { setPref('quality', b.dataset.q); fill(); });
$('#setHour').addEventListener('input', e => { sky3.hour = +e.target.value; $('#hour').value = sky3.hour; fill(); });
$('#setRain').addEventListener('change', e => $(`#wx [data-w="${e.target.checked ? 1 : 0}"]`).click());
$('#controlsList').replaceChildren(...[...document.querySelectorAll('#guide dl')].map(d => d.cloneNode(true))); // copied now: the title screen's guide changes its own list later
$('#openControls').addEventListener('click', () => page('#controls'));
// the sound button at the top and the M key change the same setting
if (typeof MutationObserver === 'function') new MutationObserver(() => { const b = $('#sound'); if (state.player && !b.disabled) setPref('sound', b.getAttribute('aria-pressed') === 'true'); }).observe($('#sound'), { attributes: true, attributeFilter: ['aria-pressed'] });

$('#skipLessons').addEventListener('click', () => { skipLessons(state.player); $('#resume').click(); });

const sure = $('#restartSave');
$('#openRestart').addEventListener('click', () => { const s = load(); $('#restartWhat').textContent = `You are playing Save ${activeSlot()}${s && s.jobs ? `: ${s.jobs} job${s.jobs === 1 ? '' : 's'} done` : ''}.`; sure.textContent = 'Start this save over'; delete sure.dataset.sure; page('#restart'); });
sure.addEventListener('click', () => {
  if (!sure.dataset.sure) { sure.dataset.sure = '1'; sure.textContent = `Sure? Save ${activeSlot()} will be erased`; return; }
  const n = activeSlot(); quit(); forget(n); chooseSlot(n); // straight to choosing a first car
});
$('#switchSave').addEventListener('click', () => { quit(); $('#start').hidden = false; document.dispatchEvent(new Event('toslots')); });
for (const b of document.querySelectorAll('#pause .back')) b.addEventListener('click', pauseHome);
