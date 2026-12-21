/*
 * The recorder behind "Dry Run". A question is solved by ordinary code that also drives a few "views" (an array, a
 * tree, a stack…). Every say() takes a photo of all views together with one sentence, and the player shows the photos
 * one after the other. Marks made with hot/ok/no last for one photo, marks made with keep last until changed.
 */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
export type Tone = 'hot' | 'ok' | 'no' | 'dim' | 'win' | 'gold';
export type Cell = string | number;

export interface ArrFrame { kind: 'arr'; name: string; bars: boolean; cells: Cell[]; ptr: Record<string, number>; tone: Record<number, Tone>; index: Cell[] | null }
export interface GridFrame { kind: 'grid'; name: string; rows: Cell[][]; tone: Record<string, Tone>; at: Record<string, string>; rowHead: Cell[] | null; colHead: Cell[] | null; plain: boolean }
export interface SeqFrame { kind: 'seq'; name: string; style: 'stack' | 'queue' | 'map' | 'vars' | 'text'; items: { key: string; value?: string; tone?: Tone }[] }
export interface TreeNodeFrame { id: number; label: string; parent: number; slot: number; tone?: Tone; tag?: string; ptr?: string; edge?: string }
export interface TreeFrame { kind: 'tree'; name: string; binary: boolean; nodes: TreeNodeFrame[] }
export interface GraphFrame { kind: 'graph'; name: string; directed: boolean; nodes: { id: string; tone?: Tone; tag?: string }[]; edges: { from: string; to: string; label?: string; tone?: Tone }[] }
export interface ListNodeFrame { id: number; label: string; row: number; col: number; next: number; prev: number; extra: number; tone?: Tone; ptr?: string }
export interface ListFrame { kind: 'list'; name: string; double: boolean; nodes: ListNodeFrame[]; extraName: string }
export interface SpanFrame { kind: 'spans'; name: string; items: { from: number; to: number; label: string; tone?: Tone; row: number }[]; line: number | null }
export type ViewFrame = ArrFrame | GridFrame | SeqFrame | TreeFrame | GraphFrame | ListFrame | SpanFrame;
export interface Frame { note: string; views: ViewFrame[] }

interface View { photo(): ViewFrame | null; clear(): void }
export class TooLong extends Error {}
export const MAX_FRAMES = 400;
const txt = (v: unknown): string => (typeof v === 'string' ? v : v === Infinity ? '∞' : v === -Infinity ? '-∞' : typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v));
const cell = (v: Cell): Cell => (typeof v === 'number' && !Number.isFinite(v) ? txt(v) : v);

export class Arr<T extends Cell = Cell> implements View {
  private ptr: Record<string, number> = {};
  private flash: Record<number, Tone> = {};
  private kept: Record<number, Tone> = {};
  constructor(private name: string, public v: T[], private bars: boolean, private index: Cell[] | null) {}
  at(p: Record<string, number>) { Object.assign(this.ptr, p); return this; }
  off(...names: string[]) { if (!names.length) this.ptr = {}; for (const n of names) delete this.ptr[n]; return this; }
  private paint(tone: Tone, idx: number[]) { for (const i of idx) this.flash[i] = tone; return this; }
  hot(...i: number[]) { return this.paint('hot', i); }
  ok(...i: number[]) { return this.paint('ok', i); }
  no(...i: number[]) { return this.paint('no', i); }
  keep(tone: Tone | null, ...idx: number[]) { for (const i of idx) { if (tone) this.kept[i] = tone; else delete this.kept[i]; } return this; }
  /** The cells l..r get the window colour, all others lose it. */
  win(l: number, r: number, tone: Tone = 'win') { this.kept = {}; for (let i = l; i <= r; i++) this.kept[i] = tone; return this; }
  set(i: number, value: T) { this.v[i] = value; return this.hot(i); }
  swap(i: number, j: number) { [this.v[i], this.v[j]] = [this.v[j], this.v[i]]; return this.hot(i, j); }
  push(value: T) { this.v.push(value); return this.hot(this.v.length - 1); }
  photo(): ViewFrame { return { kind: 'arr', name: this.name, bars: this.bars, cells: this.v.map(cell), ptr: { ...this.ptr }, tone: { ...this.kept, ...this.flash }, index: this.index }; }
  clear() { this.flash = {}; }
}

