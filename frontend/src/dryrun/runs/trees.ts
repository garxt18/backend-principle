import { levels, run, type Cell, type Runs, type TNode, type Trace, type Tree } from '../engine';

type Lv = (number | null)[];
const T1: Lv = [1, 2, 3, 4, 5, null, 6];
const find = (n: TNode | null, v: Cell): TNode | null => (!n || n.val === v ? n : find(n.left, v) ?? find(n.right, v));
const num = (n: TNode) => Number(n.val);
const kids = (n: TNode) => [n.left, n.right].filter((x) => x !== null);

/* ---- walking through a tree ---- */
const walk = (t: Trace, tree: Lv, when: 'pre' | 'in' | 'post') => {
  const T = t.tree(tree), calls = t.stack('open calls'), out = t.arr<Cell>('answer', []);
  t.say('Every node is reached the same way. Only the moment of writing it down is different.');
  const go = (n: TNode | null) => {
    if (!n) return;
    calls.push(String(n.val));
    const write = (note: string) => { out.push(n.val); T.ok(n).keep('ok', n); t.say(note); };
    if (when === 'pre') write(`Arrive at ${n.val}: write it at once, before the children.`); else { T.hot(n); t.say(`Arrive at ${n.val}. First its left side.`); }
    go(n.left);
    if (when === 'in') write(`The left side of ${n.val} is finished: write ${n.val}, then go right.`);
    go(n.right);
    if (when === 'post') write(`Both sides of ${n.val} are finished: write it.`);
    calls.pop();
  };
  go(T.root);
  return out.v;
};
/** Visits level by level; each() gets one complete level. */
const byLevel = (t: Trace, T: Tree, each: (level: TNode[], depth: number) => string) => {
  const q = t.queue<TNode>('queue', (n) => String(n.val));
  if (T.root) q.push(T.root);
  t.say('A queue: whoever comes first is served first. So one level is finished before the next begins.');
  for (let d = 0; q.size; d++) {
    const level = q.v.splice(0);
    q.push(...level.flatMap(kids));
    T.hot(...level).keep('ok', ...level); t.say(each(level, d));
  }
};
const morris = (t: Trace, tree: Lv, pre: boolean) => {
  const T = t.tree(tree), out = t.arr<Cell>('answer', []);
  let cur = T.root, guard = 0;
  T.at({ cur }); t.say('No stack and no calls: before going left, leave a thread to find the way back.');
  while (cur && guard++ < 200) {
    if (!cur.left) { out.push(cur.val); T.ok(cur).keep('ok', cur); t.say(`${cur.val} has no left side: write it, go right (or along a thread).`); cur = cur.right; T.at({ cur }); continue; }
    let p = cur.left;
    while (p.right && p.right !== cur) p = p.right;
    if (!p.right) {
      p.right = cur; if (pre) { out.push(cur.val); T.ok(cur).keep('ok', cur); }
      T.hot(p).tag(p, `→ ${cur.val}`); t.say(`${p.val} is the last one on the left of ${cur.val}. Tie a thread from ${p.val} back to ${cur.val}${pre ? `, write ${cur.val}` : ''}, go left.`);
      cur = cur.left;
    } else {
      p.right = null; T.tag(p, ''); if (!pre) { out.push(cur.val); T.ok(cur).keep('ok', cur); }
      t.say(`The thread of ${p.val} brought us back to ${cur.val}: the left side is finished. Cut the thread${pre ? '' : `, write ${cur.val}`}, go right.`);
      cur = cur.right;
    }
    T.at({ cur });
  }
  return out.v;
};
const traversals: Runs = {
  'inorder-traversal': run('Left side, node, right side. In a search tree this gives sorted order.', ['O(n)', 'O(height)'], { tree: T1 }, [4, 2, 5, 1, 3, 6], (t, { tree }) => walk(t, tree, 'in'), [[{ tree: [1, null, 2, 3] }, [1, 3, 2]], [{ tree: [] }, []]]),
  'preorder-traversal': run('Node, left side, right side. The root always comes first, which is good for copying a tree.', ['O(n)', 'O(height)'], { tree: T1 }, [1, 2, 4, 5, 3, 6], (t, { tree }) => walk(t, tree, 'pre')),
  'postorder-traversal': run('Left side, right side, node. A node comes after everything below it, which is good for deleting or for sums from the bottom.', ['O(n)', 'O(height)'], { tree: T1 }, [4, 5, 2, 6, 3, 1], (t, { tree }) => walk(t, tree, 'post')),
  'level-order-traversal': run('Put the root into a queue. Take a whole level out, put all its children in.', ['O(n)', 'O(width)'], { tree: T1 }, [[1], [2, 3], [4, 5, 6]], (t, { tree }) => {
    const T = t.tree(tree), out: Cell[][] = [], text = t.text('levels');
    byLevel(t, T, (l) => { out.push(l.map((n) => n.val)); text.push(l.map((n) => n.val).join(' ')); return `Level ${out.length}: ${l.map((n) => n.val).join(', ')}. Their children wait in the queue.`; });
    return out;
  }, [[{ tree: [] }, []]]),
  'pre-post-inorder-in-one-traversal': run('Each node is visited three times: coming from above, from the left, and from the right. Give it a counter; the first visit is preorder, the second inorder, the third postorder.', ['O(n)', 'O(n)'], { tree: [1, 2, 3, 4, 5] }, [[1, 2, 4, 5, 3], [4, 2, 5, 1, 3], [4, 5, 2, 3, 1]], (t, { tree }) => {
    const T = t.tree(tree), st = t.stack<[TNode, number]>('node, visit', ([n, c]) => `${n.val}, ${c}`), a = t.arr<Cell>('preorder', []), b = t.arr<Cell>('inorder', []), c = t.arr<Cell>('postorder', []);
    if (T.root) st.push([T.root, 1]);
    t.say('The stack remembers how often each node was visited.');
    while (st.size) {
      const [n, k] = st.pop(), to = [a, b, c][k - 1], next = k === 1 ? n.left : k === 2 ? n.right : null;
      to.push(n.val); if (k < 3) st.push([n, k + 1]); if (next) st.push([next, 1]);
      T.hot(n); if (k === 3) T.keep('ok', n);
      t.say(`Visit ${k} of ${n.val}: ${['preorder. Then its left side.', 'inorder. Then its right side.', 'postorder. Finished with it.'][k - 1]}`);
    }
    return [a.v, b.v, c.v];
  }),
  'morris-inorder-traversal': run('The last node of the left side has a free right arrow. Use it as a thread back to the current node; when you come back along it, cut it.', ['O(n)', 'O(1)'], { tree: T1 }, [4, 2, 5, 1, 3, 6], (t, { tree }) => morris(t, tree, false)),
  'morris-preorder-traversal': run('The same threads as for inorder, but the node is written when the thread is tied, not when it is cut.', ['O(n)', 'O(1)'], { tree: T1 }, [1, 2, 4, 5, 3, 6], (t, { tree }) => morris(t, tree, true)),
};

