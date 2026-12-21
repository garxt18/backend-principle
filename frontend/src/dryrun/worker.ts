/// <reference lib="webworker" />
import { record, type Frame, type Json, type Runs } from './engine';

/** The questions run in here and not in the page: whatever somebody types as an example, the page can never freeze. */
export interface Ask { file: string; run: string; input: Record<string, Json> | null }
export type Reply =
  | { kind: 'ready' }
  | { kind: 'done'; idea: string; time: string; space: string; example: Record<string, Json>; input: Record<string, Json>; frames: Frame[]; answer: Json }
  | { kind: 'failed'; message: string };

const files = import.meta.glob<{ default: Runs }>('./runs/*.ts');
const reply = (r: Reply) => postMessage(r);

onmessage = async (e: MessageEvent<Ask>) => {
  const { file, run, input } = e.data;
  const q = (await files[`./runs/${file}.ts`]?.())?.default[run];
  if (!q) return reply({ kind: 'failed', message: 'This question could not be loaded. Reload the page.' });
  reply({ kind: 'ready' });
  try {
    const { frames, answer } = record(q, input ?? q.input);
    if (!frames.length) throw new Error();
    reply({ kind: 'done', idea: q.idea, time: q.time, space: q.space, example: q.input, input: input ?? q.input, frames, answer });
  } catch (err) {
    const long = err instanceof Error && err.message.startsWith('This input needs');
    reply({ kind: 'failed', message: long ? (err as Error).message : 'The algorithm cannot work with this input. Keep the rules of the question, for example a sorted list, or node numbers that exist.' });
  }
};
