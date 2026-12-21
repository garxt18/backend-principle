import { run, type Arr, type Runs, type TNode, type Trace, type Tree } from '../engine';

/** A heap shown twice: as the array it really is, and as the tree we imagine. */
class Heap {
  a: Arr<number>;
  private T: Tree;
  constructor(private t: Trace, name: string, start: number[] = [], private before = (x: number, y: number) => x < y) {
    this.a = t.arr<number>(name, start);
    this.T = t.tree([], `${name} as a tree`);
    this.draw();
  }
  get v() { return this.a.v; }
  private nodes: TNode[] = [];
  draw(n = this.v.length) {
    this.nodes = this.v.slice(0, n).map((x, i) => ({ id: i + 1, val: x, left: null, right: null, kids: null }));
    this.nodes.forEach((x, i) => { x.left = this.nodes[2 * i + 1] ?? null; x.right = this.nodes[2 * i + 2] ?? null; });
    this.T.root = this.nodes[0] ?? null;
  }
  mark(tone: 'hot' | 'ok' | 'no', ...i: number[]) { this.a[tone](...i); this.T[tone](...i.map((k) => this.nodes[k] ?? null)); return this; }
  private swap(i: number, j: number, n: number) { this.a.swap(i, j); this.draw(n); this.mark('hot', i, j); }
  up(i: number) {
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!this.before(this.v[i], this.v[p])) { this.mark('ok', i, p); this.t.say(`${this.v[i]} may stay below ${this.v[p]}: the order is right.`); return; }
      this.swap(i, p, this.v.length); this.t.say(`${this.v[p]} must be above ${this.v[i]}: swap with the parent (place (${i} - 1) ÷ 2 = ${p}).`); i = p;
    }
  }
  down(i: number, n = this.v.length) {
    for (;;) {
      let b = i;
      for (const k of [2 * i + 1, 2 * i + 2]) if (k < n && this.before(this.v[k], this.v[b])) b = k;
      if (b === i) { this.mark('ok', i); this.t.say(`${this.v[i]} is in order with its children.`); return; }
      this.swap(i, b, n); this.t.say(`${this.v[i]} is the better child: it moves up, ${this.v[b]} moves down.`); i = b;
    }
  }
  push(x: number, note = `Put ${x} at the end, then let it climb.`) { this.v.push(x); this.draw(); this.mark('hot', this.v.length - 1); this.t.say(note); this.up(this.v.length - 1); }
  pop(note = '') { const x = this.v[0], last = this.v.pop()!; if (this.v.length) this.v[0] = last; this.draw(); if (this.v.length) { this.mark('hot', 0); this.t.say(note || `Take ${x} from the top. The last element ${last} fills the hole and sinks.`); this.down(0); } else this.t.say(note || `Take ${x}. The heap is empty.`); return x; }
}
const more = (x: number, y: number) => x > y;
const treeInArray = 'A heap is a tree stored in an array: the children of place i are at 2i + 1 and 2i + 2. No pointers needed.';

