import { CARS, DRIVE } from '../gameplay/player/settings.js';
import { share } from '../gameplay/player/fuel.js';

const rows = [
  ['topSpeed','Top speed','M3 19a10 10 0 1 1 18 0H3Zm9-4 5-6M6 13H5m7-5V7m6 6h1'],
  ['engine','Engine','M2 10v6m0-3h4m3-9h6m-3 0v3M6 9h2l2-2h6l2 4h2l2-2v9l-3-2h-1v3h-7l-3-3H6Z'],
  ['brake','Brakes','M21 12a9 9 0 1 1-9-9v5a4 4 0 0 1 4 4Zm-6-9a9 9 0 0 1 6 6h-3l-3-3ZM12 12h.1M6 12h.1M12 18h.1'],
  ['tyre','Handling','M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM3 11q9-4 18 0M3 12q7 0 8 9m2 0q1-9 8-9m-9 0h.1'],
  ['fuel','Fuel','M3 21h12M5 21V4h9v17M5 11h9m0 2h2q1 0 1 2v2a2 2 0 0 0 4 0V8l-4-4m4 6h-3V6'],
  ['condition','Condition','M21 7a6 6 0 0 1-8 7L6 21a2 2 0 0 1-3-3l7-7a6 6 0 0 1 7-8l-4 4 4 4Z']
];
const best = {};
for (const [key] of rows.slice(0,4)) {
  best[key] = Math.max(...Object.values(CARS).map(model => model[key]));
}

export function showMeters(container, type, car) {
  const model = CARS[type];
  const status = car && { fuel: share({type, fuel:car.fuel}), condition: 1-(car.hurt || 0) };
  container.innerHTML = rows.map(([key,label,path]) => {
    const health = !(key in best);
    if (health && !status) return '';
    const fraction = health ? status[key] : model[key]/best[key];
    const pct = Math.min(100, Math.max(0, Math.round(100*fraction)));
    const speed = key === 'topSpeed';
    const value = speed ? Math.round(model.topSpeed*DRIVE.topSpeed*3.6) : pct;
    const max = speed ? Math.round(best.topSpeed*DRIVE.topSpeed*3.6) : 100;
    const unit = speed ? ' km/h' : health ? '%' : '/100';
    const tone = !health ? '' : pct <= 15 ? 'critical' : pct <= 35 ? 'low' : 'good';
    return `<div class="spec-row ${tone}" role="meter" aria-label="${label}" aria-valuemin="0"
      aria-valuemax="${max}" aria-valuenow="${value}" aria-valuetext="${value}${unit}" style="--fill:${pct}%">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>
      <span>${label}</span><strong>${value}<small>${unit}</small></strong>
      <div class="spec-track"></div>
    </div>`;
  }).join('');
}