export class Grid<T extends Cell = Cell> implements View {
  private flash: Record<string, Tone> = {};
  private kept: Record<string, Tone> = {};
  private where: Record<string, string> = {};
  constructor(private name: string, public v: T[][], private rowHead: Cell[] | null, private colHead: Cell[] | null, private plain: boolean) {}
  at(p: Record<string, [number, number]>) { for (const k in p) this.where[k] = p[k].join(); return this; }
  private paint(tone: Tone, cells: number[][]) { for (const c of cells) this.flash[c.join()] = tone; return this; }
  hot(...c: number[][]) { return this.paint('hot', c); }
  ok(...c: number[][]) { return this.paint('ok', c); }
  no(...c: number[][]) { return this.paint('no', c); }
  keep(tone: Tone | null, ...cells: number[][]) { for (const c of cells) { if (tone) this.kept[c.join()] = tone; else delete this.kept[c.join()]; } return this; }
  wipe() { this.kept = {}; return this; }
  set(r: number, c: number, value: T) { this.v[r][c] = value; return this.hot([r, c]); }
  photo(): ViewFrame { return { kind: 'grid', name: this.name, rows: this.v.map((r) => r.map(cell)), tone: { ...this.kept, ...this.flash }, at: { ...this.where }, rowHead: this.rowHead, colHead: this.colHead, plain: this.plain }; }
  clear() { this.flash = {}; }
}

/** A stack or a queue. The algorithm uses the plain array methods it knows. */
export class Seq<T> implements View {
  v: T[] = [];
  private flash = new Set<number>();
  constructor(private name: string, private style: 'stack' | 'queue' | 'text', private show: (x: T) => string) {}
  push(...x: T[]) { for (const i of x) { this.v.push(i); this.flash.add(this.v.length - 1); } return this; }
  pop() { return this.v.pop()!; }
  shift() { return this.v.shift()!; }
  get top() { return this.v[this.v.length - 1]; }
  get size() { return this.v.length; }
  photo(): ViewFrame { return { kind: 'seq', name: this.name, style: this.style, items: this.v.map((x, i) => ({ key: this.show(x), tone: this.flash.has(i) ? 'hot' : undefined })) }; }
  clear() { this.flash.clear(); }
}

export class Dict<K, V = true> implements View {
  v = new Map<K, V>();
  private flash = new Map<K, Tone>();
  constructor(private name: string, private show: (v: V) => string) {}
  set(k: K, value: V) { this.v.set(k, value); this.flash.set(k, 'hot'); return this; }
  add(k: K) { return this.set(k, true as V); }
  get(k: K) { return this.v.get(k); }
  has(k: K) { return this.v.has(k); }
  delete(k: K) { return this.v.delete(k); }
  get size() { return this.v.size; }
  hot(k: K) { if (this.v.has(k)) this.flash.set(k, 'hot'); return this; }
  ok(k: K) { if (this.v.has(k)) this.flash.set(k, 'ok'); return this; }
  photo(): ViewFrame { return { kind: 'seq', name: this.name, style: 'map', items: [...this.v].map(([k, x]) => ({ key: txt(k), value: x === true ? undefined : this.show(x), tone: this.flash.get(k) })) }; }
  clear() { this.flash.clear(); }
}

export interface TNode { id: number; val: Cell; left: TNode | null; right: TNode | null; kids: (TNode | null)[] | null; edge?: string }

/** A binary tree (left/right) or a tree with any number of children (kids), used for tries and for recursion. */
export class Tree implements View {
  root: TNode | null = null;
  private last = 0;
  private flash = new Map<number, Tone>();
  private kept = new Map<number, Tone>();
  private tags = new Map<number, string>();
  private ptr: Record<string, number> = {};
  constructor(private name: string, private binary: boolean) {}
  node(val: Cell, edge?: string): TNode { return { id: ++this.last, val, left: null, right: null, kids: this.binary ? null : [], edge }; }
  grow(parent: TNode, val: Cell, edge?: string) { const n = this.node(val, edge); parent.kids!.push(n); return n; }
  hot(...n: (TNode | null)[]) { for (const x of n) if (x) this.flash.set(x.id, 'hot'); return this; }
  ok(...n: (TNode | null)[]) { for (const x of n) if (x) this.flash.set(x.id, 'ok'); return this; }
  no(...n: (TNode | null)[]) { for (const x of n) if (x) this.flash.set(x.id, 'no'); return this; }
  keep(tone: Tone | null, ...n: (TNode | null)[]) { for (const x of n) if (x) { if (tone) this.kept.set(x.id, tone); else this.kept.delete(x.id); } return this; }
  tag(n: TNode | null, text: Cell) { if (n) this.tags.set(n.id, txt(text)); return this; }
  at(p: Record<string, TNode | null>) { for (const k in p) this.ptr[k] = p[k]?.id ?? 0; return this; }
  photo(): ViewFrame | null {
    const nodes: TreeNodeFrame[] = [];
    const seen = new Set<number>();
    const walk = (n: TNode, parent: number, slot: number) => {
      if (seen.has(n.id)) return;
      seen.add(n.id);
      const names = Object.keys(this.ptr).filter((k) => this.ptr[k] === n.id);
      nodes.push({ id: n.id, label: txt(n.val), parent, slot, tone: this.flash.get(n.id) ?? this.kept.get(n.id), tag: this.tags.get(n.id), ptr: names.length ? names.join(', ') : undefined, edge: n.edge });
      if (n.left) walk(n.left, n.id, 0);
      if (n.right) walk(n.right, n.id, 1);
      n.kids?.forEach((k, i) => k && walk(k, n.id, i));
    };
    if (this.root) walk(this.root, 0, 0);
    return { kind: 'tree', name: this.name, binary: this.binary, nodes };
  }
  clear() { this.flash.clear(); }
}