/* ---- one answer from the bottom up ---- */
const up = 'Ask both children first. They answer for their part, and the node combines the two answers. That is one walk from the bottom to the top.';
const heights = (t: Trace, tree: Lv, at: (n: TNode, l: number, r: number, T: Tree) => { value: number; note: string }) => {
  const T = t.tree(tree);
  t.say('The answers come from the bottom. A missing child counts as 0.');
  const go = (n: TNode | null): number => {
    if (!n) return 0;
    const l = go(n.left), r = go(n.right), { value, note } = at(n, l, r, T);
    T.hot(n).tag(n, value).keep('ok', n); t.say(note);
    return value;
  };
  return go(T.root);
};
const twins = (t: Trace, pairs: [TNode | null, TNode | null][], A: Tree, B: Tree, mirror: boolean) => {
  while (pairs.length) {
    const [x, y] = pairs.shift()!;
    if (!x && !y) continue;
    if (!x || !y || x.val !== y.val) { A.no(x); B.no(y); t.say(!x || !y ? `${(x ?? y)!.val} has no partner on the other side: no.` : `${x.val} is not ${y.val}: no.`); return false; }
    A.ok(x).keep('ok', x); B.ok(y).keep('ok', y); t.say(`${x.val} = ${y.val}. Now compare their children${mirror ? ', the outer pair and the inner pair' : ''}.`);
    pairs.push(...(mirror ? [[x.left, y.right], [x.right, y.left]] : [[x.left, y.left], [x.right, y.right]]) as [TNode | null, TNode | null][]);
  }
  t.say('No difference anywhere: yes.');
  return true;
};
const medium: Runs = {
  'maximum-depth-in-bt': run(`${up} Here: the larger depth of the two children, plus 1.`, ['O(n)', 'O(height)'], { tree: [3, 9, 20, null, null, 15, 7] }, 3, (t, { tree }) => heights(t, tree, (n, l, r) => ({ value: Math.max(l, r) + 1, note: `${n.val}: max(${l}, ${r}) + 1 = ${Math.max(l, r) + 1}` })), [[{ tree: [] }, 0]]),
  'check-if-two-trees-are-identical-or-not': run('Walk through both trees at the same time. At every step both must have a node, and with the same value.', ['O(n)', 'O(width)'], { p: [1, 2, 3], q: [1, 2, 3] }, true, (t, { p, q }) => { const A = t.tree(p, 'p'), B = t.tree(q, 'q'); t.say('Compare node by node.'); return twins(t, [[A.root, B.root]], A, B, false); }, [[{ p: [1, 2], q: [1, null, 2] }, false]]),
  'check-for-balanced-binary-tree': run(`${up} Here: the height. If the two heights differ by more than 1, the tree is not balanced.`, ['O(n)', 'O(height)'], { tree: [3, 9, 20, null, null, 15, 7] }, true, (t, { tree }) => {
    let ok = true;
    heights(t, tree, (n, l, r, T) => { const bad = Math.abs(l - r) > 1; if (bad) { ok = false; T.no(n); } return { value: Math.max(l, r) + 1, note: `${n.val}: heights ${l} and ${r}. ${bad ? 'More than 1 apart: not balanced!' : 'Fine.'}` }; });
    t.say(ok ? 'Every node is balanced.' : 'At least one node is not balanced.');
    return ok;
  }, [[{ tree: [1, 2, 2, 3, 3, null, null, 4, 4] }, false]]),
  'diameter-of-binary-tree': run(`${up} The longest way through a node is left height + right height. Report the height upwards and remember the best way.`, ['O(n)', 'O(height)'], { tree: [1, 2, 3, 4, 5] }, 3, (t, { tree }) => {
    let best = 0;
    t.let({ best });
    heights(t, tree, (n, l, r) => { best = Math.max(best, l + r); t.let({ best }); return { value: Math.max(l, r) + 1, note: `Through ${n.val}: ${l} + ${r} = ${l + r} edges. Upwards it reports its height ${Math.max(l, r) + 1}.` }; });
    return best;
  }, [[{ tree: [1, 2] }, 1]]),
  'maximum-path-sum': run(`${up} A path can bend at one node only. So compare "left + node + right" with the best, but report only the better single side upwards. Negative sides are left out.`, ['O(n)', 'O(height)'], { tree: [-10, 9, 20, null, null, 15, 7] }, 42, (t, { tree }) => {
    let best = -Infinity;
    t.let({ best });
    heights(t, tree, (n, l, r) => { const L = Math.max(l, 0), R = Math.max(r, 0), v = num(n); best = Math.max(best, L + R + v); t.let({ best }); return { value: v + Math.max(L, R), note: `Bend at ${v}: ${L} + ${v} + ${R} = ${L + R + v}. Upwards: ${v + Math.max(L, R)}.` }; });
    return best;
  }, [[{ tree: [-3] }, -3]]),
  'check-for-symmetrical-bts': run('Two halves are mirrors when left of the one equals right of the other, and the other way round.', ['O(n)', 'O(width)'], { tree: [1, 2, 2, 3, 4, 4, 3] }, true, (t, { tree }) => { const T = t.tree(tree); T.hot(T.root); t.say('Fold the tree at the root.'); return T.root ? twins(t, [[T.root.left, T.root.right]], T, T, true) : true; }, [[{ tree: [1, 2, 2, null, 3, null, 3] }, false]]),
  'children-sum-property-in-binary-tree': run('Every node with children must be exactly the sum of its children. A missing child counts as 0. Check each node by itself.', ['O(n)', 'O(width)'], { tree: [35, 20, 15, 15, 5, 10, 5] }, true, (t, { tree }) => {
    const T = t.tree(tree), q = T.root ? [T.root] : [];
    t.say('Leaves are always fine.');
    while (q.length) {
      const n = q.shift()!, k = kids(n);
      if (!k.length) { T.keep('ok', n); continue; }
      const s = k.reduce((x, y) => x + num(y), 0);
      T.hot(...k);
      if (s !== num(n)) { T.no(n); t.say(`${k.map((x) => x.val).join(' + ')} = ${s}, but the node is ${n.val}: no.`); return false; }
      T.ok(n).keep('ok', n); t.say(`${k.map((x) => x.val).join(' + ')} = ${n.val}: fine.`);
      q.push(...k);
    }
    t.say('Every node is the sum of its children.');
    return true;
  }, [[{ tree: [1, 4, 3, 5] }, false]]),
  'invert-binary-tree': run('Swap the two children of every node. That is all: the whole tree is mirrored.', ['O(n)', 'O(height)'], { tree: [4, 2, 7, 1, 3, 6, 9] }, [4, 7, 2, 9, 6, 3, 1], (t, { tree }) => {
    const T = t.tree(tree);
    t.say('One small step per node.');
    const go = (n: TNode | null) => { if (!n) return; [n.left, n.right] = [n.right, n.left]; if (kids(n).length) { T.hot(n, n.left, n.right); t.say(`Swap the children of ${n.val}.`); } T.keep('ok', n); go(n.left); go(n.right); };
    go(T.root);
    return levels(T.root);
  }, [[{ tree: [] }, []]]),
};