const implement = (t: Trace, list: string[], max: boolean) => {
  const a = t.arr<string>('operations', list), h = new Heap(t, max ? 'max heap' : 'min heap', [], max ? more : undefined);
  t.say(treeInArray);
  return list.map((op, i) => {
    const [name, x] = op.split(' ');
    a.at({ now: i }).hot(i);
    if (name === 'insert') { h.push(Number(x)); return null; }
    if (name === 'size') { t.say(`${h.v.length} elements.`); return h.v.length; }
    if (!h.v.length) { t.say('The heap is empty.'); return -1; }
    if (name === 'peek') { h.mark('ok', 0); t.say(`The ${max ? 'largest' : 'smallest'} is always on top: ${h.v[0]}.`); return h.v[0]; }
    return h.pop();
  });
};
const buildHeap = (t: Trace, nums: number[], max: boolean, intro: string) => {
  const h = new Heap(t, 'heap', nums, max ? more : undefined);
  t.say(intro);
  for (let i = (nums.length >> 1) - 1; i >= 0; i--) { h.mark('hot', i); t.say(`Let ${h.v[i]} at place ${i} sink.`); h.down(i); }
  return h;
};
const basics: Runs = {
  'heapify-algorithm': run(`${treeInArray} One value changed: a better value climbs, a worse one sinks. Only one path is touched.`, ['O(log n)', 'O(1)'], { nums: [1, 4, 5, 5, 7, 6], index: 0, value: 6 }, [4, 5, 5, 6, 7, 6], (t, { nums, index, value }) => {
    const h = new Heap(t, 'min heap', nums), was = nums[index];
    t.say('A correct min heap.');
    h.v[index] = value; h.draw(); h.mark('hot', index); t.say(`Place ${index} changes from ${was} to ${value}.`);
    if (value < was) h.up(index); else h.down(index);
    return h.v;
  }, [[{ nums: [2, 4, 3, 6, 5], index: 3, value: 1 }, [1, 2, 3, 4, 5]]]),
  'build-heap-from-a-given-array': run('Leaves are fine already. Go backwards from the last parent and let each one sink. That is cheaper than inserting one by one, because most nodes are near the bottom.', ['O(n)', 'O(1)'], { nums: [6, 5, 2, 7, 1, 7] }, [1, 5, 2, 7, 6, 7], (t, { nums }) => buildHeap(t, nums, false, 'Start with the last node that has a child.').v),
  'implement-min-heap': run(`${treeInArray} Insert at the end and climb. Remove the top, put the last one there and let it sink.`, ['O(log n) each', 'O(n)'], { ops: ['insert 5', 'insert 3', 'insert 8', 'insert 1', 'peek', 'extract', 'size'] }, [null, null, null, null, 1, 1, 3], (t, i) => implement(t, i.ops, false)),
  'implement-max-heap': run(`${treeInArray} The same as a min heap with the comparison turned around.`, ['O(log n) each', 'O(n)'], { ops: ['insert 5', 'insert 9', 'insert 7', 'peek', 'extract', 'peek'] }, [null, null, null, 9, 9, 7], (t, i) => implement(t, i.ops, true)),
  'check-if-an-array-represents-a-min-heap': run('Every parent must be ≤ its children. Only the first half of the array has children.', ['O(n)', 'O(1)'], { nums: [10, 20, 30, 21, 15] }, false, (t, { nums }) => {
    const h = new Heap(t, 'nums', nums);
    t.say('Check parent after parent.');
    for (let i = 0; 2 * i + 1 < nums.length; i++) for (const k of [2 * i + 1, 2 * i + 2]) if (k < nums.length) {
      if (nums[k] < nums[i]) { h.mark('no', i, k); t.say(`${nums[k]} is smaller than its parent ${nums[i]}: not a min heap.`); return false; }
      h.mark('ok', i, k); t.say(`${nums[i]} ≤ ${nums[k]}: fine.`);
    }
    return true;
  }, [[{ nums: [10, 20, 30, 21, 23] }, true]]),
  'convert-min-heap-to-max-heap': run('The old order does not help. Forget it and build a max heap from the array as usual, from the last parent backwards.', ['O(n)', 'O(1)'], { nums: [10, 20, 30, 21, 23] }, [30, 23, 10, 21, 20], (t, { nums }) => buildHeap(t, nums, true, 'Now the larger value must be above.').v),
  'heap-sort': run('Build a max heap: the largest is on top. Swap it to the end, make the heap one smaller, let the new top sink. Repeat.', ['O(n log n)', 'O(1)'], { nums: [7, 4, 1, 5, 3] }, [1, 3, 4, 5, 7], (t, { nums }) => {
    const h = buildHeap(t, nums, true, 'First build a max heap.');
    for (let e = nums.length - 1; e > 0; e--) { h.a.swap(0, e).keep('ok', e); h.draw(e); t.say(`${h.v[e]} is the largest of the rest: it goes to place ${e}. The heap is one smaller.`); h.down(0, e); }
    h.a.keep('ok', 0); t.say('Sorted.');
    return h.v;
  }),
  'kth-largest-element-in-an-array': run('Keep only the k largest seen so far, in a min heap. The smallest of them is on top: that is the k-th largest.', ['O(n log k)', 'O(k)'], { nums: [3, 2, 1, 5, 6, 4], k: 2 }, 5, (t, { nums, k }) => {
    const a = t.arr('nums', nums), h = new Heap(t, `the ${k} largest`);
    t.let({ k }).say('A min heap, although we look for large numbers: we want to throw out the smallest.');
    nums.forEach((x, i) => { a.at({ i }).hot(i); if (h.v.length < k) h.push(x); else if (x > h.v[0]) { h.push(x); h.pop(`Now ${k + 1} are inside: throw out the smallest.`); } else t.say(`${x} is not larger than ${h.v[0]}: it cannot be among the ${k} largest.`); });
    h.mark('ok', 0); t.say(`The top ${h.v[0]} is the answer.`);
    return h.v[0];
  }, [[{ nums: [3, 2, 3, 1, 2, 4, 5, 5, 6], k: 4 }, 4]]),
};