export class Graph implements View {
  private flash = new Map<string, Tone>();
  private kept = new Map<string, Tone>();
  private tags = new Map<string, string>();
  constructor(private name: string, private nodes: string[], private edges: [string, string, string?][], private directed: boolean) {}
  private paint(tone: Tone, n: Cell[]) { for (const x of n) this.flash.set(String(x), tone); return this; }
  hot(...n: Cell[]) { return this.paint('hot', n); }
  ok(...n: Cell[]) { return this.paint('ok', n); }
  no(...n: Cell[]) { return this.paint('no', n); }
  keep(tone: Tone | null, ...n: Cell[]) { for (const x of n) { if (tone) this.kept.set(String(x), tone); else this.kept.delete(String(x)); } return this; }
  tag(n: Cell, text: Cell) { this.tags.set(String(n), txt(text)); return this; }
  private name2(u: Cell, v: Cell) { return this.directed || String(u) < String(v) ? `${u}>${v}` : `${v}>${u}`; }
  /** Colours an edge for one photo, or for good with keepEdge. */
  edge(tone: Tone, u: Cell, v: Cell) { this.flash.set(this.name2(u, v), tone); return this; }
  keepEdge(tone: Tone, u: Cell, v: Cell) { this.kept.set(this.name2(u, v), tone); return this; }
  link(u: Cell, v: Cell, label?: Cell) { this.edges.push([String(u), String(v), label === undefined ? undefined : txt(label)]); return this; }
  add(n: Cell) { if (!this.nodes.includes(String(n))) this.nodes.push(String(n)); return this; }
  photo(): ViewFrame {
    const tone = (k: string) => this.flash.get(k) ?? this.kept.get(k);
    return { kind: 'graph', name: this.name, directed: this.directed, nodes: this.nodes.map((id) => ({ id, tone: tone(id), tag: this.tags.get(id) })), edges: this.edges.map(([from, to, label]) => ({ from, to, label, tone: tone(this.name2(from, to)) })) };
  }
  clear() { this.flash.clear(); }
}

export interface LNode { id: number; val: Cell; next: LNode | null; prev: LNode | null; extra: LNode | null; row: number; col: number; gone?: boolean }

