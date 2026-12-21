import { run, type Graph, type Grid, type Runs, type Trace } from '../engine';

const DIRS = [[-1, 0], [0, 1], [1, 0], [0, -1]];
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const neighbours = (n: number, edges: number[][], directed = false) => {
  const adj: [number, number][][] = range(n).map(() => []);
  for (const [u, v, w] of edges) { adj[u].push([v, w ?? 1]); if (!directed) adj[v].push([u, w ?? 1]); }
  return adj;
};
const bfsIdea = 'A queue visits everything one step away, then everything two steps away. So the first time you reach a place is also the shortest way.';
const dfsIdea = 'Go as deep as you can, mark what you visit, and come back when nothing new is left.';

/* ---- connected parts ---- */
const parts = (t: Trace, n: number, edges: number[][], word: string) => {
  const G = t.graph('graph', n, edges), adj = neighbours(n, edges), seen = new Set<number>(), tone = ['ok', 'gold', 'win', 'no'] as const;
  let c = 0;
  t.let({ [word]: 0 }).say('Every node that nobody has reached yet starts a new part.');
  for (let s = 0; s < n; s++) {
    if (seen.has(s)) continue;
    c++; t.let({ [word]: c });
    const st = [s]; seen.add(s);
    G.hot(s).keep(tone[(c - 1) % 4], s); t.say(`${s} was not reached: part number ${c} begins.`);
    while (st.length) {
      const u = st.pop()!, fresh = adj[u].map((e) => e[0]).filter((v) => !seen.has(v));
      if (!fresh.length) continue;
      fresh.forEach((v) => { seen.add(v); st.push(v); G.keep(tone[(c - 1) % 4], v).edge('hot', u, v); }); G.hot(u); t.say(`From ${u} we reach ${[...new Set(fresh)].join(', ')}: the same part.`);
    }
  }
  return c;
};
const traversal: Runs = {
  'traversal-techniques': run(`Breadth first uses a queue, depth first a stack (or recursion). Both mark visited nodes, or they would walk in circles. ${bfsIdea}`, ['O(nodes + edges)', 'O(nodes)'], { n: 6, edges: [[0, 1], [0, 2], [1, 3], [2, 4], [3, 5], [4, 5]] }, { bfs: [0, 1, 2, 3, 4, 5], dfs: [0, 1, 3, 5, 4, 2] }, (t, { n, edges }) => {
    const adj = neighbours(n, edges), A = t.graph('breadth first', n, edges), q = t.queue<number>('queue'), a = t.arr<number>('order', []), seen = new Set([0]);
    q.push(0); t.say('Breadth first: start with node 0 in the queue.');
    while (q.size) { const u = q.shift(), f = adj[u].map((e) => e[0]).filter((v) => !seen.has(v)); f.forEach((v) => { seen.add(v); q.push(v); A.edge('hot', u, v).keep('win', v); }); a.push(u); A.ok(u).keep('ok', u); t.say(`Take ${u} from the front.${f.length ? ` New neighbours join at the back: ${f.join(', ')}.` : ' No new neighbours.'}`); }
    t.hide(q);
    const B = t.graph('depth first', n, edges), st = t.stack('open calls'), b = t.arr<number>('order', []), was = new Set<number>();
    const go = (u: number) => { was.add(u); st.push(u); b.push(u); B.hot(u).keep('win', u); t.say(`Depth first: enter ${u}, and go on to the first new neighbour.`); for (const [v] of adj[u]) if (!was.has(v)) { B.keepEdge('ok', u, v); go(v); } st.pop(); B.keep('ok', u); };
    go(0);
    t.say('Both saw every node once, in a different order.');
    return { bfs: a.v, dfs: b.v };
  }),
  'connected-components': run(`${dfsIdea} The number of times you have to start again is the number of parts.`, ['O(nodes + edges)', 'O(nodes)'], { n: 5, edges: [[0, 1], [1, 2], [3, 4]] }, 2, (t, { n, edges }) => parts(t, n, edges, 'parts'), [[{ n: 3, edges: [] }, 3]]),
  'number-of-provinces': run(`${dfsIdea} The matrix is only another way to write down the edges.`, ['O(n²)', 'O(n)'], { isConnected: [[1, 1, 0], [1, 1, 0], [0, 0, 1]] }, 2, (t, { isConnected: m }) => { t.grid('matrix', m, { rows: range(m.length), cols: range(m.length) }); return parts(t, m.length, m.flatMap((r, i) => r.flatMap((x, j) => (x && j > i ? [[i, j]] : []))), 'provinces'); }, [[{ isConnected: [[1, 0], [0, 1]] }, 2]]),
  'clone-graph': run('Keep a map from old node to new node. It is the address book, and it also tells which nodes are already copied, so circles are no problem.', ['O(nodes + edges)', 'O(nodes)'], { adjList: [[2, 4], [1, 3], [2, 4], [1, 3]] }, [[2, 4], [1, 3], [2, 4], [1, 3]], (t, { adjList }) => {
    const G = t.graph('original', adjList.map((_, i) => i + 1), adjList.flatMap((l, i) => l.filter((v) => v > i + 1).map((v) => [i + 1, v]))), C = t.graph('copy', [], []), m = t.map<number, string>('old → new'), out: number[][] = adjList.map(() => []);
    if (!adjList.length) { t.say('An empty graph.'); return []; }
    const go = (u: number) => { m.set(u, `${u}'`); C.add(`${u}'`); G.hot(u).keep('ok', u); C.ok(`${u}'`); t.say(`Copy ${u} and write it into the map.`); for (const v of adjList[u - 1]) { const known = m.has(v); if (!known) go(v); out[u - 1].push(v); if (v > u || !known) C.link(`${u}'`, `${v}'`); C.edge('hot', `${u}'`, `${v}'`); G.edge('hot', u, v); t.say(`Connect ${u}' with ${v}'${known ? ' from the map' : ''}.`); } };
    t.say('Copying means new nodes, not new arrows to old nodes.');
    go(1);
    return out;
  }, [[{ adjList: [] }, []]]),
};