/* ---- views ---- */
const columns = (t: Trace, tree: Lv, use: (cols: Map<number, [number, TNode][]>, T: Tree) => unknown) => {
  const T = t.tree(tree), m = t.map<number, [number, TNode][]>('column → nodes', (v) => v.map((x) => x[1].val).join(', ')), q: [TNode, number, number][] = T.root ? [[T.root, 0, 0]] : [];
  t.say('Give every node a column: the root is 0, left is one less, right is one more.');
  while (q.length) {
    const [n, c, r] = q.shift()!;
    m.set(c, [...(m.get(c) ?? []), [r, n]]); T.hot(n).tag(n, `col ${c}`); t.say(`${n.val} stands in column ${c}, row ${r}.`);
    if (n.left) q.push([n.left, c - 1, r + 1]);
    if (n.right) q.push([n.right, c + 1, r + 1]);
  }
  return use(new Map([...m.v].sort((x, y) => x[0] - y[0])), T);
};
const V: Lv = [3, 9, 20, null, null, 15, 7];
const views: Runs = {
  'zig-zag-or-spiral-traversal': run('Level order as usual, but write every second level backwards.', ['O(n)', 'O(width)'], { tree: V }, [[3], [20, 9], [15, 7]], (t, { tree }) => {
    const T = t.tree(tree), text = t.text('levels'), out: Cell[][] = [];
    byLevel(t, T, (l, d) => { const v = l.map((n) => n.val); if (d % 2) v.reverse(); out.push(v); text.push(v.join(' ')); return d % 2 ? `Level ${d + 1} from right to left.` : `Level ${d + 1} from left to right.`; });
    return out;
  }),
  'boundary-traversal': run('Three simple walks: down the left edge, all leaves from left to right, up the right edge. Leaves belong only to the second walk.', ['O(n)', 'O(height)'], { tree: [1, 2, 3, 4, 5, 6, 7, null, null, 8, 9] }, [1, 2, 4, 8, 9, 6, 7, 3], (t, { tree }) => {
    const T = t.tree(tree), out = t.arr<Cell>('answer', []), leaf = (n: TNode) => !n.left && !n.right;
    if (!T.root) { t.say('An empty tree.'); return []; }
    const take = (n: TNode, note: string) => { out.push(n.val); T.ok(n).keep('ok', n); t.say(note); };
    take(T.root, 'Start with the root.');
    if (leaf(T.root)) return out.v;
    for (let n = T.root.left; n && !leaf(n); n = n.left ?? n.right) take(n, `Left edge: ${n.val}.`);
    const go = (n: TNode | null) => { if (!n) return; if (leaf(n)) take(n, `A leaf: ${n.val}.`); go(n.left); go(n.right); };
    go(T.root);
    const right: TNode[] = [];
    for (let n = T.root.right; n && !leaf(n); n = n.right ?? n.left) right.push(n);
    for (const n of right.reverse()) take(n, `Right edge, from the bottom up: ${n.val}.`);
    return out.v;
  }),
  'vertical-order-traversal': run('Every node has a column and a row. Group by column; inside a column sort by row, then by value.', ['O(n log n)', 'O(n)'], { tree: V }, [[9], [3, 15], [20], [7]], (t, { tree }) => columns(t, tree, (m) => { const out = [...m.values()].map((l) => l.sort((x, y) => x[0] - y[0] || num(x[1]) - num(y[1])).map((x) => x[1].val)); t.say(`Read the columns from left to right: ${out.map((c) => c.join(' ')).join(' | ')}.`); return out; }), [[{ tree: [1, 2, 3, 4, 6, 5, 7] }, [[4], [2], [1, 5, 6], [3], [7]]]]),
  'top-view-of-bt': run('Look from above: in each column you only see the highest node. Walking level by level, that is the first one in its column.', ['O(n log n)', 'O(n)'], { tree: [1, 2, 3, 4, 5, 6, 7] }, [4, 2, 1, 3, 7], (t, { tree }) => columns(t, tree, (m, T) => { const v = [...m.values()].map((l) => l[0][1]); T.ok(...v); t.say(`The first node of each column: ${v.map((n) => n.val).join(', ')}.`); return v.map((n) => n.val); })),
  'bottom-view-of-bt': run('Look from below: in each column you see the lowest node. Walking level by level, that is the last one written into its column.', ['O(n log n)', 'O(n)'], { tree: [20, 8, 22, 5, 3, null, 25, null, null, 10, 14] }, [5, 10, 3, 14, 25], (t, { tree }) => columns(t, tree, (m, T) => { const v = [...m.values()].map((l) => l[l.length - 1][1]); T.ok(...v); t.say(`The last node of each column: ${v.map((n) => n.val).join(', ')}.`); return v.map((n) => n.val); })),
  'right-left-view-of-bt': run('From the right you see the last node of every level, from the left the first one.', ['O(n)', 'O(width)'], { tree: [1, 2, 3, null, 5, null, 4] }, [1, 3, 4], (t, { tree }) => {
    const T = t.tree(tree), R = t.arr<Cell>('right view', []), L = t.arr<Cell>('left view', []);
    byLevel(t, T, (l) => { R.push(l[l.length - 1].val); L.push(l[0].val); return `This level starts with ${l[0].val} and ends with ${l[l.length - 1].val}.`; });
    return R.v;
  }, [[{ tree: [] }, []]]),
  'print-root-to-leaf-path-in-bt': run('Carry the path along. At a leaf write it down; when going back up, remove the last node.', ['O(n × height)', 'O(height)'], { tree: [1, 2, 3, null, 5] }, [[1, 2, 5], [1, 3]], (t, { tree }) => {
    const T = t.tree(tree), p = t.stack<Cell>('path'), out: Cell[][] = [], text = t.text('paths');
    t.say('Go down on the left first.');
    const go = (n: TNode | null) => {
      if (!n) return;
      p.push(n.val); T.keep('win', n).hot(n);
      if (!n.left && !n.right) { out.push([...p.v]); text.push(p.v.join(' → ')); T.ok(n); t.say(`${n.val} is a leaf: write the path down.`); } else t.say(`Add ${n.val} to the path.`);
      go(n.left); go(n.right);
      p.pop(); T.keep(null, n);
    };
    go(T.root);
    t.say('All leaves were visited.');
    return out;
  }),
  'maximum-width-of-bt': run('Number the places of a level as if no node were missing: left child 2i, right child 2i + 1. The width is last - first + 1.', ['O(n)', 'O(width)'], { tree: [1, 3, 2, 5, 3, null, 9] }, 4, (t, { tree }) => {
    const T = t.tree(tree);
    let level: [TNode, number][] = T.root ? [[T.root, 0]] : [], best = 0;
    t.let({ best }).say('Gaps between two nodes count, so counting the nodes is not enough.');
    while (level.length) {
      const w = level[level.length - 1][1] - level[0][1] + 1, base = level[0][1];
      best = Math.max(best, w);
      level.forEach(([n, i]) => T.tag(n, `place ${i - base}`)); T.hot(...level.map((x) => x[0])); t.let({ width: w, best }).say(`From place 0 to place ${w - 1}: width ${w}. (Counting starts at 0 on every level, so the numbers stay small.)`);
      level = level.flatMap(([n, i]) => { const p = i - base; return [...(n.left ? [[n.left, 2 * p]] : []), ...(n.right ? [[n.right, 2 * p + 1]] : [])] as [TNode, number][]; });
    }
    return best;
  }, [[{ tree: [1, 3, null, 5, 3] }, 2]]),
};

