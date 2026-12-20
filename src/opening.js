import { front, icon, prepareGuide } from './graphics/opening/front.js';

// Keep the title screen independent of WebGL so even a failed boot has a UI.
const byId = id => document.getElementById(id);
const loading = byId('load'), start = byId('start'), home = byId('home');
const guide = byId('guide');
const street = front();
const nextPaint = () => new Promise(resolve => requestAnimationFrame(resolve));

async function stage(progress, label) {
  loading.dataset.percent = Math.round(progress*100)+'%';
  loading.style.setProperty('--progress', progress);
  loading.querySelector('span').textContent = label;
  await nextPaint();
  await nextPaint();
}

function settings({prefs,setPref}) {
  const panel = document.createElement('section');
  panel.id = 'tuning';
  panel.hidden = true;
  panel.innerHTML = `
    <button class="home-back">← Main menu</button><h2>Settings</h2>
    <div class="tune-label">${icon('quality')}Graphics</div>
    <div class="presets" role="group" aria-label="Graphics quality">
      <button value="low">Low</button><button value="medium">Medium</button><button value="high">High</button>
    </div>
    <label for="menu-volume">${icon('sound')}Volume <output for="menu-volume"></output><input type="range" id="menu-volume" name="volume" min="1" max="100"></label>
    <label for="menu-look">${icon('sensitivity')}Look speed <output for="menu-look"></output><input type="range" id="menu-look" name="look" min="0.3" max="2.5" step="0.1"></label>
    <label>${icon('camera')}Invert camera <input type="checkbox" name="invert"></label>`;
  guide.after(panel);
  function sync() {
    for (const b of panel.querySelectorAll('.presets button'))
      b.setAttribute('aria-pressed', String(b.value === prefs.quality));
    for (const input of panel.querySelectorAll('input')) {
      const v = prefs[input.name];
      if (input.type === 'checkbox') input.checked = v;
      else {
        input.value = v;
        input.previousElementSibling.textContent = input.name === 'volume' ? v+'%' : v.toFixed(1)+'×';
      }
    }
  }
  for (const b of panel.querySelectorAll('.presets button')) b.onclick = () => { setPref('quality', b.value); sync(); };
  for (const input of panel.querySelectorAll('input')) input.oninput = () => {
    setPref(input.name, input.type === 'checkbox' ? input.checked : +input.value);
    sync();
  };
  return { panel, sync };
}

function menu(installModes, preferences) {
  const { panel, sync } = settings(preferences);
  let active = home;
  function show(section, focus) {
    if (section === home) street.restore();
    active.hidden = true;
    active = section;
    active.hidden = false;
    start.scrollTop = 0;
    focus.focus({ preventScroll: true });
  }
  const controls = prepareGuide();
  byId('guide-open').onclick = () => {
    controls();
    show(guide, guide.querySelector('[aria-pressed=true]'));
  };
  byId('open-tuning').onclick = () => {
    sync();
    show(panel, panel.querySelector('[aria-pressed=true]'));
  };
  panel.querySelector('.home-back').onclick = () => show(home, byId('open-tuning'));
  installModes(show);
  const modes = byId('modes');
  modes.querySelectorAll('.mode-choice').forEach((b,i) => {
    const preview = () => street.preview(i);
    b.addEventListener('focus', preview);
    b.addEventListener('pointerenter', preview);
    b.addEventListener('pointerleave', () => {
      if (!modes.hidden && modes.contains(document.activeElement)) {
        const selected = [...modes.querySelectorAll('.mode-choice')].indexOf(document.activeElement);
        if (selected >= 0) street.preview(selected);
      }
    });
  });
  byId('sound').addEventListener('click', () => {
    if (!start.hidden) preferences.setPref('sound', byId('sound').getAttribute('aria-pressed') === 'true');
  });
  for (const back of [guide, byId('modes')].map(section => section.querySelector('.home-back'))) {
    back.onclick = () => show(home, byId(active === guide ? 'guide-open' : 'enter-city'));
  }
  byId('again').addEventListener('click', () => show(home, byId('enter-city')));
  window.addEventListener('keydown', event => {
    if (start.hidden || start.inert || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Escape' && active !== home) {
      event.preventDefault();
      event.stopImmediatePropagation();
      active.querySelector('.home-back').click();
      return;
    }
    if (event.target.closest('#soundbar,input,select')) return;
    if (event.target.id === 'turntable' && ['ArrowLeft','ArrowRight'].includes(event.key)) return;
    if (event.repeat && event.key === 'Enter') {
      event.preventDefault();
      return;
    }
    const step = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (active.matches('#garage-menu.lobby') && ['ArrowLeft','ArrowRight'].includes(event.key)) {
      event.preventDefault();
      active.querySelector(step < 0 ? '#browse > button:first-child' : '#browse > button:last-child').click();
      active.querySelector('#catalogue [aria-pressed=true]').focus({ preventScroll: true });
      return;
    }
    if (step) {
      const options = [...active.querySelectorAll('button:enabled')].filter(b => b.getClientRects().length);
      const i = options.indexOf(document.activeElement);
      options[(Math.max(i, 0) + step + options.length) % options.length].focus();
      event.preventDefault();
    } else if (event.key === 'Enter' && !event.target.closest('button') && !event.repeat) {
      [...active.querySelectorAll('button:enabled')].find(b => b.getClientRects().length && !b.matches('.home-back'))?.click();
      event.preventDefault();
    }
  }, true);
}

async function boot() {
  try {
    await stage(.12, 'Loading Crossroads');
    const { launch } = await import('./main.js');
    await launch(stage);
    const { startNeighbourhoods } = await import('./neighbourhoods.js');
    startNeighbourhoods();
    const { installModes } = await import('./race/menu.js');
    menu(installModes, await import('./gameplay/player/prefs.js'));
    await stage(1, 'Ready');
    start.inert = false;
    loading.classList.add('ready');
    byId('enter-city').focus({ preventScroll: true });
    setTimeout(() => loading.remove(), 550);
  } catch (error) {
    console.error('Crossroads startup failed', error);
    loading.classList.add('failed');
    loading.querySelector('span').textContent = /webgl/i.test(error.message)
      ? 'WebGL is unavailable. Enable hardware acceleration and try again.'
      : 'The city could not load. Check your connection and try again.';
    const retry = loading.querySelector('button');
    retry.hidden = false;
    retry.onclick = () => location.reload();
  }
}
boot();