/** Linked lists. The algorithm changes next/prev itself; nodes keep their place, so turned arrows are visible. */
export class List implements View {
  nodes: LNode[] = [];
  private flash = new Map<number, Tone>();
  private kept = new Map<number, Tone>();
  private ptr: Record<string, number> = {};
  constructor(private name: string, private double: boolean, private extraName: string) {}
  add(val: Cell, row = 0, col?: number): LNode {
    const n: LNode = { id: this.nodes.length + 1, val, next: null, prev: null, extra: null, row, col: col ?? this.nodes.filter((x) => x.row === row).length };
    this.nodes.push(n);
    return n;
  }
  from(values: Cell[], row = 0): LNode | null {
    const made = values.map((v) => this.add(v, row));
    made.forEach((n, i) => { n.next = made[i + 1] ?? null; if (this.double) n.prev = made[i - 1] ?? null; });
    return made[0] ?? null;
  }
  at(p: Record<string, LNode | null>) { for (const k in p) this.ptr[k] = p[k]?.id ?? 0; return this; }
  off(...names: string[]) { if (!names.length) this.ptr = {}; for (const n of names) delete this.ptr[n]; return this; }
  hot(...n: (LNode | null)[]) { for (const x of n) if (x) this.flash.set(x.id, 'hot'); return this; }
  ok(...n: (LNode | null)[]) { for (const x of n) if (x) this.flash.set(x.id, 'ok'); return this; }
  no(...n: (LNode | null)[]) { for (const x of n) if (x) this.flash.set(x.id, 'no'); return this; }
  keep(tone: Tone | null, ...n: (LNode | null)[]) { for (const x of n) if (x) { if (tone) this.kept.set(x.id, tone); else this.kept.delete(x.id); } return this; }
  /** Puts the nodes of the finished list in reading order; everything that is not part of it disappears. */
  tidy(head: LNode | null, row = 0) {
    const order = List.walk(head);
    for (const n of this.nodes) n.gone = !order.includes(n);
    order.forEach((n, i) => { n.row = row; n.col = i; });
    return this;
  }
  static walk(head: LNode | null): LNode[] { const out: LNode[] = []; for (let n = head; n && !out.includes(n); n = n.next) out.push(n); return out; }
  static values(head: LNode | null): Cell[] { return List.walk(head).map((n) => n.val); }
  photo(): ViewFrame {
    return {
      kind: 'list', name: this.name, double: this.double, extraName: this.extraName,
      nodes: this.nodes.filter((n) => !n.gone).map((n) => {
        const names = Object.keys(this.ptr).filter((k) => this.ptr[k] === n.id);
        return { id: n.id, label: txt(n.val), row: n.row, col: n.col, next: n.next?.id ?? 0, prev: n.prev?.id ?? 0, extra: n.extra?.id ?? 0, tone: this.flash.get(n.id) ?? this.kept.get(n.id), ptr: names.length ? names.join(', ') : undefined };
      }),
    };
  }
  clear() { this.flash.clear(); }
}

/** Intervals on a time line. */
export class Spans implements View {
  private flash = new Map<number, Tone>();
  private kept = new Map<number, Tone>();
  line: number | null = null;
  rows: number[];
  constructor(private name: string, public v: [number, number][], private labels: string[] | null) { this.rows = v.map((_, i) => i); }
  add(s: [number, number]) { this.v.push(s); this.rows.push(this.v.length - 1); return this; }
  hot(...i: number[]) { for (const x of i) this.flash.set(x, 'hot'); return this; }
  ok(...i: number[]) { for (const x of i) this.flash.set(x, 'ok'); return this; }
  no(...i: number[]) { for (const x of i) this.flash.set(x, 'no'); return this; }
  keep(tone: Tone, ...i: number[]) { for (const x of i) this.kept.set(x, tone); return this; }
  photo(): ViewFrame { return { kind: 'spans', name: this.name, line: this.line, items: this.v.map(([from, to], i) => ({ from, to, label: this.labels?.[i] ?? `${from}–${to}`, row: this.rows[i], tone: this.flash.get(i) ?? this.kept.get(i) })) }; }
  clear() { this.flash.clear(); }
}

class Vars implements View {
  v: Record<string, unknown> = {};
  private changed = new Set<string>();
  set(p: Record<string, unknown>) { for (const k in p) { if (txt(this.v[k]) !== txt(p[k])) this.changed.add(k); this.v[k] = p[k]; } }
  photo(): ViewFrame { return { kind: 'seq', name: '', style: 'vars', items: Object.entries(this.v).map(([key, x]) => ({ key, value: txt(x), tone: this.changed.has(key) ? 'hot' : undefined })) }; }
  clear() { this.changed.clear(); }
}