/* ---- grids ---- */
const text = (rows: string[]) => rows.map((r) => [...r]);
/** Fills one island and returns its cells. */
const flood = (g: Grid<string | number>, r0: number, c0: number, ok: (r: number, c: number) => boolean) => {
  const cells = [[r0, c0]], seen = new Set([`${r0},${c0}`]);
  for (let i = 0; i < cells.length; i++) for (const [dr, dc] of DIRS) { const r = cells[i][0] + dr, c = cells[i][1] + dc; if (g.v[r]?.[c] !== undefined && !seen.has(`${r},${c}`) && ok(r, c)) { seen.add(`${r},${c}`); cells.push([r, c]); } }
  return cells;
};
/** Spreads from many cells at the same time; each() is told every new ring. */
const waves = (t: Trace, g: Grid<string | number>, start: number[][], free: (r: number, c: number) => boolean, each: (ring: number[][], d: number) => string) => {
  const seen = new Set(start.map((c) => c.join()));
  let ring = start, d = 0;
  while (ring.length) {
    const next: number[][] = [];
    for (const [r, c] of ring) for (const [dr, dc] of DIRS) { const k = [r + dr, c + dc]; if (g.v[k[0]]?.[k[1]] !== undefined && !seen.has(k.join()) && free(k[0], k[1])) { seen.add(k.join()); next.push(k); } }
    if (!next.length) break;
    d++; g.hot(...next); t.say(each(next, d)); ring = next;
  }
  return d;
};
const border = (g: number, h: number) => range(g).flatMap((r) => range(h).filter((c) => r === 0 || c === 0 || r === g - 1 || c === h - 1).map((c) => [r, c]));
const gridRuns: Runs = {
  'number-of-islands': run(`${dfsIdea} Each time you find land that is not marked, it is a new island: mark all of it.`, ['O(cells)', 'O(cells)'], { grid: ['11000', '11000', '00100', '00011'] }, 3, (t, { grid }) => {
    const g = t.grid<string | number>('map', text(grid)), seen = new Set<string>(), tone = ['ok', 'gold', 'win', 'no'] as const;
    let n = 0;
    t.let({ islands: 0 }).say('Read the map cell by cell. 1 is land.');
    grid.forEach((row, r) => [...row].forEach((x, c) => {
      if (x !== '1' || seen.has(`${r},${c}`)) return;
      n++; g.hot([r, c]); t.let({ islands: n }).say(`New land at (${r}, ${c}): island number ${n}.`);
      const all = flood(g, r, c, (a, b) => g.v[a][b] === '1'); all.forEach((k) => seen.add(k.join()));
      g.keep(tone[(n - 1) % 4], ...all); t.say(`Mark all ${all.length} cells connected to it, so they are not counted again.`);
    }));
    return n;
  }, [[{ grid: ['000'] }, 0]]),
  'flood-fill-algorithm': run(`${dfsIdea} The paint bucket: colour the start cell and every connected cell that had the same old colour.`, ['O(cells)', 'O(cells)'], { image: [[1, 1, 1], [1, 1, 0], [1, 0, 1]], sr: 1, sc: 1, color: 2 }, [[2, 2, 2], [2, 2, 0], [2, 0, 1]], (t, { image, sr, sc, color }) => {
    const g = t.grid<string | number>('image', image), old = image[sr][sc];
    g.hot([sr, sc]); t.let({ 'old colour': old, 'new colour': color }).say('Start here.');
    if (old === color) { t.say('The colour is the same already: nothing to do (and no endless loop).'); return image; }
    const paint = (cells: number[][]) => { cells.forEach(([r, c]) => { g.v[r][c] = color; }); g.keep('ok', ...cells); };
    const free = (r: number, c: number) => image[r][c] === old;
    paint([[sr, sc]]); t.say('Paint the start cell.');
    waves(t, g, [[sr, sc]], free, (ring) => { paint(ring); return `Neighbours with the old colour ${old}: ${ring.length} cell${ring.length > 1 ? 's' : ''}.`; });
    t.say('No neighbour with the old colour is left.');
    return g.v;
  }, [[{ image: [[0, 0]], sr: 0, sc: 0, color: 0 }, [[0, 0]]]]),
  'number-of-enclaves': run('Turn it around: start at the border and sink all land you can reach from there. What is left cannot escape.', ['O(cells)', 'O(cells)'], { grid: [[0, 0, 0, 0], [1, 0, 1, 0], [0, 1, 1, 0], [0, 0, 0, 0]] }, 3, (t, { grid }) => {
    const g = t.grid<string | number>('map', grid), edge = border(grid.length, grid[0].length).filter(([r, c]) => grid[r][c] === 1);
    g.hot(...edge); t.say(`Land on the border: ${edge.length} cell${edge.length === 1 ? '' : 's'}.`);
    const sink = (k: number[][]) => { k.forEach(([r, c]) => { g.v[r][c] = 0; }); g.keep('dim', ...k); };
    sink(edge); t.say('It can walk off the map: remove it.');
    waves(t, g, edge, (r, c) => grid[r][c] === 1, (ring) => { sink(ring); return 'Everything connected to it can escape too.'; });
    const left = g.v.flatMap((row, r) => row.flatMap((x, c) => (x === 1 ? [[r, c]] : [])));
    g.keep('ok', ...left); t.let({ answer: left.length }).say(`${left.length} cells are enclosed.`);
    return left.length;
  }, [[{ grid: [[0, 1, 1, 0], [0, 0, 1, 0], [0, 0, 1, 0], [0, 0, 0, 0]] }, 0]]),
  'rotten-oranges': run(`${bfsIdea} Put all rotten oranges into the queue at the start: they spread at the same time, one ring per minute.`, ['O(cells)', 'O(cells)'], { grid: [[2, 1, 1], [1, 1, 0], [0, 1, 1]] }, 4, (t, { grid }) => {
    const g = t.grid<string | number>('box', grid), rot = grid.flatMap((r, i) => r.flatMap((x, j) => (x === 2 ? [[i, j]] : [])));
    let fresh = grid.flat().filter((x) => x === 1).length;
    g.keep('no', ...rot); t.let({ minutes: 0, fresh }).say('2 is rotten, 1 is fresh, 0 is empty.');
    const d = waves(t, g, rot, (r, c) => grid[r][c] === 1, (ring, k) => { ring.forEach(([r, c]) => { g.v[r][c] = 2; }); g.keep('no', ...ring); fresh -= ring.length; t.let({ minutes: k, fresh }); return `Minute ${k}: ${ring.length} neighbour${ring.length > 1 ? 's' : ''} rot.`; });
    t.say(fresh ? `${fresh} can never be reached: -1.` : `Nothing fresh is left after ${d} minutes.`);
    return fresh ? -1 : d;
  }, [[{ grid: [[2, 1, 1], [0, 1, 1], [1, 0, 1]] }, -1], [{ grid: [[0, 2]] }, 0]]),
  'distance-of-nearest-cell-having-one': run(`${bfsIdea} Do not search from every cell. Start from all ones at the same time; the ring number is the distance. (LeetCode 542 asks the same with zeros.)`, ['O(cells)', 'O(cells)'], { grid: [[0, 1, 1, 0], [1, 1, 0, 0], [0, 0, 1, 1]] }, [[1, 0, 0, 1], [0, 0, 1, 1], [1, 1, 0, 0]], (t, { grid }) => {
    const g = t.grid<string | number>('distance', grid.map((r) => r.map((x) => (x ? 0 : '?')))), s = grid.flatMap((r, i) => r.flatMap((x, j) => (x ? [[i, j]] : [])));
    g.keep('ok', ...s); t.say('Every one has distance 0.');
    waves(t, g, s, () => true, (ring, d) => { ring.forEach(([r, c]) => { g.v[r][c] = d; }); return `Ring ${d}: distance ${d}.`; });
    t.say('Every cell has its distance.');
    return g.v;
  }, [[{ grid: [[1, 0, 0]] }, [[0, 1, 2]]]]),
  'surrounded-regions': run('An O survives only if it is connected to the border. So start at the border, save all of these, and capture the rest.', ['O(cells)', 'O(cells)'], { board: ['XXXX', 'XOOX', 'XXOX', 'XOXX'] }, ['XXXX', 'XXXX', 'XXXX', 'XOXX'], (t, { board }) => {
    const g = t.grid<string | number>('board', text(board)), edge = border(board.length, board[0].length).filter(([r, c]) => board[r][c] === 'O');
    g.keep('ok', ...edge).hot(...edge); t.say(`${edge.length} O on the border: safe.`);
    const safe = new Set(edge.map((x) => x.join()));
    waves(t, g, edge, (r, c) => board[r][c] === 'O', (ring) => { ring.forEach((k) => safe.add(k.join())); g.keep('ok', ...ring); return 'Connected to a safe one: safe too.'; });
    const lost = board.flatMap((row, r) => [...row].flatMap((x, c) => (x === 'O' && !safe.has(`${r},${c}`) ? [[r, c]] : [])));
    g.no(...lost); t.say(`${lost.length} O cannot reach the border.`);
    lost.forEach(([r, c]) => { g.v[r][c] = 'X'; }); g.hot(...lost); t.say('Capture them.');
    return g.v.map((r) => r.join(''));
  }),
  'number-of-distinct-islands': run('Two islands are the same if one can be moved onto the other. So write each cell relative to the first cell of its island, and put this description into a set.', ['O(cells)', 'O(cells)'], { grid: [[1, 1, 0, 0, 0], [1, 1, 0, 0, 0], [0, 0, 0, 1, 1], [0, 0, 0, 1, 1]] }, 1, (t, { grid }) => {
    const g = t.grid<string | number>('map', grid), shapes = t.bag<string>('shapes'), seen = new Set<string>();
    t.say('The place of an island does not matter, only its shape.');
    grid.forEach((row, r) => row.forEach((x, c) => {
      if (!x || seen.has(`${r},${c}`)) return;
      const all = flood(g, r, c, (a, b) => grid[a][b] === 1); all.forEach((k) => seen.add(k.join()));
      const shape = all.map(([a, b]) => [a - r, b - c]).sort((p, q) => p[0] - q[0] || p[1] - q[1]).map((k) => k.join(',')).join(' '), known = shapes.has(shape);
      shapes.add(shape); g.keep(known ? 'dim' : 'ok', ...all).hot(...all); t.say(known ? 'The same description is in the set: this shape is known.' : `A new shape: ${shape}.`);
    }));
    t.let({ answer: shapes.size }).say(`${shapes.size} different shape${shapes.size === 1 ? '' : 's'}.`);
    return shapes.size;
  }, [[{ grid: [[1, 1, 0, 1, 1], [1, 0, 0, 0, 0], [0, 0, 0, 0, 1], [1, 1, 0, 1, 1]] }, 3]]),
};

