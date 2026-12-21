// Plays every Dry Run question with its examples and compares the answers with the right ones.
// npm run check:dry-run [part of a name]
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { rolldown } from 'rolldown';

const src = resolve(import.meta.dirname, '../src/dryrun');
const files = readdirSync(join(src, 'runs')).filter((f) => f.endsWith('.ts'));
const dir = mkdtempSync(join(tmpdir(), 'dry-run-'));
const entry = join(dir, 'entry.ts');
const from = (f) => JSON.stringify(join(src, f));
writeFileSync(entry, `export { record } from ${from('engine.ts')};\n${files.map((f, i) => `import r${i} from ${from(`runs/${f}`)};`).join('\n')}\nexport const all = [${files.map((f, i) => `[${JSON.stringify(f)}, r${i}]`).join(', ')}];`);
let bad = 0, played = 0, steps = 0, most = [0, ''];
const say = (id, text) => { bad++; console.log(`FAIL ${id}: ${text}`); };
try {
  const bundle = await rolldown({ input: entry, logLevel: 'silent' });
  await bundle.write({ file: join(dir, 'out.mjs'), format: 'esm' });
  const { record, all } = await import(pathToFileURL(join(dir, 'out.mjs')).href);
  const known = new Map();
  for (const [file, runs] of all) for (const [id, q] of Object.entries(runs)) {
    if (known.has(id)) say(id, `written twice (${known.get(id).file} and ${file})`);
    known.set(id, { file, q });
    if (process.argv[2] && !id.includes(process.argv[2]) && !file.includes(process.argv[2])) continue;
    played++;
    [[q.input, q.want], ...(q.more ?? [])].forEach(([input, want], n) => {
      try {
        const { frames, answer } = record(q, input);
        if (JSON.stringify(answer) !== JSON.stringify(want)) say(id, `${JSON.stringify(input)} gave ${JSON.stringify(answer)}, should be ${JSON.stringify(want)}`);
        if (!frames.length) say(id, `no steps for ${JSON.stringify(input)}`);
        if (n === 0 && frames.length < 3) say(id, `only ${frames.length} steps`);
        for (const f of frames) if (!f.note || /undefined|NaN|\[object/.test(f.note + JSON.stringify(f.views))) { say(id, `broken step: ${f.note}`); break; }
        if (n === 0) { steps += frames.length; if (frames.length > most[0]) most = [frames.length, id]; if (frames.length > 160) console.log(`long ${id}: ${frames.length} steps`); }
      } catch (e) { say(id, `${JSON.stringify(input)} ${String(e.stack).split('\n').slice(0, 2).join(' ')}`); }
    });
  }
  // Every question of the sheet must have a run, and every run must be reachable.
  const sheet = JSON.parse(readFileSync(join(src, 'sheet.json'), 'utf8'));
  const wanted = new Set(sheet.questions.map((s) => s.run ?? s.slug));
  const missing = [...wanted].filter((id) => !known.has(id));
  if (!process.argv[2]) {
    if (missing.length) { bad++; console.log(`MISSING ${missing.length}: ${missing.join(', ')}`); }
    for (const id of known.keys()) if (!wanted.has(id)) say(id, 'is not in sheet.json');
    for (const s of sheet.questions) if (known.has(s.run ?? s.slug) && known.get(s.run ?? s.slug).file !== `${s.file}.ts`) say(s.slug, `is in ${known.get(s.run ?? s.slug).file}, sheet.json says ${s.file}.ts`);
    console.log(`${sheet.questions.length} questions in the sheet`);
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
console.log(`${played} questions played, ${steps} steps, longest ${most[1]} (${most[0]}), ${bad} problems`);
process.exitCode = bad ? 1 : 0;
