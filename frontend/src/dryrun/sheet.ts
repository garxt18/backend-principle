import { useSyncExternalStore } from 'react';
import data from './sheet.json';

/** One question of the list. Made from Striver's A2Z sheet, in the same order; the last section holds a few extra ones. */
export interface Question {
  slug: string; title: string; section: string; sub: string; level: 'Basic' | 'Core' | 'Pro'; file: string;
  /** Name of the recording when it differs from the slug. */
  run?: string;
  lc?: string; number?: number; lcTitle?: string;
  /** LeetCode only has a similar question, not exactly this one. */
  similar?: boolean;
  tags?: string;
}
export const EXTRA = 'Beyond the sheet';
export const QUESTIONS = data.questions as Question[];
export const inSheet = QUESTIONS.filter((q) => q.section !== EXTRA).length;
export const sections = [...new Set(QUESTIONS.map((q) => q.section))].map((name) => ({ name, questions: QUESTIONS.filter((q) => q.section === name) }));

const SHORT: Record<string, string> = {
  dp: 'dynamic programming', ll: 'linked list', bst: 'binary search tree', bt: 'binary tree', dsu: 'union find', dll: 'doubly linked list', lis: 'longest increasing', lcs: 'longest common subsequence',
  lca: 'lowest common ancestor', mst: 'spanning', hashmap: 'hash map', hashing: 'hash', pq: 'heap', graphs: 'graph', trees: 'tree', arrays: 'array', strings: 'string', stacks: 'stack', queues: 'queue', tries: 'trie', heaps: 'heap', sorts: 'sort', matrix: 'matrix', kmp: 'kmp', pointer: 'pointers',
};
const plain = (s: string) => s.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const index = QUESTIONS.map((q) => ({ q, title: plain(`${q.title} ${q.lcTitle ?? ''}`), rest: plain(`${q.section} ${q.sub} ${q.tags ?? ''} ${q.slug}`) }));

/** Finds questions by LeetCode number, by title or by concept. The best matches come first. */
export function search(text: string): Question[] {
  const words = plain(text).split(' ').flatMap((w) => (SHORT[w] ?? w).split(' ')).filter((w) => w && !['leetcode', 'lc', 'the', 'a', 'of', 'in'].includes(w));
  if (!words.length) return [];
  if (words.length === 1 && /^\d+$/.test(words[0])) {
    const n = Number(words[0]);
    const byNumber = QUESTIONS.filter((q) => q.number === n);
    if (byNumber.length) return byNumber.sort((a, b) => Number(!!a.similar) - Number(!!b.similar));
  }
  const phrase = words.join(' ');
  return index
    .map((e) => {
      let score = 0;
      for (const w of words) {
        const inTitle = ` ${e.title}`.includes(` ${w}`);
        if (!inTitle && !` ${e.rest}`.includes(` ${w}`)) return { q: e.q, score: 0 };
        score += inTitle ? 3 : 1;
      }
      if (e.title.startsWith(phrase)) score += 6; else if (e.title.includes(phrase)) score += 3;
      return { q: e.q, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.q);
}

// Watched to the end: remembered in this browser only.
const KEY = 'bp.dryrun.seen';
const listeners = new Set<() => void>();
let cache: { raw: string | null; seen: Set<string> } = { raw: '', seen: new Set() };
function read(): Set<string> {
  let raw: string | null = null;
  try { raw = localStorage.getItem(KEY); } catch { /* storage can be switched off */ }
  if (raw !== cache.raw) {
    let list: unknown = [];
    try { list = JSON.parse(raw ?? '[]'); } catch { /* start again */ }
    cache = { raw, seen: new Set(Array.isArray(list) ? list.filter((x) => typeof x === 'string') : []) };
  }
  return cache.seen;
}
export function markSeen(slug: string) {
  const seen = read();
  if (seen.has(slug)) return;
  try { localStorage.setItem(KEY, JSON.stringify([...seen, slug])); } catch { return; }
  listeners.forEach((l) => l());
}
export const useSeen = () => useSyncExternalStore((l) => { listeners.add(l); window.addEventListener('storage', l); return () => { listeners.delete(l); window.removeEventListener('storage', l); }; }, read);