export class Trace {
  frames: Frame[] = [];
  private views: View[] = [];
  private vars: Vars | null = null;
  private put<V extends View>(v: V): V { this.views.push(v); return v; }
  arr<T extends Cell>(name: string, v: readonly T[], o: { bars?: boolean; index?: Cell[] } = {}) { return this.put(new Arr<T>(name, [...v], !!o.bars, o.index ?? null)); }
  bars(name: string, v: readonly number[]) { return this.arr<number>(name, v, { bars: true }); }
  chars(name: string, s: string) { return this.arr<string>(name, [...s]); }
  grid<T extends Cell>(name: string, v: readonly (readonly T[])[], o: { rows?: Cell[]; cols?: Cell[]; plain?: boolean } = {}) { return this.put(new Grid<T>(name, v.map((r) => [...r]), o.rows ?? null, o.cols ?? null, !!o.plain)); }
  /** An empty table with a value in every cell. */
  table<T extends Cell>(name: string, r: number, c: number, fill: T, o: { rows?: Cell[]; cols?: Cell[] } = {}) { return this.grid<T>(name, Array.from({ length: r }, () => Array<T>(c).fill(fill)), o); }
  stack<T>(name = 'stack', show: (x: T) => string = txt) { return this.put(new Seq<T>(name, 'stack', show)); }
  queue<T>(name = 'queue', show: (x: T) => string = txt) { return this.put(new Seq<T>(name, 'queue', show)); }
  text(name: string) { return this.put(new Seq<string>(name, 'text', txt)); }
  map<K extends Cell, V = number>(name: string, show: (v: V) => string = txt) { return this.put(new Dict<K, V>(name, show)); }
  bag<K extends Cell>(name: string) { return this.put(new Dict<K, true>(name, txt)); }
  graph(name: string, nodes: number | Cell[], edges: (Cell[])[], directed = false) {
    const names = typeof nodes === 'number' ? Array.from({ length: nodes }, (_, i) => String(i)) : nodes.map(String);
    return this.put(new Graph(name, names, edges.map(([a, b, w]) => [String(a), String(b), w === undefined ? undefined : String(w)]), directed));
  }
  list(name = 'list', o: { double?: boolean; extra?: string } = {}) { return this.put(new List(name, !!o.double, o.extra ?? '')); }
  spans(name: string, v: readonly (readonly number[])[], labels?: string[]) { return this.put(new Spans(name, v.map((s) => [s[0], s[1]]), labels ?? null)); }
  /** A tree given level by level, null for a missing child (the way LeetCode writes trees). */
  tree(values: readonly (Cell | null)[], name = 'tree') {
    const t = this.put(new Tree(name, true));
    if (!values.length || values[0] === null) return t;
    t.root = t.node(values[0]);
    const wait = [t.root];
    for (let i = 1; i < values.length;) {
      const p = wait.shift();
      if (!p) break;
      for (const side of ['left', 'right'] as const) {
        const v = values[i++];
        if (v !== null && v !== undefined) wait.push((p[side] = t.node(v)));
      }
    }
    return t;
  }
  /** A tree with any number of children: a trie, or the calls of a recursion. */
  kids(name: string, root: Cell) { const t = this.put(new Tree(name, false)); t.root = t.node(root); return t; }
  let(p: Record<string, unknown>) {
    if (!this.vars) this.vars = this.put(new Vars());
    this.vars.set(p);
    return this;
  }
  hide(v: View) { this.views = this.views.filter((x) => x !== v); return this; }
  say(note: string) {
    if (this.frames.length >= MAX_FRAMES) throw new TooLong('This input needs too many steps to watch. Try a smaller one.');
    this.frames.push({ note, views: this.views.map((v) => v.photo()).filter((v) => v !== null) });
    for (const v of this.views) v.clear();
  }
}

/** Level by level, with the missing children at the end left out. */
export function levels(root: TNode | null): (Cell | null)[] {
  const out: (Cell | null)[] = [];
  const wait: (TNode | null)[] = [root];
  while (wait.length) {
    const n = wait.shift()!;
    out.push(n ? n.val : null);
    if (n) wait.push(n.left, n.right);
  }
  while (out.length && out[out.length - 1] === null) out.pop();
  return out;
}

export interface Run {
  /** The thought that makes the question easy. */
  idea: string;
  time: string;
  space: string;
  input: Record<string, Json>;
  want: Json;
  more?: [Record<string, Json>, Json][];
  play: (t: Trace, input: never) => unknown;
}
export type Runs = Record<string, Run>;
type Wide<T> = T extends number ? number : T extends string ? string : T extends boolean ? boolean : T extends (infer U)[] ? Wide<U>[] : T;

/** One question: the idea, what it costs, an example with its right answer, and the code that is recorded. */
export function run<I extends Record<string, unknown>>(idea: string, cost: [string, string], input: I, want: Json, play: (t: Trace, input: { [K in keyof I]: Wide<I[K]> }) => unknown, more?: [Record<string, Json>, Json][]): Run {
  return { idea, time: cost[0], space: cost[1], input: input as Record<string, Json>, want, more, play: play as Run['play'] };
}

export function record(q: Run, input: Record<string, Json>): { frames: Frame[]; answer: Json } {
  const t = new Trace();
  const answer = q.play(t, structuredClone(input) as never);
  return { frames: t.frames, answer: (answer === undefined ? null : answer) as Json };
}