/* ---- circles and order ---- */
/** Kahn: take nodes nobody points at any more. */
const kahn = (t: Trace, G: Graph, names: (string | number)[], edges: [number, number][], word: string) => {
  const n = names.length, deg = Array(n).fill(0), adj: number[][] = range(n).map(() => []);
  for (const [u, v] of edges) { adj[u].push(v); deg[v]++; }
  names.forEach((x, i) => G.tag(x, deg[i]));
  const q = t.queue<string | number>('ready'), out = t.arr<string | number>('order', []);
  range(n).filter((i) => !deg[i]).forEach((i) => q.push(names[i]));
  t.say(`The small number counts the arrows pointing at a ${word}. 0 means: ready.`);
  while (q.size) {
    const x = q.shift(), u = names.indexOf(x), fresh: (string | number)[] = [];
    out.push(x); G.ok(x).keep('ok', x);
    for (const v of adj[u]) { deg[v]--; G.tag(names[v], deg[v]).edge('hot', x, names[v]).keepEdge('dim', x, names[v]); if (!deg[v]) { q.push(names[v]); fresh.push(names[v]); } }
    t.say(`Take ${x} and remove its arrows.${fresh.length ? ` Ready now: ${fresh.join(', ')}.` : ''}`);
  }
  const ok = out.v.length === n;
  if (!ok) G.no(...names.filter((x) => !out.v.includes(x)));
  t.say(ok ? 'Every node was taken.' : 'The red ones wait for each other: a circle.');
  return ok ? out.v : null;
};
const dirCycle = 'Keep taking nodes that no arrow points at. In a circle every node has an arrow pointing at it, so a circle can never be finished.';
const course = (t: Trace, n: number, pre: number[][]) => { const e = pre.map(([a, b]) => [b, a] as [number, number]), G = t.graph('courses (arrow: must come before)', n, e, true); return kahn(t, G, range(n), e, 'course') as number[] | null; };
const order: Runs = {
  'detect-a-cycle-in-an-undirected-graph': run('Walk through the graph and remember where you came from. If you meet a visited node that is not the one you came from, there are two ways to it: a circle.', ['O(nodes + edges)', 'O(nodes)'], { n: 6, edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 1], [4, 5]] }, true, (t, { n, edges }) => {
    const G = t.graph('graph', n, edges), adj = neighbours(n, edges), seen = new Set<number>();
    t.say('Every edge can be walked in both directions, so going straight back does not count.');
    const go = (u: number, from: number): boolean => {
      seen.add(u); G.hot(u).keep('win', u); t.say(from < 0 ? `Start at ${u}.` : `Enter ${u}, coming from ${from}.`);
      for (const [v] of adj[u]) { if (v === from) continue; if (seen.has(v)) { G.no(u, v).edge('no', u, v); t.say(`${v} was visited already, and we did not come from there: a circle.`); return true; } G.keepEdge('ok', u, v); if (go(v, u)) return true; }
      G.keep('ok', u);
      return false;
    };
    for (let i = 0; i < n; i++) if (!seen.has(i) && go(i, -1)) return true;
    t.say('No node was reached twice: no circle.');
    return false;
  }, [[{ n: 3, edges: [[0, 1], [1, 2]] }, false]]),
  'bipartite-graph': run('Give the start one colour and all its neighbours the other. If two neighbours ever have the same colour, it is impossible. (Only a circle with an odd length does that.)', ['O(nodes + edges)', 'O(nodes)'], { graph: [[1, 3], [0, 2], [1, 3], [0, 2]] }, true, (t, { graph }) => {
    const G = t.graph('graph', graph.length, graph.flatMap((l, u) => l.filter((v) => v > u).map((v) => [u, v]))), col = Array(graph.length).fill(-1), tone = ['gold', 'win'] as const;
    t.say('Two colours, neighbours must be different.');
    for (let s = 0; s < graph.length; s++) {
      if (col[s] >= 0) continue;
      const q = [s]; col[s] = 0; G.keep('gold', s).hot(s); t.say(`${s} gets the first colour.`);
      while (q.length) {
        const u = q.shift()!, f: number[] = [];
        for (const v of graph[u]) { if (col[v] === col[u]) { G.no(u, v).edge('no', u, v); t.say(`${u} and ${v} are neighbours with the same colour: not possible.`); return false; } if (col[v] < 0) { col[v] = 1 - col[u]; q.push(v); f.push(v); G.keep(tone[col[v]], v).edge('hot', u, v); } }
        G.hot(u); t.say(f.length ? `The neighbours of ${u} get the other colour: ${f.join(', ')}.` : `All neighbours of ${u} have the other colour already.`);
      }
    }
    return true;
  }, [[{ graph: [[1, 2, 3], [0, 2], [0, 1, 3], [0, 2]] }, false]]),
  'topological-sort-or-kahns-algorithm': run('An order in which every arrow points forward. Always take a node with no arrow pointing at it, and remove its own arrows.', ['O(nodes + edges)', 'O(nodes)'], { n: 6, edges: [[2, 3], [3, 1], [4, 0], [4, 1], [5, 0], [5, 2]] }, [4, 5, 0, 2, 3, 1], (t, { n, edges }) => { const e = edges.map(([u, v]) => [u, v] as [number, number]); return kahn(t, t.graph('graph', n, e, true), range(n), e, 'node'); }),
  'detect-a-cycle-in-a-directed-graph': run(dirCycle, ['O(nodes + edges)', 'O(nodes)'], { n: 4, edges: [[0, 1], [1, 2], [2, 3], [3, 1]] }, true, (t, { n, edges }) => { const e = edges.map(([u, v]) => [u, v] as [number, number]); return kahn(t, t.graph('graph', n, e, true), range(n), e, 'node') === null; }, [[{ n: 3, edges: [[0, 1], [0, 2], [1, 2]] }, false]]),
  'find-eventual-safe-states': run('A node is safe when all its ways end. Turn the question around: start with the nodes without outgoing arrows, and remove arrows backwards.', ['O(nodes + edges)', 'O(nodes)'], { graph: [[1, 2], [2, 3], [5], [0], [5], [], []] }, [2, 4, 5, 6], (t, { graph }) => {
    const n = graph.length, G = t.graph('graph', n, graph.flatMap((l, u) => l.map((v) => [u, v])), true), out = graph.map((l) => l.length), back: number[][] = range(n).map(() => []), q = t.queue<number>('safe, to do'), safe: number[] = [];
    graph.forEach((l, u) => l.forEach((v) => back[v].push(u)));
    out.forEach((d, u) => { G.tag(u, d); if (!d) { q.push(u); G.keep('ok', u); } });
    t.say('The small number counts outgoing arrows that are not known to be safe. 0 means safe.');
    while (q.size) { const v = q.shift(); safe.push(v); for (const u of back[v]) { out[u]--; G.tag(u, out[u]).edge('hot', u, v); if (!out[u]) { q.push(u); G.keep('ok', u); } } G.ok(v); t.say(`${v} is safe: every arrow into ${v} is harmless.`); }
    t.say('The others can walk in a circle for ever.');
    return safe.sort((x, y) => x - y);
  }),
  'course-schedule-i': run(dirCycle, ['O(courses + pairs)', 'O(courses)'], { numCourses: 4, prerequisites: [[1, 0], [2, 1], [3, 2]] }, true, (t, { numCourses, prerequisites }) => course(t, numCourses, prerequisites) !== null, [[{ numCourses: 2, prerequisites: [[1, 0], [0, 1]] }, false]]),
  'course-schedule-ii': run('Always take a course that needs nothing any more. The order in which you take them is the answer.', ['O(courses + pairs)', 'O(courses)'], { numCourses: 4, prerequisites: [[1, 0], [2, 0], [3, 1], [3, 2]] }, [0, 1, 2, 3], (t, { numCourses, prerequisites }) => course(t, numCourses, prerequisites) ?? [], [[{ numCourses: 2, prerequisites: [[1, 0], [0, 1]] }, []]]),
  'alient-dictionary': run('Compare neighbouring words: the first letters that differ give one arrow. Then find an order of the letters that fits all arrows.', ['O(total letters)', 'O(1)'], { words: ['wrt', 'wrf', 'er', 'ett', 'rftt'] }, 'wertf', (t, { words }) => {
    const names = [...new Set(words.join(''))], a = t.arr<string>('words', words), G = t.graph('comes before', names, [], true), e: [number, number][] = [], known = new Set<string>();
    t.say('The words are sorted by an unknown alphabet.');
    for (let i = 1; i < words.length; i++) {
      const [x, y] = [words[i - 1], words[i]], k = [...x].findIndex((c, j) => c !== y[j]);
      a.at({ i }).hot(i - 1, i);
      if (k < 0) { t.say(`"${x}" is the beginning of "${y}": nothing to learn.`); continue; }
      if (k >= y.length) { a.no(i - 1, i); t.say(`"${x}" stands before its own beginning "${y}": impossible.`); return ''; }
      if (!known.has(x[k] + y[k])) { known.add(x[k] + y[k]); e.push([names.indexOf(x[k]), names.indexOf(y[k])]); G.link(x[k], y[k]); }
      G.edge('hot', x[k], y[k]); t.say(`"${x}" before "${y}": the first difference says ${x[k]} comes before ${y[k]}.`);
    }
    a.off();
    return (kahn(t, G, names, e, 'letter') ?? []).join('');
  }, [[{ words: ['z', 'x', 'z'] }, ''], [{ words: ['abc', 'ab'] }, '']]),
};

