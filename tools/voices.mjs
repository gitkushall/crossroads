// Records every line in src/gameplay/sound/lines.js in six voices with ElevenLabs, into public/voices.
//   node tools/voices.mjs          shows the cast it would use and how many characters it would spend
//   node tools/voices.mjs --go     records whatever is missing (recordings already made are kept)
// The key is read from ~/.config/crossroads/elevenlabs-key or ELEVENLABS_API_KEY; it never goes into the repo.
import fs from 'fs'; import os from 'os'; import path from 'path';
import { LINES, MOODS, VOICES, slug } from '../src/gameplay/sound/lines.js';

const keyFile = path.join(os.homedir(), '.config', 'crossroads', 'elevenlabs-key');
const key = (process.env.ELEVENLABS_API_KEY || (fs.existsSync(keyFile) ? fs.readFileSync(keyFile, 'utf8') : '')).trim();
if (!key) { console.log(`No ElevenLabs key. Put it in ${keyFile} (one line, nothing else).`); process.exit(1); }
const out = new URL('../public/voices/', import.meta.url).pathname, indexFile = path.join(out, 'index.json'), go = process.argv.includes('--go');
const api = (p, o = {}) => fetch('https://api.elevenlabs.io' + p, { ...o, headers: { 'xi-api-key': key, 'content-type': 'application/json', ...(o.headers || {}) } });
const fail = async (what, r) => { console.log(`${what} failed: ${r.status} ${(await r.text()).slice(0, 300)}`); process.exit(1); };

// the cast: kept from an earlier run, or chosen from the account's voices by gender and age
const old = fs.existsSync(indexFile) ? JSON.parse(fs.readFileSync(indexFile, 'utf8')) : {}, cast = old.cast || {};
if (VOICES.some(v => !cast[v.id])) {
  const r = await api('/v1/voices'); if (!r.ok) await fail('Listing voices', r);
  const all = (await r.json()).voices.map(v => ({ id: v.voice_id, name: v.name, gender: (v.labels && v.labels.gender || '').toLowerCase(), age: (v.labels && v.labels.age || '').toLowerCase() }));
  const taken = new Set(Object.values(cast).map(c => c.id));
  for (const v of VOICES) if (!cast[v.id]) {
    const sex = v.fem ? 'female' : 'male', want = v.age === 'old' ? [a => a.includes('old'), a => a.includes('middle')] : [a => a.includes('young') || a.includes('middle'), () => true];
    const pickOne = want.map(ok => all.find(a => a.gender === sex && ok(a.age) && !taken.has(a.id))).find(Boolean) || all.find(a => !taken.has(a.id));
    if (!pickOne) { console.log('Not enough voices on this account.'); process.exit(1); }
    taken.add(pickOne.id); cast[v.id] = { id: pickOne.id, name: pickOne.name };
  }
}
const jobs = []; for (const v of VOICES) for (const [text, mood] of LINES) { const file = `${v.id}/${slug(text)}.mp3`; if (!fs.existsSync(path.join(out, file))) jobs.push({ v, text, mood, file }); }
const chars = jobs.reduce((n, j) => n + MOODS[j.mood].tags.length + 1 + j.text.length, 0);
console.log('Cast:'); for (const v of VOICES) console.log(`  ${v.id} (${v.fem ? 'woman' : 'man'}, ${v.age}): ${cast[v.id].name}`);
console.log(`${jobs.length} recordings to make, about ${chars} characters.`);
const sub = await api('/v1/user/subscription'); if (sub.ok) { const s = await sub.json(); console.log(`Your plan has used ${s.character_count} of ${s.character_limit} characters this month.`); }
if (!go) { console.log('Nothing recorded. Run again with --go to record.'); process.exit(0); }

fs.mkdirSync(out, { recursive: true }); for (const v of VOICES) fs.mkdirSync(path.join(out, v.id), { recursive: true });
const clips = () => VOICES.flatMap(v => LINES.map(([t]) => `${v.id}/${slug(t)}`).filter(k => fs.existsSync(path.join(out, k + '.mp3'))));
const save = () => fs.writeFileSync(indexFile, JSON.stringify({ cast, clips: clips() }, null, 1));
let model = 'eleven_v3', done = 0;
for (const j of jobs) {
  const body = m => JSON.stringify(m === 'eleven_v3' ? { text: `${MOODS[j.mood].tags} ${j.text}`, model_id: m, voice_settings: { stability: 0 } } // 0: the most expressive
    : { text: j.text, model_id: m, voice_settings: { stability: .3, similarity_boost: .75, style: .65 } });
  let r = await api(`/v1/text-to-speech/${cast[j.v.id].id}?output_format=mp3_44100_64`, { method: 'POST', body: body(model) });
  if (!r.ok && model === 'eleven_v3' && r.status !== 401 && r.status !== 429) { console.log(`eleven_v3 refused (${r.status}: ${(await r.text()).slice(0, 160)}); using eleven_multilingual_v2, without the feeling tags.`); model = 'eleven_multilingual_v2'; r = await api(`/v1/text-to-speech/${cast[j.v.id].id}?output_format=mp3_44100_64`, { method: 'POST', body: body(model) }); }
  if (!r.ok) { save(); await fail(`Recording "${j.text}" (${j.v.id})`, r); }
  fs.writeFileSync(path.join(out, j.file), Buffer.from(await r.arrayBuffer())); done++;
  if (done % 10 === 0 || done === jobs.length) { save(); console.log(`${done} of ${jobs.length}`); }
}
save(); console.log(`Done: ${clips().length} recordings in public/voices.`);
