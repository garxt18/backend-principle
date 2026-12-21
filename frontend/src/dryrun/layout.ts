import type { GraphFrame, TreeFrame } from './engine';

export interface Place { x: number; y: number; w: number }
export const nodeWidth = (label: string) => Math.max(36, label.length * 8 + 18);

/** Gives every node its own column range, so nothing can overlap: left part, node, right part (or the children side by side). */
export function treeLayout(f: TreeFrame): { at: Map<number, Place>; width: number; height: number } {
  const kids = new Map<number, TreeFrame['nodes']>();
  for (const n of f.nodes) if (n.parent) kids.set(n.parent, [...(kids.get(n.parent) ?? []), n]);
  const at = new Map<number, Place>(), GAP = 12, ROW = f.nodes.some((n) => n.edge) ? 84 : 74;
  let deepest = 0;
  /** Places everything below n, starting at x. Returns the width that was used. */
  const put = (n: TreeFrame['nodes'][number], x: number, depth: number): number => {
    const w = Math.max(nodeWidth(n.label), n.tag ? n.tag.length * 6.6 : 0, n.ptr ? n.ptr.length * 7 : 0) + GAP, list = [...(kids.get(n.id) ?? [])].sort((a, b) => a.slot - b.slot), y = 34 + depth * ROW;
    deepest = Math.max(deepest, y);
    if (f.binary) {
      const left = list.find((k) => k.slot === 0), right = list.find((k) => k.slot === 1);
      const a = left ? put(left, x, depth + 1) : 0, b = right ? put(right, x + a + w, depth + 1) : 0;
      at.set(n.id, { x: x + a + w / 2, y, w: nodeWidth(n.label) });
      return a + w + b;
    }
    let used = 0;
    for (const k of list) used += put(k, x + used, depth + 1);
    const total = Math.max(used, w);
    if (list.length && used < w) shift(n.id, (w - used) / 2);
    const first = list.length ? at.get(list[0].id)!.x : 0, last = list.length ? at.get(list[list.length - 1].id)!.x : 0;
    at.set(n.id, { x: list.length ? Math.min(Math.max((first + last) / 2, x + w / 2), x + total - w / 2) : x + w / 2, y, w: nodeWidth(n.label) });
    return total;
  };
  const shift = (id: number, by: number) => { for (const k of kids.get(id) ?? []) { at.get(k.id)!.x += by; shift(k.id, by); } };
  const root = f.nodes.find((n) => !n.parent);
  const width = root ? put(root, 6, 0) + 12 : 60;
  return { at, width, height: deepest + 44 };
}

/** Springs between connected nodes, a push between all others. No chance in it: the same graph always looks the same. */
export function graphLayout(frames: GraphFrame[]): { at: Map<string, Place>; width: number; height: number } {
  const ids = [...new Set(frames.flatMap((f) => f.nodes.map((n) => n.id)))], n = ids.length;
  const pairs = [...new Set(frames.flatMap((f) => f.edges.map((e) => `${ids.indexOf(e.from)},${ids.indexOf(e.to)}`)))].map((s) => s.split(',').map(Number)).filter(([a, b]) => a !== b && a >= 0 && b >= 0);
  const wide = Math.max(36, ...ids.map(nodeWidth)), L = 98 + (wide - 36) * 0.7;
  const p = ids.map((_, i) => ({ x: Math.cos((2 * Math.PI * i) / n - Math.PI / 2) * L * Math.max(1, n / 6), y: Math.sin((2 * Math.PI * i) / n - Math.PI / 2) * L * Math.max(1, n / 6) }));
  for (let round = 0, heat = L / 3; round < 320; round++, heat *= 0.985) {
    const m = p.map(() => ({ x: 0, y: 0 }));
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const dx = p[i].x - p[j].x + (i - j) * 0.01, dy = p[i].y - p[j].y + 0.01, d = Math.max(8, Math.hypot(dx, dy)), k = (L * L) / d / d;
      m[i].x += dx * k; m[i].y += dy * k; m[j].x -= dx * k; m[j].y -= dy * k;
    }
    for (const [a, b] of pairs) { const dx = p[a].x - p[b].x, dy = p[a].y - p[b].y, d = Math.hypot(dx, dy) || 1, k = d / L; m[a].x -= dx * k; m[a].y -= dy * k; m[b].x += dx * k; m[b].y += dy * k; }
    p.forEach((q, i) => { m[i].x -= q.x * 0.12; m[i].y -= q.y * 0.2; const d = Math.hypot(m[i].x, m[i].y) || 1, s = Math.min(d, heat) / d; q.x += m[i].x * s; q.y += m[i].y * s; });
  }
  const left = Math.min(0, ...p.map((q) => q.x)) - wide / 2 - 14, up = Math.min(0, ...p.map((q) => q.y)) - 34;
  return {
    at: new Map(ids.map((id, i) => [id, { x: p[i].x - left, y: p[i].y - up, w: nodeWidth(id) }])),
    width: Math.max(...p.map((q) => q.x), 0) - left + wide / 2 + 40, height: Math.max(...p.map((q) => q.y), 0) - up + 46,
  };
}