/* ---- shortest ways ---- */
const greedy = 'Always go on from the closest node that is not finished. No later way can be shorter, because all roads have a positive length.';
const dijkstra = (t: Trace, G: Graph, n: number, adj: [number, number][][], src: number, names = (x: number) => x) => {
  const d = Array(n).fill(Infinity), from = Array(n).fill(-1), done = new Set<number>();
  d[src] = 0; range(n).forEach((i) => G.tag(names(i), d[i])); G.hot(names(src)); t.say(`Only the start has a known distance: 0.`);
  for (;;) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!done.has(i) && d[i] < Infinity && (u < 0 || d[i] < d[u])) u = i;
    if (u < 0) break;
    done.add(u);
    const better: string[] = [];
    for (const [v, w] of adj[u]) { if (d[u] + w < d[v]) { d[v] = d[u] + w; from[v] = u; G.tag(names(v), d[v]).edge('ok', names(u), names(v)); better.push(`${names(v)} (${d[v]})`); } else if (!done.has(v)) G.edge('hot', names(u), names(v)); }
    G.hot(names(u)).keep('ok', names(u)); t.say(`${names(u)} is the closest open node with distance ${d[u]}: finished.${better.length ? ` Shorter ways to ${better.join(', ')}.` : ' No shorter way from here.'}`);
  }
  return { d, from };
};
const fin = (x: number) => (x === Infinity ? -1 : x);
/** Dijkstra on a grid; step() says what the way costs after entering a cell. */
const gridWay = (t: Trace, g: Grid<string | number>, R: number, C: number, start: number, step: (sofar: number, from: number[], to: number[]) => number, dirs: number[][], word: string) => {
  const best = new Map<string, number>([['0,0', start]]), done = new Set<string>(), from = new Map<string, string>();
  for (;;) {
    let k = '';
    for (const [c, v] of best) if (!done.has(c) && (!k || v < best.get(k)!)) k = c;
    if (!k) return -1;
    done.add(k);
    const [r, c] = k.split(',').map(Number), v = best.get(k)!;
    if (r === R - 1 && c === C - 1) { const way: number[][] = []; for (let x: string | undefined = k; x; x = from.get(x)) way.push(x.split(',').map(Number)); g.wipe().keep('gold', ...way); t.let({ [word]: v }).say(`The goal is the best open cell now: ${word} ${v}.`); return v; }
    const fresh: number[][] = [];
    for (const [dr, dc] of dirs) { const to = [r + dr, c + dc]; if (to[0] < 0 || to[1] < 0 || to[0] >= R || to[1] >= C) continue; const x = step(v, [r, c], to); if (x < (best.get(to.join()) ?? Infinity)) { best.set(to.join(), x); from.set(to.join(), k); fresh.push(to); } }
    g.keep('ok', [r, c]).hot([r, c]); fresh.forEach((q) => g.keep('win', q)); t.let({ [word]: v }).say(`Best open cell: (${r}, ${c}) with ${v}.${fresh.length ? ` Better values for ${fresh.length} neighbour${fresh.length > 1 ? 's' : ''}.` : ''}`);
  }
};
const DAG = [[0, 1, 2], [0, 4, 1], [4, 5, 4], [4, 2, 2], [1, 2, 3], [2, 3, 6], [5, 3, 1]];
const W = [[0, 1, 4], [0, 2, 1], [2, 1, 2], [1, 3, 1], [2, 3, 5], [3, 4, 3]];
const relax = (G: Graph, edges: number[][], d: number[], old: number[]) => { const b: string[] = []; for (const [u, v, w] of edges) if (old[u] + w < d[v]) { d[v] = old[u] + w; G.tag(v, d[v]).edge('ok', u, v); b.push(`${v} (${d[v]})`); } return b; };
const floyd = (t: Trace, m: number[][]) => {
  const n = m.length, g = t.grid('distance from row to column', m, { rows: range(n), cols: range(n) });
  t.say('First only direct roads.');
  for (let k = 0; k < n; k++) { const c: number[][] = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (g.v[i][k] + g.v[k][j] < g.v[i][j]) { g.v[i][j] = g.v[i][k] + g.v[k][j]; c.push([i, j]); } g.wipe().keep('win', ...range(n).flatMap((i) => [[i, k], [k, i]])).hot(...c); t.say(`Allow a stop at ${k}: ${c.length ? `${c.length} distance${c.length > 1 ? 's get' : ' gets'} shorter` : 'nothing gets shorter'}.`); }
  g.wipe();
  return g;
};
const ladder = (a: string, b: string) => a.length === b.length && [...a].filter((c, i) => c !== b[i]).length === 1;
const shortest: Runs = {
  'shortest-path-in-dag': run('Without circles there is an order in which every arrow points forward. In this order each node is final when you reach it: one walk is enough.', ['O(nodes + edges)', 'O(nodes)'], { n: 6, edges: DAG }, [0, 2, 3, 6, 1, 5], (t, { n, edges }) => {
    const G = t.graph('graph', n, edges, true), adj = neighbours(n, edges, true), ord = kahn(t, G, range(n), edges.map(([u, v]) => [u, v] as [number, number]), 'node') as number[] | null, d = Array(n).fill(Infinity);
    if (!ord) return [];
    d[0] = 0; range(n).forEach((i) => G.keep(null, i).tag(i, d[i])); t.say('Now the small number is the distance from node 0.');
    for (const u of ord) { if (d[u] === Infinity) continue; for (const [v, w] of adj[u]) if (d[u] + w < d[v]) { d[v] = d[u] + w; G.tag(v, d[v]).edge('ok', u, v); } G.hot(u).keep('ok', u); t.say(`${u} is final with ${d[u]}. Offer this way to its neighbours.`); }
    return d.map(fin);
  }),
  'shortest-path-in-undirected-graph-with-unit-weights': run(bfsIdea, ['O(nodes + edges)', 'O(nodes)'], { n: 7, edges: [[0, 1], [0, 3], [3, 4], [4, 5], [5, 6], [1, 2], [2, 6]], src: 0 }, [0, 1, 2, 1, 2, 3, 3], (t, { n, edges, src }) => {
    const G = t.graph('graph', n, edges), adj = neighbours(n, edges), d = Array(n).fill(-1), q = t.queue<number>('queue');
    d[src] = 0; q.push(src); G.tag(src, 0).keep('win', src); t.say(`Start at ${src} with distance 0.`);
    while (q.size) { const u = q.shift(), f: number[] = []; for (const [v] of adj[u]) if (d[v] < 0) { d[v] = d[u] + 1; q.push(v); f.push(v); G.tag(v, d[v]).edge('hot', u, v).keep('win', v); } G.ok(u).keep('ok', u); t.say(f.length ? `From ${u}: ${f.join(', ')} get distance ${d[u] + 1}.` : `${u} has no new neighbours.`); }
    return d;
  }),
  'word-ladder-i': run('Words are nodes, one changed letter is an edge. The shortest way is again a search ring by ring.', ['O(words² × length)', 'O(words)'], { beginWord: 'hit', endWord: 'cog', wordList: ['hot', 'dot', 'dog', 'lot', 'log', 'cog'] }, 5, (t, { beginWord, endWord, wordList }) => {
    const all = [...new Set([beginWord, ...wordList])], G = t.graph('words', all, all.flatMap((a, i) => all.slice(i + 1).filter((b) => ladder(a, b)).map((b) => [a, b])));
    let ring = [beginWord], d = 1;
    const left = new Set(wordList); left.delete(beginWord);
    G.keep('gold', endWord).tag(beginWord, 1).hot(beginWord); t.say('Neighbours differ in exactly one letter.');
    while (ring.length) {
      const next = [...left].filter((w) => ring.some((u) => ladder(u, w)));
      next.forEach((w) => left.delete(w)); d++;
      if (!next.length) break;
      G.keep('ok', ...ring).hot(...next); next.forEach((w) => G.tag(w, d)); t.say(`Step ${d}: ${next.join(', ')}.`);
      if (next.includes(endWord)) { t.say(`"${endWord}" is reached with ${d} words.`); return d; }
      ring = next;
    }
    t.say(`"${endWord}" cannot be reached: 0.`);
    return 0;
  }, [[{ beginWord: 'hit', endWord: 'cog', wordList: ['hot', 'dot', 'dog', 'lot', 'log'] }, 0]]),
  'word-ladder-ii': run('Search ring by ring and remember for each word all words that led to it. Then walk back from the end along these notes to get every shortest way.', ['O(words² × length)', 'O(words + answers)'], { beginWord: 'hit', endWord: 'cog', wordList: ['hot', 'dot', 'dog', 'lot', 'log', 'cog'] }, [['hit', 'hot', 'dot', 'dog', 'cog'], ['hit', 'hot', 'lot', 'log', 'cog']], (t, { beginWord, endWord, wordList }) => {
    const all = [...new Set([beginWord, ...wordList])], G = t.graph('words', all, all.flatMap((a, i) => all.slice(i + 1).filter((b) => ladder(a, b)).map((b) => [a, b]))), par = t.map<string, string[]>('word ← from', (v) => v.join(', ')), out: string[][] = [], txt = t.text('ladders');
    let ring = [beginWord];
    const left = new Set(wordList); left.delete(beginWord);
    G.hot(beginWord).keep('gold', endWord); t.say('A word may be reached from several words of the ring before.');
    while (ring.length && !par.has(endWord)) { const next = [...left].filter((w) => ring.some((u) => ladder(u, w))); next.forEach((w) => { left.delete(w); par.set(w, ring.filter((u) => ladder(u, w))); }); G.keep('ok', ...ring).hot(...next); t.say(next.length ? `Next ring: ${next.join(', ')}.` : 'No new words.'); ring = next; }
    const back = (w: string, way: string[]) => { if (w === beginWord) { out.push([w, ...way]); txt.push([w, ...way].join(' → ')); G.ok(w, ...way); t.say(`Back at the start: ${[w, ...way].join(' → ')}.`); return; } for (const p of par.get(w) ?? []) back(p, [w, ...way]); };
    if (par.has(endWord)) back(endWord, []);
    return out;
  }, [[{ beginWord: 'hit', endWord: 'cog', wordList: ['hot'] }, []]]),
  'dijkstras-algorithm': run(greedy, ['O(edges × log nodes)', 'O(nodes)'], { n: 5, edges: W, src: 0 }, [0, 3, 1, 4, 7], (t, { n, edges, src }) => dijkstra(t, t.graph('roads', n, edges), n, neighbours(n, edges), src).d.map(fin)),
  'print-shortest-path': run(`${greedy} Write down for every node where its best way came from. At the end follow these notes backwards.`, ['O(edges × log nodes)', 'O(nodes)'], { n: 5, edges: [[1, 2, 2], [2, 5, 5], [2, 3, 4], [1, 4, 1], [4, 3, 3], [3, 5, 1]] }, [1, 4, 3, 5], (t, { n, edges }) => {
    const e = edges.map(([u, v, w]) => [u - 1, v - 1, w]), G = t.graph('roads', range(n).map((i) => i + 1), edges), { d, from } = dijkstra(t, G, n, neighbours(n, e), 0, (x) => x + 1), way: number[] = [];
    if (d[n - 1] === Infinity) { t.say(`${n} cannot be reached.`); return [-1]; }
    for (let u = n - 1; u >= 0; u = from[u]) way.unshift(u + 1);
    G.keep('gold', ...way); way.slice(1).forEach((v, i) => G.keepEdge('gold', way[i], v)); t.say(`Backwards along the notes: ${way.join(' → ')}.`);
    return way;
  }),
  'shortest-path-with-minimum-effort': run(`${bfsIdea} Every step costs 1, also the diagonal ones. This is the shortest path in a binary matrix; 0 is free, 1 is blocked.`, ['O(cells)', 'O(cells)'], { grid: [[0, 0, 0], [1, 1, 0], [1, 1, 0]] }, 4, (t, { grid }) => {
    const n = grid.length, g = t.grid<string | number>('grid', grid);
    grid.forEach((r, i) => r.forEach((x, j) => x && g.keep('dim', [i, j])));
    t.say('All eight neighbours are allowed.');
    if (grid[0][0] || grid[n - 1][n - 1]) { t.say('The start or the goal is blocked.'); return -1; }
    const r = gridWay(t, g, n, n, 1, (v, _f, [a, b]) => (grid[a][b] ? Infinity : v + 1), [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => [a, b])).filter(([a, b]) => a || b), 'cells');
    if (r < 0) t.say('No way to the goal.');
    return r;
  }, [[{ grid: [[1, 0], [0, 0]] }, -1], [{ grid: [[0, 1], [1, 0]] }, 2]]),
  'path-with-minimum-effort': run('The cost of a way is its largest single climb. Dijkstra still works: always go on from the cell with the smallest cost, and the new cost is max(cost so far, this climb).', ['O(cells × log cells)', 'O(cells)'], { heights: [[1, 2, 2], [3, 8, 2], [5, 3, 5]] }, 2, (t, { heights: h }) => { const g = t.grid<string | number>('heights', h); t.say('Not the length counts, only the worst step.'); return gridWay(t, g, h.length, h[0].length, 0, (v, f, to) => Math.max(v, Math.abs(h[f[0]][f[1]] - h[to[0]][to[1]])), DIRS, 'effort'); }, [[{ heights: [[1, 2, 3], [3, 8, 4], [5, 3, 5]] }, 1]]),
  'cheapest-flight-within-k-stops': run('At most k stops means at most k + 1 flights. So do k + 1 rounds; in each round every way may get one flight longer. Use the prices of the round before, or a way could grow by two flights at once.', ['O(k × flights)', 'O(cities)'], { n: 4, flights: [[0, 1, 100], [1, 2, 100], [2, 0, 100], [1, 3, 600], [2, 3, 200]], src: 0, dst: 3, k: 1 }, 700, (t, { n, flights, src, dst, k }) => {
    const G = t.graph('flights', n, flights, true), d = Array(n).fill(Infinity);
    d[src] = 0; range(n).forEach((i) => G.tag(i, d[i])); G.keep('gold', dst).hot(src); t.let({ round: 0 }).say(`Without flying you are only in ${src}.`);
    for (let r = 1; r <= k + 1; r++) { const b = relax(G, flights, d, [...d]); t.let({ round: r }).say(`Round ${r}, up to ${r} flight${r > 1 ? 's' : ''}: ${b.length ? `cheaper ways to ${b.join(', ')}` : 'nothing gets cheaper'}.`); }
    t.say(d[dst] === Infinity ? 'Not reachable with so few stops.' : `The price for ${dst} is ${d[dst]}.`);
    return fin(d[dst]);
  }, [[{ n: 3, flights: [[0, 1, 100], [1, 2, 100], [0, 2, 500]], src: 0, dst: 2, k: 0 }, 500]]),
  'minimum-multiplications-to-reach-end': run(`${bfsIdea} A number is a node; multiplying by one of the factors (and taking % 100000) is an edge.`, ['O(100000 × factors)', 'O(100000)'], { arr: [2, 5, 7], start: 3, end: 30 }, 2, (t, { arr, start, end }) => {
    const seen = new Set([start]), tr = t.kids('numbers', start);
    let ring = [tr.root!], d = 0;
    t.let({ steps: 0, goal: end }).say(`Start with ${start}.`);
    if (start === end) return 0;
    while (ring.length && d < 60) {
      const next: typeof ring = []; d++;
      for (const n of ring) for (const f of arr) { const x = (Number(n.val) * f) % 100000; if (seen.has(x)) continue; seen.add(x); if (seen.size < 40) { const c = tr.grow(n, x, `×${f}`); next.push(c); if (x === end) { tr.ok(c).keep('ok', c); t.let({ steps: d }).say(`${n.val} × ${f} = ${x}: reached after ${d} steps.`); return d; } } else { const c = { ...n, val: x }; next.push(c); if (x === end) { t.let({ steps: d }).say(`Reached after ${d} steps.`); return d; } } }
      tr.hot(...next); t.let({ steps: d }).say(`${next.length} new numbers after ${d} step${d > 1 ? 's' : ''}.`); ring = next;
    }
    t.say('No new numbers: it cannot be reached.');
    return -1;
  }, [[{ arr: [3, 4, 65], start: 7, end: 66175 }, 4], [{ arr: [1], start: 2, end: 3 }, -1]]),
  'number-of-ways-to-arrive-at-destination': run(`${greedy} Count at the same time: a shorter way replaces the count, an equally short way adds to it.`, ['O(edges × log nodes)', 'O(nodes)'], { n: 7, roads: [[0, 6, 7], [0, 1, 2], [1, 2, 3], [1, 3, 3], [6, 3, 3], [3, 5, 1], [6, 5, 1], [2, 5, 1], [0, 4, 5], [4, 6, 2]] }, 4, (t, { n, roads }) => {
    const G = t.graph('roads', n, roads), adj = neighbours(n, roads), d = Array(n).fill(Infinity), ways = Array(n).fill(0), done = new Set<number>();
    d[0] = 0; ways[0] = 1; G.tag(0, '0 · 1 way').hot(0); t.say('Below each node: distance and number of shortest ways.');
    for (;;) {
      let u = -1;
      for (let i = 0; i < n; i++) if (!done.has(i) && d[i] < Infinity && (u < 0 || d[i] < d[u])) u = i;
      if (u < 0) break;
      done.add(u); const s: string[] = [];
      for (const [v, w] of adj[u]) { if (d[u] + w < d[v]) { d[v] = d[u] + w; ways[v] = ways[u]; G.edge('ok', u, v); s.push(`${v}: shorter`); } else if (d[u] + w === d[v]) { ways[v] = (ways[v] + ways[u]) % 1_000_000_007; G.edge('hot', u, v); s.push(`${v}: just as short, add ${ways[u]}`); } G.tag(v, `${d[v]} · ${ways[v]} way${ways[v] === 1 ? '' : 's'}`); }
      G.hot(u).keep('ok', u); t.say(`Finish ${u}.${s.length ? ` ${s.join('. ')}.` : ''}`);
    }
    return ways[n - 1];
  }),
  'bellman-ford-algorithm': run('Try every road, again and again. After round i all shortest ways with i roads are right, so n - 1 rounds are enough. If one more round still finds something shorter, there is a circle with a negative length. Works with negative roads too.', ['O(nodes × edges)', 'O(nodes)'], { n: 5, edges: [[0, 1, 5], [1, 2, -2], [0, 2, 6], [2, 3, 1], [3, 4, -3]], src: 0 }, [0, 5, 3, 4, 1], (t, { n, edges, src }) => {
    const G = t.graph('roads', n, edges, true), d = Array(n).fill(Infinity);
    d[src] = 0; range(n).forEach((i) => G.tag(i, d[i])); G.hot(src); t.say('Dijkstra would fail here: some roads are negative.');
    for (let r = 1; r <= n; r++) {
      const b = relax(G, [...edges].reverse(), d, d);
      if (!b.length) { t.let({ round: r }).say('Nothing got shorter: finished early.'); return d.map((x) => (x === Infinity ? 1e8 : x)); }
      if (r === n) break;
      t.let({ round: r }).say(`Round ${r}: shorter ways to ${b.join(', ')}.`);
    }
    t.say(`Round ${n} still found something shorter: a negative circle.`);
    return [-1];
  }, [[{ n: 2, edges: [[0, 1, -1], [1, 0, -1]], src: 0 }, [-1]]]),
  'floyd-warshall-algorithm': run('Allow one more stop at a time. With stop k allowed, the way i → j is the shorter of "as before" and "i → k → j". (-1 in the input: no road.)', ['O(n³)', 'O(1)'], { matrix: [[0, 3, -1, 7], [8, 0, 2, -1], [5, -1, 0, 1], [2, -1, -1, 0]] }, [[0, 3, 5, 6], [5, 0, 2, 3], [3, 6, 0, 1], [2, 5, 7, 0]], (t, { matrix }) => floyd(t, matrix.map((r) => r.map((x) => (x < 0 ? Infinity : x)))).v.map((r) => r.map(fin))),
  'find-the-city-with-the-smallest-number-of-neighbors': run('Find all distances between all cities (Floyd-Warshall), then count in each row how many are close enough. When equal, take the larger number.', ['O(n³)', 'O(n²)'], { n: 4, edges: [[0, 1, 3], [1, 2, 1], [1, 3, 4], [2, 3, 1]], distanceThreshold: 4 }, 3, (t, { n, edges, distanceThreshold }) => {
    t.graph('cities', n, edges);
    const m = range(n).map((i) => range(n).map((j) => (i === j ? 0 : Infinity)));
    edges.forEach(([u, v, w]) => { m[u][v] = w; m[v][u] = w; });
    const g = floyd(t, m);
    let best = -1, least = Infinity;
    g.v.forEach((r, i) => { const near = r.flatMap((x, j) => (i !== j && x <= distanceThreshold ? [[i, j]] : [])); if (near.length <= least) { least = near.length; best = i; } g.ok(...near); t.let({ best }).say(`City ${i} reaches ${near.length} cities within ${distanceThreshold}.`); });
    return best;
  }),
  'network-delay-time': run(`${greedy} The signal has reached everybody when it reached the farthest node.`, ['O(edges × log nodes)', 'O(nodes)'], { times: [[2, 1, 1], [2, 3, 1], [3, 4, 1]], n: 4, k: 2 }, 2, (t, { times, n, k }) => {
    const { d } = dijkstra(t, t.graph('network', range(n).map((i) => i + 1), times, true), n, neighbours(n, times.map(([u, v, w]) => [u - 1, v - 1, w]), true), k - 1, (x) => x + 1), m = Math.max(...d);
    t.say(m === Infinity ? 'Somebody never hears it: -1.' : `The last one hears it after ${m}.`);
    return fin(m);
  }, [[{ times: [[1, 2, 1]], n: 2, k: 2 }, -1]]),
  'swim-in-rising-water': run('A way is possible when the water is as high as its highest cell. So the cost of a way is its maximum: always go on from the lowest open cell.', ['O(n² log n)', 'O(n²)'], { grid: [[0, 1, 2], [8, 7, 3], [6, 5, 4]] }, 4, (t, { grid }) => { const g = t.grid<string | number>('height', grid); t.say('Wait until the water is high enough, then swim.'); return gridWay(t, g, grid.length, grid.length, grid[0][0], (v, _f, [r, c]) => Math.max(v, grid[r][c]), DIRS, 'water level'); }, [[{ grid: [[0, 2], [1, 3]] }, 3]]),
};