const faqs: Runs = {
  'kth-largest-element-in-a-stream-of-running-integers': run('The same min heap of size k. After each new number the top is the k-th largest.', ['O(log k) each', 'O(k)'], { k: 3, nums: [4, 5, 8, 2], adds: [3, 5, 10, 9, 4] }, [4, 5, 5, 8, 8], (t, { k, nums, adds }) => {
    const h = new Heap(t, `the ${k} largest`), out = t.arr<number>('answers', []);
    t.say('First the numbers that are already there.');
    const add = (x: number) => { if (h.v.length < k) h.push(x, `Add ${x}.`); else if (x > h.v[0]) { h.push(x, `Add ${x}.`); h.pop('One too many: the smallest goes.'); } else t.say(`${x} is too small to matter.`); };
    nums.forEach(add); t.say('Now the stream.');
    adds.forEach((x) => { add(x); out.push(h.v[0]); h.mark('ok', 0); t.say(`The ${k}rd/th largest is ${h.v[0]}.`.replace('rd/th', k === 1 ? 'st' : k === 2 ? 'nd' : k === 3 ? 'rd' : 'th')); });
    return out.v;
  }),
  'sort-a-k-sorted-array': run('Every element is at most k places away. So the next smallest is always among the first k + 1: keep exactly those in a min heap.', ['O(n log k)', 'O(k)'], { nums: [6, 5, 3, 2, 8, 10, 9], k: 3 }, [2, 3, 5, 6, 8, 9, 10], (t, { nums, k }) => {
    const a = t.arr('nums', nums), h = new Heap(t, 'heap'), out = t.arr<number>('sorted', []);
    t.let({ k });
    nums.forEach((x, i) => { a.at({ i }).hot(i); h.push(x); if (h.v.length > k) { out.push(h.v[0]); h.pop(`${k + 1} are inside, so the smallest, ${h.v[0]}, is final.`); } });
    while (h.v.length) { out.push(h.v[0]); h.pop(`The array is over: take the rest out, ${h.v[0]} first.`); }
    return out.v;
  }),
  'replace-elements-by-their-rank': run('Sort a copy, number the different values from 1, and look every element up.', ['O(n log n)', 'O(n)'], { arr: [40, 10, 20, 30, 10] }, [4, 1, 2, 3, 1], (t, { arr }) => {
    const a = t.arr('arr', arr), m = t.map<number>('value → rank'), out = t.arr<number | string>('answer', arr.map(() => ''));
    t.say('Equal values get the same rank.');
    for (const x of [...new Set(arr)].sort((p, q) => p - q)) { m.set(x, m.size + 1); t.say(`The next larger value is ${x}: rank ${m.size}.`); }
    arr.forEach((x, i) => { a.at({ i }).hot(i); m.ok(x); out.set(i, m.get(x)!); t.say(`${x} has rank ${m.get(x)}.`); });
    return out.v;
  }),
  'task-scheduler': run('Always do the task with the most repeats left. After that it has to cool down: put it aside with the time when it may come back.', ['O(time)', 'O(26)'], { tasks: ['A', 'A', 'A', 'B', 'B', 'B'], n: 2 }, 8, (t, { tasks, n }) => {
    const left = t.map<string>('repeats left'), cool = t.queue<[string, number]>('cooling down', (c) => `${c[0]} until ${c[1]}`), out = t.arr<string>('time line', []);
    for (const x of tasks) left.set(x, (left.get(x) ?? 0) + 1);
    const rest = new Map(left.v);
    t.let({ cooldown: n }).say('The most frequent task decides, so it goes first.');
    let time = 0, open = tasks.length;
    while (open) {
      while (cool.size && cool.v[0][1] <= time) { const [x] = cool.shift(); rest.set(x, left.get(x)!); }
      const pick = [...rest].filter((r) => r[1] > 0).sort((p, q) => q[1] - p[1] || (p[0] < q[0] ? -1 : 1))[0];
      if (pick) { const x = pick[0]; left.set(x, left.get(x)! - 1); rest.delete(x); if (left.get(x)) cool.push([x, time + n + 1]); open--; out.push(x); t.say(`Time ${time}: ${x} has the most repeats left (${pick[1]}).`); } else { out.push('–'); t.say(`Time ${time}: everybody is cooling down. Wait.`); }
      time++;
    }
    return time;
  }, [[{ tasks: ['A', 'C', 'A', 'B', 'D', 'B'], n: 1 }, 6], [{ tasks: ['A', 'A'], n: 0 }, 2]]),
  'hand-of-straights': run('The smallest card has no choice: it must start a group. Take it and the next cards after it, then repeat.', ['O(n log n)', 'O(n)'], { hand: [1, 2, 3, 6, 2, 3, 4, 7, 8], groupSize: 3 }, true, (t, { hand, groupSize }) => {
    const s = [...hand].sort((x, y) => x - y), a = t.arr('sorted hand', s), text = t.text('groups'), used = s.map(() => false);
    if (hand.length % groupSize) { t.say(`${hand.length} cards cannot be divided into groups of ${groupSize}.`); return false; }
    t.let({ 'group size': groupSize }).say('Sort first.');
    for (let i = 0; i < s.length; i++) {
      if (used[i]) continue;
      const g: number[] = [];
      for (let k = 0; k < groupSize; k++) { const j = s.findIndex((x, q) => !used[q] && x === s[i] + k); if (j < 0) { a.no(i); t.say(`${s[i]} must start a group, but there is no ${s[i] + k}: false.`); return false; } used[j] = true; g.push(j); }
      text.push(g.map((j) => s[j]).join(' ')); a.ok(...g).keep('dim', ...g); t.say(`${s[i]} is the smallest card left: the group is ${g.map((j) => s[j]).join(', ')}.`);
    }
    return true;
  }, [[{ hand: [1, 2, 3, 4, 5], groupSize: 4 }, false], [{ hand: [1, 2, 4], groupSize: 3 }, false]]),
  'design-twitter': run('Every tweet has a time. For a news feed look at the last tweet of each followed person, take the newest, and put that person\'s next older tweet in: like merging sorted lists.', ['O(k) for a feed', 'O(tweets)'], { ops: ['post 1 5', 'feed 1', 'follow 1 2', 'post 2 6', 'feed 1', 'unfollow 1 2', 'feed 1'] }, [null, [5], null, null, [6, 5], null, [5]], (t, { ops }) => {
    const a = t.arr<string>('operations', ops), tweets = t.map<string, [number, number][]>('user → tweets (id @ time)', (l) => l.map((x) => `${x[0]} @ ${x[1]}`).join(', ')), follows = t.map<string, string[]>('user → follows', (l) => l.join(', ') || 'nobody');
    let time = 0;
    t.say('Two maps: who wrote what, and who follows whom.');
    return ops.map((op, i) => {
      const [name, u, x] = op.split(' ');
      a.at({ now: i }).hot(i);
      if (name === 'post') { tweets.set(u, [...(tweets.get(u) ?? []), [Number(x), ++time]]); t.say(`User ${u} writes tweet ${x} at time ${time}.`); return null; }
      if (name === 'follow') { follows.set(u, [...new Set([...(follows.get(u) ?? []), x])]); t.say(`User ${u} follows user ${x}.`); return null; }
      if (name === 'unfollow') { follows.set(u, (follows.get(u) ?? []).filter((y) => y !== x)); t.say(`User ${u} no longer follows ${x}.`); return null; }
      const ptr = new Map([u, ...(follows.get(u) ?? [])].map((p) => [p, (tweets.get(p) ?? []).length - 1])), feed: number[] = [];
      while (feed.length < 10) { let best = ''; for (const [p, k] of ptr) if (k >= 0 && (!best || tweets.get(p)![k][1] > tweets.get(best)![ptr.get(best)!][1])) best = p; if (!best) break; const tw = tweets.get(best)![ptr.get(best)!]; feed.push(tw[0]); ptr.set(best, ptr.get(best)! - 1); tweets.hot(best); t.let({ feed: feed.join(', ') }).say(`The newest one left is tweet ${tw[0]} of user ${best}.`); }
      return feed;
    });
  }),
  'minimum-cost-to-connect-sticks': run('A stick joined early is paid again in every later join. So always join the two shortest.', ['O(n log n)', 'O(n)'], { sticks: [1, 8, 3, 5] }, 30, (t, { sticks }) => {
    const h = new Heap(t, 'sticks', [...sticks].sort((x, y) => x - y));
    let cost = 0;
    t.let({ cost }).say('A min heap gives the two shortest at once.');
    while (h.v.length > 1) { const x = h.pop(), y = h.pop(); cost += x + y; t.let({ cost }); h.push(x + y, `Join ${x} and ${y}: pay ${x + y}. The new stick goes back into the heap.`); }
    t.say(`One stick is left. The total cost is ${cost}.`);
    return cost;
  }, [[{ sticks: [5] }, 0], [{ sticks: [2, 4, 3] }, 14]]),
  'maximum-sum-combination': run('Sort both, largest first. The best sum is (0, 0). After taking (i, j), only (i + 1, j) and (i, j + 1) can be next: keep the candidates in a heap.', ['O(n log n + k log k)', 'O(k)'], { a: [1, 4, 2, 3], b: [2, 5, 1, 6], k: 4 }, [10, 9, 9, 8], (t, { a, b, k }) => {
    const A = [...a].sort((x, y) => y - x), B = [...b].sort((x, y) => y - x), g = t.grid('sums', A.map((x) => B.map((y) => x + y)), { rows: A, cols: B }), out = t.arr<number>('answer', []);
    let c: [number, number, number][] = [[A[0] + B[0], 0, 0]];
    const seen = new Set(['0,0']);
    g.keep('win', [0, 0]); t.say('Rows and columns fall, so the top left is the largest.');
    while (out.v.length < k && c.length) {
      c.sort((x, y) => y[0] - x[0]);
      const [s, i, j] = c.shift()!;
      out.push(s); g.keep('ok', [i, j]);
      for (const [x, y] of [[i + 1, j], [i, j + 1]]) if (x < A.length && y < B.length && !seen.has(`${x},${y}`)) { seen.add(`${x},${y}`); c.push([A[x] + B[y], x, y]); g.keep('win', [x, y]); }
      g.ok([i, j]); t.say(`The best candidate is ${s}. Its neighbours below and to the right become candidates.`);
    }
    c = [];
    return out.v;
  }),
  'find-median-from-data-stream': run('Two heaps: the smaller half with its largest on top, the larger half with its smallest on top. The median is at the two tops.', ['O(log n) per number', 'O(n)'], { nums: [5, 15, 1, 3] }, [5, 10, 5, 4], (t, { nums }) => {
    const a = t.arr('stream', nums), lo = t.arr<number>('smaller half (largest first)', []), hi = t.arr<number>('larger half (smallest first)', []), out = t.arr<number>('medians', []);
    t.say('Both halves have the same size, or the smaller half has one more.');
    nums.forEach((x, i) => {
      a.at({ i }).hot(i);
      const low = !lo.v.length || x <= lo.v[0];
      if (low) { lo.v.push(x); lo.v.sort((p, q) => q - p); lo.hot(lo.v.indexOf(x)); } else { hi.v.push(x); hi.v.sort((p, q) => p - q); hi.hot(hi.v.indexOf(x)); }
      t.say(`${x} belongs to the ${low ? 'smaller' : 'larger'} half.`);
      if (lo.v.length > hi.v.length + 1) { const y = lo.v.shift()!; hi.v.unshift(y); hi.hot(0); t.say(`The smaller half is too big: its largest, ${y}, moves over.`); } else if (hi.v.length > lo.v.length) { const y = hi.v.shift()!; lo.v.unshift(y); lo.hot(0); t.say(`The larger half is too big: its smallest, ${y}, moves over.`); }
      const m = lo.v.length > hi.v.length ? lo.v[0] : (lo.v[0] + hi.v[0]) / 2;
      out.push(m); lo.ok(0); if (lo.v.length === hi.v.length) hi.ok(0); t.say(lo.v.length > hi.v.length ? `An odd count: the median is ${m}.` : `An even count: (${lo.v[0]} + ${hi.v[0]}) ÷ 2 = ${m}.`);
    });
    return out.v;
  }),
  'top-k-frequent-elements': run('Count first. A count can be at most n, so make one bucket per count and read the buckets from the back.', ['O(n)', 'O(n)'], { nums: [1, 1, 1, 2, 2, 3], k: 2 }, [1, 2], (t, { nums, k }) => {
    const a = t.arr('nums', nums), m = t.map<number>('how often');
    t.let({ k }).say('How often does each number appear?');
    nums.forEach((x, i) => { m.set(x, (m.get(x) ?? 0) + 1); a.at({ i }).hot(i); t.say(`${x} seen ${m.get(x)} times.`); });
    const b = t.arr<string>('buckets', Array(nums.length + 1).fill('')), box: number[][] = b.v.map(() => []);
    for (const [x, c] of m.v) { box[c].push(x); b.set(c, box[c].join(', ')); m.hot(x); t.say(`${x} appears ${c} times: bucket ${c}.`); }
    const out: number[] = [];
    for (let c = nums.length; c > 0 && out.length < k; c--) { if (!box[c].length) continue; out.push(...box[c]); b.at({ c }).ok(c); t.let({ answer: out.join(', ') }).say(`Read from the back: bucket ${c}.`); }
    return out.slice(0, k);
  }),
  'last-stone-weight': run('You always need the two heaviest stones: a max heap has them on top.', ['O(n log n)', 'O(n)'], { stones: [2, 7, 4, 1, 8, 1] }, 1, (t, { stones }) => {
    const h = buildHeap(t, stones, true, 'Build a max heap.');
    while (h.v.length > 1) { const x = h.pop(), y = h.pop(); if (x !== y) h.push(x - y, `${x} smashes ${y}: ${x - y} is left and goes back.`); else t.say(`${x} and ${y} destroy each other.`); }
    t.say(h.v.length ? `One stone is left: ${h.v[0]}.` : 'Nothing is left: 0.');
    return h.v[0] ?? 0;
  }, [[{ stones: [2, 2] }, 0]]),
  'k-closest-points-to-origin': run('Compare squared distances, no root needed. Keep the k best in a max heap: the worst of them is on top and is thrown out when a closer one comes.', ['O(n log k)', 'O(k)'], { points: [[3, 3], [5, -1], [-2, 4], [1, 1]], k: 2 }, [[1, 1], [3, 3]], (t, { points, k }) => {
    const g = t.grid<string | number>('points', points.map(([x, y]) => [x, y, x * x + y * y]), { cols: ['x', 'y', 'x² + y²'] }), h = new Heap(t, `the ${k} closest (squared distance)`, [], more), keep: number[] = [];
    t.say('The square root would not change the order.');
    points.forEach(([x, y], i) => {
      const d = x * x + y * y;
      g.hot([i, 0], [i, 1], [i, 2]);
      if (h.v.length < k || d < h.v[0]) { h.push(d, `(${x}, ${y}) with ${d} goes in.`); keep.push(i); if (h.v.length > k) { const w = h.pop('One too many: throw out the farthest.'); keep.splice(keep.findIndex((q) => points[q][0] ** 2 + points[q][1] ** 2 === w), 1); } } else t.say(`${d} is not closer than the worst one, ${h.v[0]}: skip it.`);
      g.wipe().keep('ok', ...keep.flatMap((q) => [[q, 0], [q, 1], [q, 2]]));
    });
    return keep.map((i) => points[i]).sort((p, q) => p[0] ** 2 + p[1] ** 2 - q[0] ** 2 - q[1] ** 2);
  }),
};