/* ---- questions about the way between nodes ---- */
const spread = (t: Trace, T: Tree, start: TNode | null, stop: number, word: string) => {
  const up2 = new Map<number, TNode>();
  const link = (n: TNode) => kids(n).forEach((k) => { up2.set(k.id, n); link(k); });
  if (T.root) link(T.root);
  t.say('A node knows its children, not its parent. So first walk once and write down every parent.');
  let ring = start ? [start] : [], d = 0;
  const seen = new Set(ring.map((n) => n.id));
  T.hot(...ring).keep('gold', ...ring); t.let({ [word]: 0 }).say(`Start at ${start?.val}. Now all three directions are possible: left, right and up.`);
  while (d < stop) {
    const next = ring.flatMap((n) => [n.left, n.right, up2.get(n.id) ?? null]).filter((n): n is TNode => n !== null && !seen.has(n.id));
    const fresh = [...new Set(next)];
    if (!fresh.length) break;
    d++; fresh.forEach((n) => seen.add(n.id)); T.keep('dim', ...ring).hot(...fresh).keep('gold', ...fresh); ring = fresh; t.let({ [word]: d }).say(`One step further: ${fresh.map((n) => n.val).join(', ')}.`);
  }
  return { ring, d };
};
const build = (t: Trace, first: number[], inorder: number[], post: boolean) => {
  const a = t.arr(post ? 'postorder' : 'preorder', first), b = t.arr('inorder', inorder), T = t.tree([]);
  let k = post ? first.length - 1 : 0;
  t.say(`${post ? 'The last' : 'The first'} value is always the root. The inorder list tells what is left and what is right of it.`);
  const go = (l: number, r: number, hang: (n: TNode) => void) => {
    if (l > r) return;
    const v = first[post ? k-- : k++], i = inorder.indexOf(v), n = T.node(v);
    hang(n);
    a.at({ root: post ? k + 1 : k - 1 }).hot(post ? k + 1 : k - 1); b.win(l, r).hot(i); T.ok(n).keep('ok', n); t.say(`${v} is the root of the marked part: ${i - l} on its left, ${r - i} on its right.`);
    const left = () => go(l, i - 1, (x) => { n.left = x; }), right = () => go(i + 1, r, (x) => { n.right = x; });
    if (post) { right(); left(); } else { left(); right(); }
  };
  go(0, inorder.length - 1, (n) => { T.root = n; });
  a.off(); b.off().win(0, -1); t.say('Every value has its place.');
  return levels(T.root);
};
const more: Runs = {
  'lca-in-bt': run('Ask both sides: "is p or q below you?" If both sides say yes, they meet here. If only one says yes, pass its answer up.', ['O(n)', 'O(height)'], { tree: [3, 5, 1, 6, 2, 0, 8, null, null, 7, 4], p: 6, q: 4 }, 5, (t, { tree, p, q }) => {
    const T = t.tree(tree);
    T.keep('gold', find(T.root, p), find(T.root, q)); t.say(`Where do the ways up from ${p} and ${q} meet?`);
    const go = (n: TNode | null): TNode | null => {
      if (!n) return null;
      if (n.val === p || n.val === q) { T.ok(n).tag(n, `found ${n.val}`); t.say(`${n.val} is one of them: report it up.`); return n; }
      const l = go(n.left), r = go(n.right);
      if (l && r) { T.ok(n).keep('ok', n).tag(n, 'both!'); t.say(`${n.val} hears ${l.val} from the left and ${r.val} from the right: they meet here.`); return n; }
      T.hot(n).tag(n, l ?? r ? `hears ${(l ?? r)!.val}` : 'nothing'); t.say(l ?? r ? `${n.val} hears only ${(l ?? r)!.val}: pass it up.` : `Nothing below ${n.val}.`);
      return l ?? r;
    };
    return go(T.root)?.val ?? null;
  }, [[{ tree: [3, 5, 1, 6, 2, 0, 8, null, null, 7, 4], p: 5, q: 4 }, 5]]),
  'print-all-nodes-at-a-distance-of-k-in-bt': run('With parent arrows the tree becomes a graph. Spread out from the target like a wave; after k steps the wave is the answer.', ['O(n)', 'O(n)'], { tree: [3, 5, 1, 6, 2, 0, 8, null, null, 7, 4], target: 5, k: 2 }, [1, 4, 7], (t, { tree, target, k }) => {
    const T = t.tree(tree), { ring, d } = spread(t, T, find(T.root, target), k, 'distance');
    const out = d === k ? ring.map(num).sort((x, y) => x - y) : [];
    t.say(`At distance ${k}: ${out.join(', ') || 'nobody'}.`);
    return out;
  }, [[{ tree: [1], target: 1, k: 3 }, []]]),
  'minimum-time-taken-to-burn-the-bt-from-a-given-node': run('Fire spreads to children and to the parent, one step per minute. That is the same wave; count the steps until nothing is left.', ['O(n)', 'O(n)'], { tree: [1, 2, 3, 4, null, 5, 6, null, 7], start: 2 }, 3, (t, { tree, start }) => {
    const T = t.tree(tree), { d } = spread(t, T, find(T.root, start), Infinity, 'minutes');
    t.say(`Everything has burnt after ${d} minutes.`);
    return d;
  }),
  'count-total-nodes-in-a-complete-bt': run('Compare the depth on the far left and the far right. Equal means the tree is full: 2^depth - 1 nodes, no counting needed. One of the two sides is always full.', ['O(log² n)', 'O(log n)'], { tree: [1, 2, 3, 4, 5, 6] }, 6, (t, { tree }) => {
    const T = t.tree(tree);
    t.say('Do not visit every node.');
    const go = (n: TNode | null): number => {
      if (!n) return 0;
      let l = 0, r = 0;
      const L: TNode[] = [], R: TNode[] = [];
      for (let x: TNode | null = n; x; x = x.left) { l++; L.push(x); }
      for (let x: TNode | null = n; x; x = x.right) { r++; R.push(x); }
      T.hot(...L, ...R);
      if (l === r) { T.tag(n, `${2 ** l - 1}`).ok(n); t.say(`From ${n.val}: depth ${l} on both edges, so it is full: 2^${l} - 1 = ${2 ** l - 1} nodes.`); return 2 ** l - 1; }
      t.say(`From ${n.val}: left edge ${l}, right edge ${r}. Not full: count both sides, plus 1.`);
      const c = 1 + go(n.left) + go(n.right);
      T.ok(n).tag(n, `${c}`); t.say(`${n.val} has ${c} nodes in total.`);
      return c;
    };
    return go(T.root);
  }, [[{ tree: [] }, 0]]),
  'flatten-binary-tree-to-linked-list': run('The right side must come after the last node of the left side. Hang it there, then move the left side over to the right.', ['O(n)', 'O(1)'], { tree: [1, 2, 5, 3, 4, null, 6] }, [1, null, 2, null, 3, null, 4, null, 5, null, 6], (t, { tree }) => {
    const T = t.tree(tree);
    let cur = T.root;
    T.at({ cur }); t.say('The order should be the preorder.');
    while (cur) {
      if (cur.left) {
        let p = cur.left;
        while (p.right) p = p.right;
        T.hot(p, cur.right); t.say(cur.right ? `${p.val} is the last one of the left side: hang ${cur.right.val} below it.` : `${cur.val} has only a left side.`);
        p.right = cur.right; cur.right = cur.left; cur.left = null; T.ok(cur, cur.right); t.say(`Move the left side of ${cur.val} to the right.`);
      }
      T.keep('ok', cur); cur = cur.right; T.at({ cur });
    }
    t.say('Only right arrows are left: a list.');
    return levels(T.root);
  }),
  'requirements-needed-to-construct-a-unique-bt': run('You need inorder plus one of the other two. Inorder separates left from right; preorder and postorder only name the root. (1 = preorder, 2 = inorder, 3 = postorder.)', ['O(1)', 'O(1)'], { a: 1, b: 2 }, true, (t, { a, b }) => {
    const name = ['', 'preorder', 'inorder', 'postorder'], T = t.tree([1, 2], 'one tree'), U = t.tree([1, null, 2], 'another tree');
    t.let({ given: `${name[a]} + ${name[b]}` }).say('Look at these two different trees.');
    T.hot(T.root); U.hot(U.root); t.say('Both have the preorder 1 2 and the postorder 2 1. So these two orders cannot tell them apart.');
    const ok = a !== b && (a === 2 || b === 2);
    T.ok(T.root!.left); U.ok(U.root!.right); t.say('Their inorder is different: 2 1 and 1 2. Inorder shows the side.');
    t.say(ok ? `${name[a]} and ${name[b]}: exactly one tree fits.` : `${name[a]} and ${name[b]}: not enough.`);
    return ok;
  }, [[{ a: 1, b: 3 }, false], [{ a: 2, b: 2 }, false]]),
  'construct-a-bt-from-preorder-and-inorder': run('Preorder names the root, inorder splits the rest into left and right. Do the same for both parts.', ['O(n)', 'O(n)'], { preorder: [3, 9, 20, 15, 7], inorder: [9, 3, 15, 20, 7] }, [3, 9, 20, null, null, 15, 7], (t, { preorder, inorder }) => build(t, preorder, inorder, false)),
  'construct-a-bt-from-postorder-and-inorder': run('Postorder names the root at the end. Read it backwards: root, right side, left side.', ['O(n)', 'O(n)'], { inorder: [9, 3, 15, 20, 7], postorder: [9, 15, 7, 20, 3] }, [3, 9, 20, null, null, 15, 7], (t, { postorder, inorder }) => build(t, postorder, inorder, true)),
  'serialize-and-de-serialize-bt': run('Write the tree level by level and write a mark for every missing child. The marks are what makes it possible to build it again.', ['O(n)', 'O(n)'], { tree: [1, 2, 3, null, null, 4, 5] }, [1, 2, 3, null, null, 4, 5], (t, { tree }) => {
    const T = t.tree(tree), text = t.arr<Cell>('text', []);
    t.say('Part 1: tree to text.');
    const q: (TNode | null)[] = [T.root];
    while (q.length) { const n = q.shift()!; text.push(n ? n.val : '#'); if (n) { q.push(n.left, n.right); T.hot(n).keep('ok', n); t.say(`Write ${n.val}. Its two children come later, even if they are missing.`); } }
    t.say('"#" stands for: nobody here. Part 2: text to tree.');
    const B = t.tree([], 'built again'), v = text.v;
    if (v[0] === '#') return [];
    B.root = B.node(v[0]); text.win(0, 0); B.hot(B.root); t.say(`The first value is the root: ${v[0]}.`);
    const wait = [B.root];
    for (let i = 1; i < v.length; i += 2) {
      const p = wait.shift()!;
      if (v[i] !== '#') wait.push((p.left = B.node(v[i])));
      if (v[i + 1] !== '#') wait.push((p.right = B.node(v[i + 1])));
      text.win(0, i + 1).hot(i, i + 1); B.hot(p, p.left, p.right); t.say(`The next two values are the children of ${p.val}: ${v[i]} and ${v[i + 1]}.`);
    }
    return levels(B.root);
  }, [[{ tree: [] }, []]]),
};