/* ---- disjoint sets ---- */
const teamIdea = 'Disjoint set: every group has one leader. Two nodes belong together when they have the same leader. To join two groups, one leader follows the other.';
class Teams {
  p: number[]; size: number[];
  constructor(n: number, private a?: { set(i: number, v: number): unknown }) { this.p = range(n); this.size = Array(n).fill(1); }
  find(x: number): number { while (this.p[x] !== x) { const g = this.p[this.p[x]]; if (g !== this.p[x]) this.a?.set(x, g); this.p[x] = g; x = g; } return x; }
  join(x: number, y: number) { let a = this.find(x), b = this.find(y); if (a === b) return false; if (this.size[a] < this.size[b]) [a, b] = [b, a]; this.p[b] = a; this.size[a] += this.size[b]; this.a?.set(b, a); return true; }
}
const teams = (t: Trace, n: number, name = 'leader') => { const a = t.arr<number>(name, range(n)); return new Teams(n, a); };
const sets: Runs = {
  'disjoint-set': run(`${teamIdea} The smaller group joins the larger one, and every search shortens the way to the leader.`, ['almost O(1) each', 'O(n)'], { n: 5, ops: ['unite 0 1', 'unite 2 3', 'find 0 1', 'unite 1 3', 'find 0 2', 'find 0 4'] }, [null, null, true, null, true, false], (t, { n, ops }) => {
    const a = t.arr<string>('operations', ops), G = t.graph('groups', n, []), T = teams(t, n);
    t.say('At the start everybody leads their own group.');
    return ops.map((op, i) => {
      const [name, x, y] = op.split(' '), u = Number(x), v = Number(y);
      a.at({ now: i }).hot(i); G.hot(u, v);
      if (name === 'unite') { const [p, q] = [T.find(u), T.find(v)]; if (T.join(u, v)) { G.link(u, v); t.say(`The leaders are ${p} and ${q}: different. Join them; the new leader is ${T.find(u)}.`); } else t.say('The same leader: they are together already.'); return null; }
      const yes = T.find(u) === T.find(v); t.say(`Leader of ${u}: ${T.find(u)}. Leader of ${v}: ${T.find(v)}. ${yes ? 'The same group.' : 'Different groups.'}`);
      return yes;
    });
  }),
  'find-the-mst-weight': run(`Kruskal: take the cheapest roads first, but skip a road whose two ends are connected already, it would only close a circle. ${teamIdea}`, ['O(edges × log edges)', 'O(nodes)'], { n: 5, edges: [[0, 1, 2], [0, 3, 6], [1, 2, 3], [1, 3, 8], [1, 4, 5], [2, 4, 7]] }, 16, (t, { n, edges }) => {
    const G = t.graph('roads', n, edges), T = teams(t, n);
    let sum = 0, c = 0;
    t.let({ weight: 0 }).say('Sort the roads by price.');
    for (const [u, v, w] of [...edges].sort((x, y) => x[2] - y[2])) { const y = T.join(u, v); G.hot(u, v); if (y) { sum += w; c++; G.keepEdge('ok', u, v); } else G.keepEdge('dim', u, v).edge('no', u, v); t.let({ weight: sum }).say(y ? `Road ${u}–${v} costs ${w} and connects two groups: take it.` : `Road ${u}–${v}: both ends have the same leader. Skip it.`); if (c === n - 1) break; }
    t.say(c === n - 1 ? `${c} roads connect all ${n} nodes for ${sum}.` : 'The roads do not connect everybody: -1.');
    return c === n - 1 ? sum : -1;
  }, [[{ n: 3, edges: [[0, 1, 1]] }, -1]]),
  'number-of-operations-to-make-network-connected': run(`Every cable inside a group that is not needed can be moved. To connect k groups you need k - 1 cables. ${teamIdea}`, ['O(cables)', 'O(computers)'], { n: 6, connections: [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3]] }, 2, (t, { n, connections }) => {
    const G = t.graph('network', n, connections), T = teams(t, n);
    let groups = n, extra = 0;
    t.let({ groups, 'spare cables': 0 }).say('Without cables there are as many groups as computers.');
    for (const [u, v] of connections) { const y = T.join(u, v); if (y) { groups--; G.keepEdge('ok', u, v); } else { extra++; G.keepEdge('gold', u, v); } G.hot(u, v); t.let({ groups, 'spare cables': extra }).say(y ? `${u}–${v} joins two groups.` : `${u}–${v}: connected already, this cable is spare.`); }
    const r = extra >= groups - 1 ? groups - 1 : -1;
    t.say(r < 0 ? `${groups - 1} cables are needed, only ${extra} are spare: -1.` : `${groups} groups need ${r} cables, and ${extra} are spare.`);
    return r;
  }, [[{ n: 6, connections: [[0, 1], [0, 2], [0, 3], [1, 2]] }, -1]]),
  'accounts-merge': run(`Two accounts belong to the same person if they share one address. Remember who had each address first and join the two accounts. ${teamIdea}`, ['O(addresses × log addresses)', 'O(addresses)'], { accounts: [['John', 'j1', 'j2'], ['John', 'j3'], ['John', 'j1', 'j4'], ['Mary', 'm1']] }, [['John', 'j1', 'j2', 'j4'], ['John', 'j3'], ['Mary', 'm1']], (t, { accounts }) => {
    const g = t.arr<string>('accounts', accounts.map((a) => a.join(' '))), T = teams(t, accounts.length), own = t.map<string>('address → account');
    t.say('The same name says nothing, only a shared address does.');
    accounts.forEach((a, i) => a.slice(1).forEach((m) => { g.at({ i }).hot(i); if (own.has(m)) { const o = own.get(m)!; own.ok(m); T.join(o, i); t.say(`${m} was in account ${o}: accounts ${o} and ${i} are one person.`); } else { own.set(m, i); t.say(`${m} belongs to account ${i}.`); } }));
    const by = new Map<number, string[]>();
    for (const [m, i] of own.v) by.set(T.find(i), [...(by.get(T.find(i)) ?? []), m]);
    const out = [...by].map(([i, l]) => [accounts[i][0], ...l.sort()]);
    t.say('Collect the addresses by leader and sort them.');
    return out;
  }),
  'number-of-islands-ii': run(`New land is a new island. Then look at its four neighbours: each one that is land and has another leader joins, and the count goes down. ${teamIdea}`, ['almost O(1) per cell', 'O(cells)'], { m: 3, n: 3, positions: [[0, 0], [0, 1], [1, 2], [2, 1], [1, 1]] }, [1, 1, 2, 3, 1], (t, { m, n, positions }) => {
    const g = t.table<string | number>('map', m, n, 0), T = new Teams(m * n), out = t.arr<number>('islands', []);
    let c = 0;
    t.say('Only water at the start.');
    for (const [r, k] of positions) {
      if (g.v[r][k] === 1) { out.push(c); t.say('Already land: nothing changes.'); continue; }
      let joined = 0;
      c++; g.set(r, k, 1).keep('ok', [r, k]);
      for (const [dr, dc] of DIRS) if (g.v[r + dr]?.[k + dc] === 1 && T.join(r * n + k, (r + dr) * n + k + dc)) { c--; joined++; g.ok([r + dr, k + dc]); }
      out.push(c); t.say(`Land at (${r}, ${k}): plus one island${joined ? `, but it connects to ${joined} neighbour group${joined > 1 ? 's' : ''}: minus ${joined}` : ''}. Now ${c}.`);
    }
    return out.v;
  }),
  'making-a-large-island': run('First give every island a number and its size. Then test each water cell: 1 plus the sizes of the different islands around it.', ['O(cells)', 'O(cells)'], { grid: [[1, 0, 1], [0, 0, 1], [1, 0, 0]] }, 4, (t, { grid }) => {
    const g = t.grid<string | number>('island numbers', grid), size = t.map<number>('island → size');
    let id = 1, best = 0;
    t.say('Numbers start at 2, because 0 and 1 are taken.');
    grid.forEach((row, r) => row.forEach((_, c) => { if (g.v[r][c] !== 1) return; const all = flood(g, r, c, (a, b) => g.v[a][b] === 1); id++; all.forEach(([a, b]) => { g.v[a][b] = id; }); size.set(id, all.length); best = Math.max(best, all.length); g.keep('win', ...all).hot(...all); t.say(`Island ${id} has ${all.length} cell${all.length > 1 ? 's' : ''}.`); }));
    t.let({ best });
    grid.forEach((row, r) => row.forEach((x, c) => { if (x) return; const ids = new Set(DIRS.map(([a, b]) => g.v[r + a]?.[c + b]).filter((k): k is number => typeof k === 'number' && k > 1)), s = 1 + [...ids].reduce((p, k) => p + size.get(k)!, 0); best = Math.max(best, s); ids.forEach((k) => size.hot(k)); g.hot([r, c]); t.let({ best }).say(ids.size ? `Fill (${r}, ${c}): it touches island ${[...ids].join(' and ')}. That makes ${s}.` : `Fill (${r}, ${c}): no neighbours, only 1.`); }));
    return best;
  }, [[{ grid: [[1, 1], [1, 1]] }, 4], [{ grid: [[1, 0], [0, 1]] }, 3]]),
  'most-stones-removed-with-same-row-or-column': run(`Stones in the same row or column are connected. From each group all but one can be removed. So the answer is stones - groups. ${teamIdea}`, ['O(n)', 'O(n)'], { stones: [[0, 0], [0, 1], [1, 0], [1, 2], [2, 1], [2, 2]] }, 5, (t, { stones }) => {
    const R = Math.max(...stones.map((s) => s[0])) + 1, C = Math.max(...stones.map((s) => s[1])) + 1, g = t.table<string>('board', R, C, ''), T = teams(t, stones.length, 'leader of stone'), row = new Map<number, number>(), col = new Map<number, number>();
    let groups = 0;
    stones.forEach(([r, c], i) => { g.v[r][c] = `●${i}`; }); t.let({ groups }).say('Join each stone with the first one in its row and in its column.');
    stones.forEach(([r, c], i) => { groups++; const a = row.get(r), b = col.get(c), j: number[] = []; if (a !== undefined && T.join(i, a)) { groups--; j.push(a); } if (b !== undefined && T.join(i, b)) { groups--; j.push(b); } if (a === undefined) row.set(r, i); if (b === undefined) col.set(c, i); g.hot([r, c]).ok(...j.map((k) => stones[k])).keep('win', [r, c]); t.let({ groups }).say(j.length ? `Stone ${i} joins stone ${j.join(' and ')}.` : `Stone ${i} is a new group.`); });
    t.let({ answer: stones.length - groups }).say(`${stones.length} stones - ${groups} group${groups > 1 ? 's' : ''} = ${stones.length - groups}`);
    return stones.length - groups;
  }, [[{ stones: [[0, 0]] }, 0], [{ stones: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]] }, 3]]),
};

