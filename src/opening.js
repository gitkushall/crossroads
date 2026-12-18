// Keep the title screen independent of WebGL so even a failed boot has a UI.
const byId = id => document.getElementById(id);
const loading = byId('load'), start = byId('start'), home = byId('home');
const guide = byId('guide');
const nextPaint = () => new Promise(resolve => requestAnimationFrame(resolve));

async function stage(progress, label) {
  loading.style.setProperty('--progress', progress);
  loading.querySelector('span').textContent = label;
  await nextPaint();
  await nextPaint();
}

function menu(installModes) {
  let active = home;
  function show(section, focus) {
    active.hidden = true;
    active = section;
    active.hidden = false;
    start.scrollTop = 0;
    focus.focus({ preventScroll: true });
  }
  byId('guide-open').onclick = () => show(guide, guide.querySelector('button'));
  installModes(show);
  for (const back of [guide, byId('modes')].map(section => section.querySelector('.home-back'))) {
    back.onclick = () => show(home, byId(active === guide ? 'guide-open' : 'enter-city'));
  }
  // Preserve the original reset handler, but protect the save from a
  // stray Enter when navigating with the keyboard.
  byId('forget').addEventListener('click', event => {
    if (!window.confirm('Start from zero? This will erase your saved cars, money and progress on this device.')) {
      event.stopImmediatePropagation();
    }
  }, true);
  byId('again').addEventListener('click', () => show(home, byId('enter-city')));
  window.addEventListener('keydown', event => {
    if (start.hidden || start.inert || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Escape' && active !== home) {
      event.preventDefault();
      event.stopImmediatePropagation();
      active.querySelector('.home-back').click();
      return;
    }
    if (event.target.closest('#soundbar,input')) return;
    if (event.target.id === 'turntable' && ['ArrowLeft','ArrowRight'].includes(event.key)) return;
    if (event.repeat && event.key === 'Enter') {
      event.preventDefault();
      return;
    }
    const step = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (step && active !== guide) {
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
    menu(installModes);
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
