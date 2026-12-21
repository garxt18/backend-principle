import type { Json } from './engine';
import type { Question } from './sheet';
import type { Ask, Reply } from './worker';

export type Recording = Extract<Reply, { kind: 'done' }>;
const LIMIT = 3000;

/** Records a question in the background. Loading may take as long as it takes, but the calculation gets 3 seconds. */
export function play(q: Question, input: Record<string, Json> | null, signal: AbortSignal): Promise<Recording> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    let timer = 0;
    const end = (fn: () => void) => { window.clearTimeout(timer); worker.terminate(); fn(); };
    signal.addEventListener('abort', () => end(() => reject(new DOMException('', 'AbortError'))), { once: true });
    worker.onerror = () => end(() => reject(new Error('This question could not be loaded. Check your connection and try again.')));
    worker.onmessage = ({ data }: MessageEvent<Reply>) => {
      if (data.kind === 'ready') timer = window.setTimeout(() => end(() => reject(new Error('This input takes too long. Try a smaller one.'))), LIMIT);
      else if (data.kind === 'failed') end(() => reject(new Error(data.message)));
      else end(() => resolve(data));
    };
    worker.postMessage({ file: q.file, run: q.run ?? q.slug, input } satisfies Ask);
  });
}

/* ---- your own example ---- */
const MAX_VALUES = 80;
const MAX_TEXT = 60;
type Kind = 'number' | 'text' | 'yes/no' | 'null' | 'list';
const kind = (v: Json): Kind => (v === null ? 'null' : Array.isArray(v) ? 'list' : typeof v === 'number' ? 'number' : typeof v === 'boolean' ? 'yes/no' : 'text');

/** What the example contains, level by level. A new input may contain the same kinds of things and nothing else. */
function shape(v: Json, depth: number, into: Set<Kind>[]) {
  (into[depth] ??= new Set()).add(kind(v));
  if (Array.isArray(v)) v.forEach((x) => shape(x, depth + 1, into));
}

export const asText = (v: Json) => (typeof v === 'string' ? v : JSON.stringify(v).replace(/,/g, ', '));

/** Reads what was typed for one field, or says in plain words what is wrong with it. */
export function parse(text: string, example: Json): { value: Json } | { error: string } {
  if (typeof example === 'string') return text.length > MAX_TEXT ? { error: `At most ${MAX_TEXT} letters.` } : { value: text };
  let value: Json;
  try { value = JSON.parse(text.trim()) as Json; } catch {
    return { error: Array.isArray(example) ? `Write a list like ${asText(example).slice(0, 60)}` : typeof example === 'number' ? 'Write a number.' : 'Write true or false.' };
  }
  const allowed: Set<Kind>[] = [], given: Set<Kind>[] = [];
  shape(example, 0, allowed); shape(value, 0, given);
  for (let d = 0; d < given.length; d++) for (const k of given[d]) {
    if (!allowed[d] && d > 0 && allowed.length === d) continue; // the example has an empty list here
    if (!allowed[d]?.has(k)) return { error: `This does not look like the example ${asText(example).slice(0, 60)}` };
  }
  let count = 0, wrong = '';
  const walk = (v: Json) => {
    if (Array.isArray(v)) return v.forEach(walk);
    count++;
    if (typeof v === 'number' && (!Number.isFinite(v) || Math.abs(v) > 1e9)) wrong = 'Use numbers up to 1 000 000 000.';
    if (typeof v === 'string' && v.length > MAX_TEXT) wrong = `At most ${MAX_TEXT} letters in one text.`;
  };
  walk(value);
  return wrong ? { error: wrong } : count > MAX_VALUES ? { error: `At most ${MAX_VALUES} values, or there is nothing left to see.` } : { value };
}