/* ---- less asked ---- */
const low = (t: Trace, n: number, edges: number[][]) => {
  const G = t.graph('graph', n, edges), adj = neighbours(n, edges), tin = Array(n).fill(-1), lo = Array(n).fill(0), bridges: number[][] = [], cut = new Set<number>();
  let time = 0;
  t.say('Below a node: time of entry / earliest time it can get back to without using the edge it came by.');
  const go = (u: number, from: number) => {
    let kids = 0;
    tin[u] = lo[u] = ++time; G.hot(u).keep('win', u).tag(u, `${tin[u]} / ${lo[u]}`); t.say(`Enter ${u} at time ${tin[u]}.`);
    for (const [v] of adj[u]) {
      if (v === from) continue;
      if (tin[v] >= 0) { if (tin[v] < lo[u]) { lo[u] = tin[v]; G.tag(u, `${tin[u]} / ${lo[u]}`).edge('gold', u, v).hot(u); t.say(`${u} sees ${v}, which was entered earlier at time ${tin[v]}: a second way back.`); } continue; }
      kids++; go(v, u); lo[u] = Math.min(lo[u], lo[v]); G.tag(u, `${tin[u]} / ${lo[u]}`);
      const b = lo[v] > tin[u], c = from >= 0 && lo[v] >= tin[u];
      if (b) { bridges.push([Math.min(u, v), Math.max(u, v)]); G.keepEdge('no', u, v); }
      if (c) cut.add(u);
      G.hot(u); t.say(`Back in ${u}. ${v} can get back to time ${lo[v]}${b ? `, not even to ${u}: the edge ${u}–${v} is a bridge.` : c ? `, not above ${u}: without ${u} it is cut off.` : ': it has another way, so nothing breaks.'}`);
    }
    if (from < 0 && kids > 1) { cut.add(u); G.hot(u); t.say(`${u} is the start and has ${kids} separate branches: without it they are cut off.`); }
  };
  for (let i = 0; i < n; i++) if (tin[i] < 0) go(i, -1);
  if (cut.size) G.keep('gold', ...cut);
  return { bridges, cut };
};
const extra: Runs = {
  'kosarajus-algorithm': run('Finish times first: walk through the graph and write each node down when it is finished. Then turn all arrows around and start from the last one: each walk stays inside one strong part.', ['O(nodes + edges)', 'O(nodes)'], { n: 5, edges: [[0, 2], [2, 1], [1, 0], [0, 3], [3, 4]] }, 3, (t, { n, edges }) => {
    const G = t.graph('graph', n, edges, true), adj = neighbours(n, edges, true), st = t.stack<number>('finished'), seen = new Set<number>(), tone = ['ok', 'gold', 'win', 'no'] as const;
    t.say('In a strong part every node can reach every other node.');
    const go = (u: number) => { seen.add(u); G.hot(u).keep('dim', u); t.say(`Enter ${u}.`); for (const [v] of adj[u]) if (!seen.has(v)) go(v); st.push(u); G.hot(u); t.say(`${u} is finished: on the stack.`); };
    for (let i = 0; i < n; i++) if (!seen.has(i)) go(i);
    t.hide(G);
    const B = t.graph('all arrows turned around', n, edges.map(([u, v]) => [v, u]), true), back = neighbours(n, edges.map(([u, v]) => [v, u]), true);
    let c = 0;
    seen.clear(); t.let({ parts: 0 }).say('Turn all arrows around. A strong part stays strong, but the ways out of it are closed now.');
    while (st.size) { const s = st.pop(); if (seen.has(s)) continue; c++; const part = [s]; seen.add(s); for (let i = 0; i < part.length; i++) for (const [v] of back[part[i]]) if (!seen.has(v)) { seen.add(v); part.push(v); } B.keep(tone[(c - 1) % 4], ...part).hot(...part); t.let({ parts: c }).say(`From ${s} we reach ${part.join(', ')}: part number ${c}.`); }
    return c;
  }),
  'bridges-in-graph': run('A bridge is an edge without a second way around it. Note for each node how far back in time its part can get. If a child cannot get back to its parent another way, the edge is a bridge.', ['O(nodes + edges)', 'O(nodes)'], { n: 4, connections: [[0, 1], [1, 2], [2, 0], [1, 3]] }, [[1, 3]], (t, { n, connections }) => { const { bridges } = low(t, n, connections); t.say(`Bridges: ${bridges.map((b) => b.join('–')).join(', ') || 'none'}.`); return bridges; }, [[{ n: 2, connections: [[0, 1]] }, [[0, 1]]]]),
  'articulation-point-in-graph': run('The same notes as for bridges. A node is critical when one of its children cannot get above it without it. The start is critical when it has more than one branch.', ['O(nodes + edges)', 'O(nodes)'], { n: 5, edges: [[0, 1], [1, 4], [4, 2], [2, 3], [3, 4]] }, [1, 4], (t, { n, edges }) => { const r = [...low(t, n, edges).cut].sort((x, y) => x - y); t.say(`Critical nodes: ${r.join(', ') || 'none'}.`); return r.length ? r : [-1]; }, [[{ n: 3, edges: [[0, 1], [1, 2], [2, 0]] }, [-1]]]),
};

export default { ...traversal, ...gridRuns, ...order, ...shortest, ...sets, ...extra } satisfies Runs;
