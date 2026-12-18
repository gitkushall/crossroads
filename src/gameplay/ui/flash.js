// A camera flash over the whole screen.
let el = null;
export function flash() {
  if (typeof document === 'undefined' || !document.body || !document.body.append) return;
  if (!el) { el = document.createElement('div'); el.id = 'flash'; document.body.append(el); }
  el.classList.remove('go'); void el.offsetWidth; el.classList.add('go');
}
