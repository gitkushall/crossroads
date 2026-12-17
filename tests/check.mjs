// npm run check: gameplay and graphics stay apart, and the game runs without graphics.
import fs from 'fs'; import path from 'path'; let bad = 0;
const root = new URL('../src/', import.meta.url).pathname, walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.js') ? [path.join(d, e.name)] : []);
const banned = { gameplay: ['graphics', 'three'], graphics: ['gameplay'], shared: ['graphics', 'gameplay', 'three'] };
for (const f of walk(root)) { const side = path.relative(root, f).split('/')[0]; if (!banned[side]) continue;
  for (const m of fs.readFileSync(f, 'utf8').matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) { const to = m[1].startsWith('.') ? path.relative(root, path.resolve(path.dirname(f), m[1])).split('/')[0] : m[1]; if (banned[side].includes(to)) { bad++; console.log('FAIL', path.relative(root, f), 'must not import', m[1]); } } }
if (bad) process.exit(1); console.log('ok   gameplay and graphics are separate');
const T = await import('./headless.mjs'); T.start(); T.run(60); T.check('runs a minute without graphics', T.cars.length > 5 && T.peds.length > 5 && T.cars.every(c => isFinite(c.cx + c.cz)) && T.peds.every(p => isFinite(p.x + p.z)), `${T.cars.length} cars, ${T.peds.length} people`); T.done();
