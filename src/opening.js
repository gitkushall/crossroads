// Keep the title screen independent of WebGL so even a failed boot has a UI.
const byId = id => document.getElementById(id);
const loading = byId('load'), start = byId('start'), home = byId('home');
const garage = byId('garage-menu'), guide = byId('guide'), slots = byId('slots-menu');
const nextPaint = () => new Promise(resolve => requestAnimationFrame(resolve));

async function stage(progress, label) {
  loading.style.setProperty('--progress', progress);
  loading.querySelector('span').textContent = label;
  await nextPaint();
  await nextPaint();
}

function menu() {
  let active = home;
  function show(section, focus) {
    active.hidden = true;
    active = section;
    active.hidden = false;
    start.scrollTop = 0;
    focus.focus({ preventScroll: true });
  }
  const toSlots = () => { document.dispatchEvent(new Event('showslots')); show(slots, slots.querySelector('.slot .go')); }; // Play: choose a save first, then the car
  byId('enter-city').onclick = toSlots;
  document.addEventListener('slotchosen', () => show(garage, byId('pickCar').querySelector('[aria-pressed="true"]')));
  document.addEventListener('toslots', toSlots); // from the pause menu
  byId('guide-open').onclick = () => show(guide, guide.querySelector('button'));
  for (const back of start.querySelectorAll('.home-back')) {
    back.onclick = () => active === garage ? toSlots() : show(home, byId(active === slots ? 'enter-city' : 'guide-open'));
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
    if (event.target.closest('#soundbar')) return;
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
      active.querySelector('button').click();
      event.preventDefault();
    }
  }, true);
}

async function boot() {
  try {
    await stage(.12, 'Loading Crossroads');
    const { launch } = await import('./main.js');
    await launch(stage);
    menu();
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