/* ---- tries ---- */
interface Count { prefix: number; end: number }
class Trie {
  T: Tree;
  info = new Map<number, Count>();
  constructor(public t: Trace, private counts = false) { this.T = t.kids('trie', '·'); this.info.set(this.T.root!.id, { prefix: 0, end: 0 }); }
  kid(n: TNode, c: string) { return n.kids!.find((k) => k?.val === c) ?? null; }
  tag(n: TNode) { const i = this.info.get(n.id)!; this.T.tag(n, this.counts ? `${i.prefix} / ${i.end}` : i.end ? '★' : ''); this.T.keep(i.end ? 'gold' : null, n); }
  insert(w: string, note = true) {
    let n = this.T.root!, made = 0;
    const path: TNode[] = [];
    for (const c of w) { let k = this.kid(n, c); if (!k) { k = this.T.grow(n, c); this.info.set(k.id, { prefix: 0, end: 0 }); made++; } this.info.get(k.id)!.prefix++; this.tag(k); path.push(k); n = k; }
    this.info.get(n.id)!.end++; this.tag(n); this.T.hot(...path);
    if (note) this.t.say(`Insert "${w}": ${made ? `${w.length - made ? `${w.length - made} letters are shared, ` : ''}${made} new node${made > 1 ? 's' : ''}` : 'every letter exists already'}. Mark the last node as the end of a word.`);
    return n;
  }
  /** The node where the word ends, or null. */
  find(w: string) { let n: TNode | null = this.T.root; const path: TNode[] = []; for (const c of w) { n = this.kid(n!, c); if (!n) break; path.push(n); } this.T.hot(...path); return n; }
}
const bit = (x: number, p: number) => String((x >> p) & 1);
const word = (x: number, w: number) => x.toString(2).padStart(w, '0');
const bestXor = (T: Trie, x: number, w: number) => {
  let n = T.T.root!, r = 0;
  const path: TNode[] = [];
  for (let p = w - 1; p >= 0; p--) { const want = bit(x, p) === '1' ? '0' : '1', k = T.kid(n, want); if (k) r |= 1 << p; n = k ?? T.kid(n, bit(x, p))!; path.push(n); }
  T.T.ok(...path);
  return r;
};
const xorIdea = 'Write the numbers as bits into a trie. For a number, walk down and always take the opposite bit if it exists: that gives a 1 at this place, and higher places count more than all lower ones together.';
const tries: Runs = {
  'trie-implementation-and-operations': run('Words with the same beginning share the same path. A word is not stored in a node; the path to the node is the word, and a mark says "a word ends here".', ['O(length) each', 'O(total letters)'], { ops: ['insert apple', 'search apple', 'search app', 'startsWith app', 'insert app', 'search app'] }, [null, true, false, true, null, true], (t, { ops }) => {
    const a = t.arr<string>('operations', ops), T = new Trie(t);
    t.say('A star marks the end of a word.');
    return ops.map((op, i) => {
      const [name, w] = op.split(' ');
      a.at({ now: i }).hot(i);
      if (name === 'insert') { T.insert(w); return null; }
      const n = T.find(w), yes = !!n && (name === 'startsWith' || T.info.get(n.id)!.end > 0);
      t.say(!n ? `The path "${w}" breaks off: false.` : name === 'startsWith' ? `The path "${w}" exists: true.` : yes ? `The path exists and a word ends here: true.` : `The path exists, but no word ends here: false.`);
      return yes;
    });
  }),
  'trie-implementation-and-advanced-operations': run('Give every node two counters: how many words pass through, how many end here. Then counting is just reading, and erasing is counting down.', ['O(length) each', 'O(total letters)'], { ops: ['insert apple', 'insert apple', 'insert apps', 'countWordsEqualTo apple', 'countWordsStartingWith app', 'erase apple', 'countWordsEqualTo apple', 'countWordsStartingWith app'] }, [null, null, null, 2, 3, null, 1, 2], (t, { ops }) => {
    const a = t.arr<string>('operations', ops), T = new Trie(t, true);
    t.say('The two numbers below a node: words passing / words ending.');
    return ops.map((op, i) => {
      const [name, w] = op.split(' ');
      a.at({ now: i }).hot(i);
      if (name === 'insert') { T.insert(w); return null; }
      const n = T.find(w), c = n && T.info.get(n.id)!;
      if (name === 'erase') { if (c?.end) { let k = T.T.root!; for (const x of w) { k = T.kid(k, x)!; T.info.get(k.id)!.prefix--; T.tag(k); } c.end--; T.tag(n!); } t.say(`Count down along the path of "${w}".`); return null; }
      const r = c ? (name === 'countWordsEqualTo' ? c.end : c.prefix) : 0;
      t.say(`Read the ${name === 'countWordsEqualTo' ? 'second' : 'first'} number at the end of "${w}": ${r}.`);
      return r;
    });
  }),
  'longest-word-with-all-prefixes': run('Insert everything. A word counts only if a word ends at every node of its path.', ['O(total letters)', 'O(total letters)'], { words: ['k', 'ki', 'kir', 'kira', 'kiran', 'ga'] }, 'kiran', (t, { words }) => {
    const T = new Trie(t);
    t.say('Stars mark the ends of words.');
    words.forEach((w) => T.insert(w));
    let best = '';
    for (const w of words) {
      let n = T.T.root!, ok = true;
      const path: TNode[] = [];
      for (const c of w) { n = T.kid(n, c)!; path.push(n); if (!T.info.get(n.id)!.end) { ok = false; break; } }
      const better = ok && (w.length > best.length || (w.length === best.length && w < best));
      if (better) best = w;
      if (ok) T.T.ok(...path); else T.T.hot(...path).no(n);
      t.let({ best }).say(ok ? `"${w}": a star at every step.${better ? ' The longest so far.' : ''}` : `"${w}": no star at "${n.val}", so a prefix is missing.`);
    }
    return best;
  }, [[{ words: ['a', 'banana', 'app', 'appl', 'ap', 'apply', 'apple'] }, 'apple'], [{ words: ['abc', 'bc'] }, '']]),
  'number-of-distinct-substrings-in-a-string': run('Insert every suffix. Each node stands for one different substring, because equal ones share the path. Count the new nodes.', ['O(n²)', 'O(n²)'], { s: 'ababa' }, 9, (t, { s }) => {
    const a = t.chars('s', s), T = new Trie(t);
    t.let({ nodes: 0 }).say('Every substring is the beginning of some suffix.');
    for (let i = 0; i < s.length; i++) { const was = T.info.size; let n = T.T.root!; const path: TNode[] = []; for (const c of s.slice(i)) { let k = T.kid(n, c); if (!k) { k = T.T.grow(n, c); T.info.set(k.id, { prefix: 0, end: 0 }); T.T.ok(k); } path.push(k); n = k; } a.win(i, s.length - 1); t.let({ nodes: T.info.size - 1 }).say(`Suffix "${s.slice(i)}" adds ${T.info.size - was} new node${T.info.size - was === 1 ? '' : 's'}.`); }
    return T.info.size - 1;
  }, [[{ s: 'aaa' }, 3]]),
  'maximum-xor-of-two-numbers-in-an-array': run(xorIdea, ['O(n × bits)', 'O(n × bits)'], { nums: [3, 10, 5, 25, 2, 8] }, 28, (t, { nums }) => {
    const a = t.arr('nums', nums), T = new Trie(t), w = Math.max(1, ...nums.map((x) => x.toString(2).length));
    let best = 0;
    t.let({ best }).say(`${w} bits are enough.`);
    nums.forEach((x, i) => { a.at({ i }).hot(i); T.insert(word(x, w), false); const r = bestXor(T, x, w); best = Math.max(best, r); t.let({ best }).say(`${x} = ${word(x, w)}. Going against its bits leads to a partner with xor ${r}.`); });
    return best;
  }, [[{ nums: [1] }, 0]]),
  'maximum-xor-with-an-element-from-an-array': run(`${xorIdea} The extra limit is handled by order: sort the questions by their limit and insert numbers only up to it.`, ['O((n + q) × bits)', 'O(n × bits)'], { nums: [0, 1, 2, 3, 4], queries: [[3, 1], [1, 3], [5, 6]] }, [3, 3, 7], (t, { nums, queries }) => {
    const s = [...nums].sort((x, y) => x - y), a = t.arr('sorted nums', s), T = new Trie(t), w = Math.max(1, ...nums.map((x) => x.toString(2).length), ...queries.map((q) => q[0].toString(2).length)), out = queries.map(() => -1);
    let i = 0;
    t.say('Answer the question with the smallest limit first.');
    for (const q of queries.map((_, k) => k).sort((x, y) => queries[x][1] - queries[y][1])) {
      const [x, m] = queries[q];
      while (i < s.length && s[i] <= m) { a.at({ i }).hot(i).keep('ok', i); T.insert(word(s[i], w), false); t.say(`${s[i]} ≤ ${m}: insert ${word(s[i], w)}.`); i++; }
      if (i) out[q] = bestXor(T, x, w);
      t.let({ x, limit: m }).say(i ? `Best partner for ${x} (${word(x, w)}): xor ${out[q]}.` : `No number is ≤ ${m}: -1.`);
    }
    return out;
  }, [[{ nums: [5, 2, 4, 6, 6, 3], queries: [[12, 4], [8, 1], [6, 3]] }, [15, -1, 5]]]),
  'design-add-and-search-words-data-structure': run('A trie finds normal letters at once. For a dot, try all children: it is enough if one of them leads to the end.', ['O(length), with dots O(26^dots)', 'O(total letters)'], { ops: ['add bad', 'add dad', 'add mad', 'search pad', 'search bad', 'search .ad', 'search b..'] }, [null, null, null, false, true, true, true], (t, { ops }) => {
    const a = t.arr<string>('operations', ops), T = new Trie(t);
    t.say('"." stands for any letter.');
    return ops.map((op, i) => {
      const [name, w] = op.split(' ');
      a.at({ now: i }).hot(i);
      if (name === 'add') { T.insert(w); return null; }
      const seen: TNode[] = [];
      const go = (n: TNode, k: number): boolean => { if (k === w.length) return T.info.get(n.id)!.end > 0; return n.kids!.some((c) => c && (w[k] === '.' || c.val === w[k]) && (seen.push(c), go(c, k + 1))); };
      const yes = go(T.T.root!, 0);
      T.T.hot(...seen); t.say(`"${w}": ${seen.length} node${seen.length === 1 ? '' : 's'} visited. ${yes ? 'A word ends there: true.' : 'No path leads to a word: false.'}`);
      return yes;
    });
  }),
  'word-search-ii': run('Searching each word alone repeats the same steps. Put all words into a trie and walk on the board and in the trie at the same time: stop as soon as no word begins like this.', ['O(cells × 4 × 3^(length - 1))', 'O(total letters)'], { board: ['oaan', 'etae', 'ihkr', 'iflv'], words: ['oath', 'pea', 'eat', 'rain'] }, ['eat', 'oath'], (t, { board, words }) => {
    const g = t.grid('board', board.map((r) => [...r])), T = new Trie(t), out = new Set<string>(), text = t.text('found');
    words.forEach((w) => T.insert(w));
    const on = new Set<string>();
    const go = (r: number, c: number, n: TNode, s: string) => {
      const ch = board[r]?.[c], k = ch && !on.has(`${r},${c}`) ? T.kid(n, ch) : null;
      if (!k) return;
      const w = s + ch;
      on.add(`${r},${c}`); g.keep('win', [r, c]).hot([r, c]); T.T.hot(k);
      if (T.info.get(k.id)!.end && !out.has(w)) { out.add(w); text.push(w); g.ok([r, c]); T.T.ok(k); t.say(`"${w}" is a word: found.`); } else t.say(`"${w}" is the beginning of a word: go on.`);
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) go(r + dr, c + dc, k, w);
      on.delete(`${r},${c}`); g.keep(null, [r, c]);
    };
    board.forEach((row, r) => [...row].forEach((_, c) => go(r, c, T.T.root!, '')));
    t.say('Every cell was a start once.');
    return [...out].sort();
  }),
};

export default { ...basics, ...faqs, ...tries } satisfies Runs;