/* ---- search trees ---- */
const bst = 'In a search tree everything on the left is smaller and everything on the right is larger. So one comparison decides the direction.';
const S: Lv = [8, 5, 12, 3, 7, 10, 14];
const bstRuns: Runs = {
  'search-in-bst': run(bst, ['O(height)', 'O(1)'], { tree: S, val: 7 }, [7], (t, { tree, val }) => {
    const T = t.tree(tree);
    let n = T.root;
    t.let({ val }).say('Start at the root.');
    while (n && n.val !== val) { const left = val < num(n); T.hot(n).keep('dim', n); t.say(`${val} ${left ? '<' : '>'} ${n.val}: go ${left ? 'left' : 'right'}, the other side cannot contain it.`); n = left ? n.left : n.right; }
    T.ok(n); t.say(n ? `Found ${val}.` : 'Nobody here: it is not in the tree.');
    return levels(n);
  }, [[{ tree: S, val: 9 }, []]]),
  'floor-and-ceil-in-a-bst': run(`${bst} Going right means: this node is smaller, remember it as floor. Going left: remember it as ceil.`, ['O(height)', 'O(1)'], { tree: S, key: 11 }, [10, 12], (t, { tree, key }) => {
    const T = t.tree(tree);
    let n = T.root, f = -1, c = -1;
    t.let({ key, floor: f, ceil: c }).say('Floor: largest value ≤ key. Ceil: smallest value ≥ key.');
    while (n) {
      const v = num(n);
      T.hot(n);
      if (v === key) { t.let({ floor: v, ceil: v }).say('Exactly the key: it is both.'); return [v, v]; }
      if (v < key) { f = v; t.let({ floor: f }).say(`${v} < ${key}: a floor. Go right for a closer one.`); n = n.right; } else { c = v; t.let({ ceil: c }).say(`${v} > ${key}: a ceil. Go left for a closer one.`); n = n.left; }
    }
    return [f, c];
  }, [[{ tree: S, key: 2 }, [-1, 3]]]),
  'minimum-and-maximum-in-bst': run('The smallest value is as far left as possible, the largest as far right as possible.', ['O(height)', 'O(1)'], { tree: S }, [3, 14], (t, { tree }) => {
    const T = t.tree(tree);
    let l = T.root!, r = T.root!;
    T.hot(l); t.say('Start at the root.');
    while (l.left) { l = l.left; T.hot(l); t.say(`Something smaller is on the left: ${l.val}.`); }
    T.keep('ok', l); t.let({ min: l.val }).say(`No left child: ${l.val} is the smallest.`);
    while (r.right) { r = r.right; T.hot(r); t.say(`Something larger is on the right: ${r.val}.`); }
    T.keep('ok', r); t.let({ max: r.val }).say(`No right child: ${r.val} is the largest.`);
    return [l.val, r.val];
  }),
  'insert-a-given-node-in-bst': run(`${bst} Search for the value; the empty place where the search ends is its place.`, ['O(height)', 'O(1)'], { tree: [4, 2, 7, 1, 3], val: 5 }, [4, 2, 7, 1, 3, 5], (t, { tree, val }) => {
    const T = t.tree(tree);
    t.let({ val }).say('Search as if it were already there.');
    if (!T.root) { T.root = T.node(val); T.ok(T.root); t.say('An empty tree: it becomes the root.'); return [val]; }
    for (let n = T.root; ;) {
      const side = val < num(n) ? 'left' : 'right', next: TNode | null = n[side];
      T.hot(n); t.say(`${val} ${side === 'left' ? '<' : '>'} ${n.val}: go ${side}${next ? '' : '. The place is free'}.`);
      if (!next) { n[side] = T.node(val); T.ok(n[side]).keep('ok', n[side]); t.say(`Hang ${val} here.`); return levels(T.root); }
      n = next;
    }
  }, [[{ tree: [], val: 5 }, [5]]]),
  'delete-a-node-in-bst': run('No child or one child: the child takes the place. Two children: copy the smallest value of the right side here, and delete that one instead.', ['O(height)', 'O(height)'], { root: [5, 3, 6, 2, 4, null, 7], key: 3 }, [5, 4, 6, 2, null, null, 7], (t, { root, key }) => {
    const T = t.tree(root);
    t.let({ key }).say('First search the node.');
    const del = (n: TNode | null, k: number): TNode | null => {
      if (!n) { t.say(`${k} is not in the tree.`); return null; }
      if (k !== num(n)) { T.hot(n); t.say(`${k} ${k < num(n) ? '<' : '>'} ${n.val}: go ${k < num(n) ? 'left' : 'right'}.`); if (k < num(n)) n.left = del(n.left, k); else n.right = del(n.right, k); return n; }
      T.no(n);
      if (!n.left || !n.right) { const c = n.left ?? n.right; T.ok(c); t.say(c ? `${n.val} has one child: ${c.val} takes its place.` : `${n.val} is a leaf: just remove it.`); return c; }
      let s = n.right;
      while (s.left) s = s.left;
      T.ok(s); t.say(`${n.val} has two children. The next larger value is ${s.val}, the smallest on the right side.`);
      n.val = s.val; T.ok(n); t.say(`Copy ${s.val} here. Then delete the old ${s.val} on the right.`);
      n.right = del(n.right, num(s));
      return n;
    };
    T.root = del(T.root, key);
    t.say('The order is still correct everywhere.');
    return levels(T.root);
  }, [[{ root: [5, 3, 6, 2, 4, null, 7], key: 0 }, [5, 3, 6, 2, 4, null, 7]]]),
  'kth-smallest-and-largest-element-in-bst': run('Inorder gives sorted order, so stop at the k-th value. The same walk from the right gives the k-th largest.', ['O(height + k)', 'O(height)'], { tree: S, k: 3 }, [7, 10], (t, { tree, k }) => {
    const T = t.tree(tree);
    const go = (a: 'left' | 'right', b: 'left' | 'right') => {
      let c = 0, ans: Cell = -1;
      const f = (n: TNode | null): boolean => { if (!n) return false; if (f(n[a])) return true; c++; T.hot(n); t.let({ count: c }).say(`Number ${c} is ${n.val}.`); if (c === k) { ans = n.val; T.keep('ok', n); return true; } return f(n[b]); };
      t.let({ k, count: 0 }).say(a === 'left' ? 'Smallest first: left, node, right.' : 'Largest first: right, node, left.');
      f(T.root);
      return ans;
    };
    return [go('left', 'right'), go('right', 'left')];
  }, [[{ tree: [3, 1, 4, null, 2], k: 1 }, [1, 4]]]),
  'check-if-a-tree-is-a-bst-or-not': run('Comparing with the parent is not enough. Hand every node a range: going left lowers the upper limit, going right raises the lower limit.', ['O(n)', 'O(height)'], { tree: [5, 1, 7, null, null, 4, 8] }, false, (t, { tree }) => {
    const T = t.tree(tree);
    t.say('The root may be anything.');
    const go = (n: TNode | null, lo: number, hi: number): boolean => {
      if (!n) return true;
      const v = num(n), r = `${lo === -Infinity ? '-∞' : lo} … ${hi === Infinity ? '∞' : hi}`;
      T.tag(n, r);
      if (v <= lo || v >= hi) { T.no(n); t.say(`${v} is not between ${r}: no search tree.`); return false; }
      T.ok(n).keep('ok', n); t.say(`${v} is inside ${r}.`);
      return go(n.left, lo, v) && go(n.right, v, hi);
    };
    const ok = go(T.root, -Infinity, Infinity);
    if (ok) t.say('Every node is inside its range: yes.');
    return ok;
  }, [[{ tree: [2, 1, 3] }, true], [{ tree: [2, 2, 2] }, false]]),
  'lca-in-bst': run(`${bst} As long as p and q are on the same side, go there. Where they separate, they meet.`, ['O(height)', 'O(1)'], { tree: [6, 2, 8, 0, 4, 7, 9, null, null, 3, 5], p: 3, q: 5 }, 4, (t, { tree, p, q }) => {
    const T = t.tree(tree);
    let n = T.root;
    T.keep('gold', find(n, p), find(n, q)); t.say('Start at the root.');
    while (n) {
      const v = num(n);
      if (p < v && q < v) { T.hot(n); t.say(`Both are smaller than ${v}: go left.`); n = n.left; } else if (p > v && q > v) { T.hot(n); t.say(`Both are larger than ${v}: go right.`); n = n.right; } else { T.ok(n); t.say(`At ${v} their ways separate: this is the answer.`); return v; }
    }
    return null;
  }, [[{ tree: [6, 2, 8], p: 2, q: 8 }, 6]]),
  'construct-a-bst-from-a-preorder-traversal': run('Read from left to right. A value belongs to the left as long as it is below the upper limit; the limits tell when a side is finished.', ['O(n)', 'O(height)'], { preorder: [8, 5, 1, 7, 10, 12] }, [8, 5, 10, 1, 7, null, 12], (t, { preorder }) => {
    const a = t.arr('preorder', preorder), T = t.tree([]);
    let i = 0;
    t.say('Every value is used exactly once, in order.');
    const go = (hi: number, hang: (n: TNode) => void) => {
      if (i === preorder.length || preorder[i] > hi) return;
      const n = T.node(preorder[i]);
      hang(n); a.at({ i }).hot(i).keep('dim', i); T.ok(n); t.say(`${n.val} is below the limit ${hi === Infinity ? '∞' : hi}: put it here.`); i++;
      go(num(n), (x) => { n.left = x; }); go(hi, (x) => { n.right = x; });
    };
    go(Infinity, (n) => { T.root = n; });
    return levels(T.root);
  }),
  'inorder-successor-and-predecessor-in-bst': run(`${bst} Every time you go left, the node is a possible successor; every time you go right, a possible predecessor. The last one noted is the closest.`, ['O(height)', 'O(1)'], { tree: [20, 8, 22, 4, 12, null, null, null, null, 10, 14], key: 12 }, [10, 14], (t, { tree, key }) => {
    const T = t.tree(tree);
    let pre = -1, suc = -1;
    T.keep('gold', find(T.root, key)); t.let({ predecessor: pre, successor: suc }).say('Two walks from the root.');
    for (let n = T.root; n;) { T.hot(n); if (num(n) < key) { pre = num(n); t.let({ predecessor: pre }).say(`${n.val} < ${key}: a predecessor. Go right for a closer one.`); n = n.right; } else { t.say(`${n.val} ≥ ${key}: go left.`); n = n.left; } }
    for (let n = T.root; n;) { T.hot(n); if (num(n) > key) { suc = num(n); t.let({ successor: suc }).say(`${n.val} > ${key}: a successor. Go left for a closer one.`); n = n.left; } else { t.say(`${n.val} ≤ ${key}: go right.`); n = n.right; } }
    return [pre, suc];
  }, [[{ tree: [2, 1, 3], key: 1 }, [-1, 2]]]),
  'bst-iterator': run('Do the inorder walk in slices. The stack holds the nodes whose turn is still to come: always run down the left edge.', ['O(1) on average', 'O(height)'], { tree: [7, 3, 15, null, null, 9, 20], ops: ['next', 'next', 'hasNext', 'next', 'next', 'next', 'hasNext'] }, [3, 7, true, 9, 15, 20, false], (t, { tree, ops }) => {
    const a = t.arr<string>('calls', ops), T = t.tree(tree), st = t.stack<TNode>('waiting', (n) => String(n.val));
    const left = (n: TNode | null) => { for (; n; n = n.left) st.push(n); };
    left(T.root); t.say('Put the whole left edge on the stack. The smallest is on top.');
    return ops.map((op, i) => {
      a.at({ now: i }).hot(i);
      if (op === 'hasNext') { t.say(st.size ? 'Somebody is waiting: true.' : 'The stack is empty: false.'); return st.size > 0; }
      const n = st.pop(); left(n.right); T.ok(n).keep('ok', n); t.say(`${n.val} is next.${n.right ? ` It has a right side: put the left edge of ${n.right.val} on the stack.` : ''}`);
      return n.val;
    });
  }),
  'two-sum-in-bst': run('The tree is a sorted list in disguise. One iterator goes upwards from the smallest, one downwards from the largest: two pointers.', ['O(n)', 'O(height)'], { root: [5, 3, 6, 2, 4, null, 7], k: 11 }, true, (t, { root, k }) => {
    const T = t.tree(root), lo: TNode[] = [], hi: TNode[] = [];
    const L = (n: TNode | null) => { for (; n; n = n.left) lo.push(n); }, R = (n: TNode | null) => { for (; n; n = n.right) hi.push(n); };
    L(T.root); R(T.root);
    let l = lo.pop(), r = hi.pop();
    T.at({ small: l ?? null, large: r ?? null }); t.let({ k }).say('Start with the smallest and the largest.');
    while (l && r && l !== r) {
      const s = num(l) + num(r);
      T.at({ small: l, large: r }).hot(l, r);
      if (s === k) { T.ok(l, r); t.say(`${l.val} + ${r.val} = ${k}: yes.`); return true; }
      t.say(`${l.val} + ${r.val} = ${s}: too ${s < k ? 'small, take the next larger one' : 'large, take the next smaller one'}.`);
      if (s < k) { L(l.right); l = lo.pop(); } else { R(r.left); r = hi.pop(); }
    }
    t.say('The two met: no such pair.');
    return false;
  }, [[{ root: [5, 3, 6, 2, 4, null, 7], k: 28 }, false]]),
  'correct-bst-with-two-nodes-swapped': run('Inorder must be rising. Two swapped nodes make one or two drops: the larger one of the first drop and the smaller one of the last drop are wrong.', ['O(n)', 'O(height)'], { tree: [3, 1, 4, null, null, 2] }, [2, 1, 4, null, null, 3], (t, { tree }) => {
    const T = t.tree(tree), out = t.arr<Cell>('inorder', []);
    let prev: TNode | null = null, a: TNode | null = null, b: TNode | null = null;
    t.say('Walk in order and watch for a drop.');
    const go = (n: TNode | null) => {
      if (!n) return;
      go(n.left);
      out.push(n.val);
      if (prev && num(prev) > num(n)) { a ??= prev; b = n; T.no(prev, n); t.say(`${prev.val} > ${n.val}: a drop. Wrong nodes so far: ${a.val} and ${b.val}.`); } else { T.ok(n); t.say(`${n.val}: still rising.`); }
      prev = n;
      go(n.right);
    };
    go(T.root);
    if (a && b) { const x: TNode = a, y: TNode = b; [x.val, y.val] = [y.val, x.val]; T.ok(x, y); t.say(`Swap the two values ${y.val} and ${x.val}. The arrows stay.`); }
    return levels(T.root);
  }, [[{ tree: [1, 3, null, null, 2] }, [3, 1, null, null, 2]]]),
  'largest-bst-in-binary-tree': run('Each side reports: am I a search tree, my size, my smallest and my largest value. A node is one if both sides are and it fits between them.', ['O(n)', 'O(height)'], { tree: [10, 5, 15, 1, 8, null, 7] }, 3, (t, { tree }) => {
    const T = t.tree(tree);
    let best = 0;
    t.let({ best }).say('Work from the bottom up.');
    const go = (n: TNode | null): { ok: boolean; size: number; lo: number; hi: number } => {
      if (!n) return { ok: true, size: 0, lo: Infinity, hi: -Infinity };
      const l = go(n.left), r = go(n.right), v = num(n), ok = l.ok && r.ok && l.hi < v && v < r.lo, size = l.size + r.size + 1;
      if (ok) best = Math.max(best, size);
      if (ok) T.ok(n).keep('ok', n); else T.no(n).keep('no', n);
      T.tag(n, ok ? `size ${size}` : 'no'); t.let({ best }).say(ok ? `${v} fits between its sides: a search tree with ${size} node${size > 1 ? 's' : ''}.` : !l.ok || !r.ok ? `One side of ${v} is not a search tree, so ${v} is not either.` : `${v} does not fit between ${l.hi === -Infinity ? 'nothing' : l.hi} and ${r.lo === Infinity ? 'nothing' : r.lo}.`);
      return { ok, size, lo: Math.min(l.lo, v), hi: Math.max(r.hi, v) };
    };
    go(T.root);
    return best;
  }),
  'convert-sorted-array-to-binary-search-tree': run('The middle becomes the root, then both sides have equal length. Do the same with each half.', ['O(n)', 'O(log n)'], { nums: [-10, -3, 0, 5, 9] }, [0, -10, 5, null, -3, null, 9], (t, { nums }) => {
    const a = t.arr('nums', nums), T = t.tree([]);
    t.say('Taking the first element as root would give one long chain.');
    const go = (l: number, r: number, hang: (n: TNode) => void) => {
      if (l > r) return;
      const m = (l + r) >> 1, n = T.node(nums[m]);
      hang(n); a.win(l, r).hot(m); T.ok(n); t.say(`${nums[m]} is the middle of the marked part.`);
      go(l, m - 1, (x) => { n.left = x; }); go(m + 1, r, (x) => { n.right = x; });
    };
    go(0, nums.length - 1, (n) => { T.root = n; });
    return levels(T.root);
  }),
};

export default { ...traversals, ...medium, ...views, ...more, ...bstRuns } satisfies Runs;
