import { List, run, type Cell, type LNode, type Runs, type Trace } from '../engine';

const out = (h: LNode | null) => List.values(h);
/** Shows the finished list in order. */
const done = (t: Trace, L: List, h: LNode | null, note: string) => { L.off().tidy(h).keep('ok', ...List.walk(h)); t.say(note); return out(h); };

/* ---- singly linked: the basics ---- */
const single: Runs = {
  'traversal-in-linked-list': run('A list has no index. You only know the head, and every node only knows the next one. So walk: cur = cur.next, until cur is null.', ['O(n)', 'O(1)'], { list: [5, 8, 2, 9] }, [5, 8, 2, 9], (t, { list }) => {
    const L = t.list(), seen = t.arr<Cell>('visited', []);
    let cur = L.from(list);
    L.at({ cur }); t.say('Start at the head.');
    while (cur) { L.at({ cur }).hot(cur); seen.push(cur.val); t.say(`Read ${cur.val}, then follow the arrow.`); L.keep('ok', cur); cur = cur.next; }
    L.at({ cur }); t.say('cur is null: the end of the list.');
    return seen.v;
  }),
  'deletion-of-the-head-of-ll': run('Move the head pointer to the second node. Nobody points at the old head any more, so it is gone.', ['O(1)', 'O(1)'], { list: [5, 8, 2] }, [8, 2], (t, { list }) => {
    const L = t.list();
    let head = L.from(list);
    L.at({ head }); t.say('The head is the only way into the list.');
    if (!head) return [];
    const old = head;
    head = head.next; L.at({ head }).no(old); t.say('Let head point at the next node.');
    old.next = null;
    return done(t, L, head, 'The old node cannot be reached any more: deleted.');
  }, [[{ list: [1] }, []]]),
  'deletion-of-the-tail-of-ll': run('The tail can only be cut off from the node before it. So stop at the second last node.', ['O(n)', 'O(1)'], { list: [5, 8, 2, 9] }, [5, 8, 2], (t, { list }) => {
    const L = t.list(), head = L.from(list);
    if (!head?.next) { t.say('Zero or one node: the list is empty afterwards.'); return []; }
    let cur = head;
    L.at({ head, cur }); t.say('Look two steps ahead: cur.next.next must not be null.');
    while (cur.next!.next) { cur = cur.next!; L.at({ cur }).hot(cur); t.say(`${cur.val} ${cur.next!.next ? 'is not the second last yet.' : 'is the second last node.'}`); }
    L.no(cur.next); cur.next = null; t.say('Set cur.next to null: the tail is cut off.');
    return done(t, L, head, 'Done.');
  }, [[{ list: [1] }, []]]),
  'deletion-of-the-kth-element-of-ll': run('Walk to the node before the k-th one and let it jump over: prev.next = prev.next.next.', ['O(k)', 'O(1)'], { list: [5, 8, 2, 9], k: 3 }, [5, 8, 9], (t, { list, k }) => {
    const L = t.list(), head = L.from(list);
    t.let({ k });
    if (!head || k < 1 || k > list.length) { t.say('There is no such node.'); return out(head); }
    if (k === 1) { L.no(head); t.say('The head itself: just move head on.'); return done(t, L, head.next, 'Done.'); }
    let prev = head;
    L.at({ head, prev }); t.say(`Stop one node before number ${k}.`);
    for (let i = 1; i < k - 1; i++) { prev = prev.next!; L.at({ prev }).hot(prev); t.say(`Node ${i + 1}.`); }
    const dead = prev.next!;
    L.no(dead); t.say(`${dead.val} is number ${k}.`);
    prev.next = dead.next; L.no(dead); t.say(`${prev.val} now points past it.`);
    return done(t, L, head, 'Done.');
  }, [[{ list: [1, 2], k: 1 }, [2]]]),
  'delete-the-element-with-value-x': run('Look for the value, but always from one node before it, because that node has to change its arrow.', ['O(n)', 'O(1)'], { list: [5, 8, 2, 9], x: 2 }, [5, 8, 9], (t, { list, x }) => {
    const L = t.list(), head = L.from(list);
    t.let({ x });
    if (head?.val === x) { L.no(head); t.say('It is the head: move head on.'); return done(t, L, head.next, 'Done.'); }
    let prev = head;
    L.at({ head, prev }); t.say(`Is the next node ${x}?`);
    while (prev?.next && prev.next.val !== x) { prev = prev.next; L.at({ prev }).hot(prev); t.say(`Not yet. Move to ${prev.val}.`); }
    if (!prev?.next) { t.say(`${x} is not in the list.`); return out(head); }
    L.no(prev.next); t.say('Found it: the next node must go.');
    prev.next = prev.next.next;
    return done(t, L, head, `${prev.val} jumps over it.`);
  }, [[{ list: [5], x: 7 }, [5]], [{ list: [5, 6], x: 5 }, [6]]]),
  'insertion-at-the-head-of-ll': run('The new node points at the old head, then head points at the new node. No walking at all.', ['O(1)', 'O(1)'], { list: [8, 2, 9], x: 5 }, [5, 8, 2, 9], (t, { list, x }) => {
    const L = t.list(), head = L.from(list), n = L.add(x, 1, 0);
    L.at({ head, new: n }).hot(n); t.say('Create the new node.');
    n.next = head; L.hot(n); t.say('First connect it to the old head. (The other way round you would lose the list.)');
    L.at({ head: n }); t.say('Now head can move.');
    return done(t, L, n, 'Done, without a single step through the list.');
  }, [[{ list: [], x: 1 }, [1]]]),
  'insertion-at-the-tail-of-ll': run('Walk to the last node, the one whose next is null, and hang the new node there.', ['O(n)', 'O(1)'], { list: [5, 8, 2], x: 9 }, [5, 8, 2, 9], (t, { list, x }) => {
    const L = t.list(), head = L.from(list), n = L.add(x, 1, Math.max(0, list.length - 1));
    if (!head) { t.say('An empty list: the new node is the head.'); return [x]; }
    let cur = head;
    L.at({ head, cur }).hot(n); t.say('Look for the node without a next.');
    while (cur.next) { cur = cur.next; L.at({ cur }).hot(cur); t.say(`${cur.val} ${cur.next ? 'has a next: go on.' : 'is the last one.'}`); }
    cur.next = n; L.hot(n); t.say('Connect it.');
    return done(t, L, head, 'Done.');
  }),
  'insertion-at-the-kth-position-of-ll': run('Stop at node k - 1. The new node first takes over its arrow, then the arrow turns to the new node. The order matters.', ['O(k)', 'O(1)'], { list: [5, 8, 9], x: 2, k: 3 }, [5, 8, 2, 9], (t, { list, x, k }) => {
    const L = t.list(), head = L.from(list), n = L.add(x, 1, Math.max(0, k - 2));
    t.let({ k });
    if (k === 1 || !head) { n.next = head; L.hot(n); t.say('Position 1 is the head.'); return done(t, L, n, 'Done.'); }
    let cur = head;
    L.at({ head, cur }).hot(n); t.say(`Stop at node ${k - 1}.`);
    for (let i = 1; i < k - 1 && cur.next; i++) { cur = cur.next; L.at({ cur }).hot(cur); t.say(`Node ${i + 1}.`); }
    n.next = cur.next; L.hot(n); t.say('new.next = cur.next, so the rest of the list is safe.');
    cur.next = n; L.hot(n); t.say('cur.next = new.');
    return done(t, L, head, 'Done.');
  }, [[{ list: [], x: 1, k: 1 }, [1]]]),
  'insertion-before-the-value-x-in-ll': run('To insert before x you need the node in front of x. So look at cur.next instead of cur.', ['O(n)', 'O(1)'], { list: [5, 8, 9], x: 9, value: 2 }, [5, 8, 2, 9], (t, { list, x, value }) => {
    const L = t.list(), head = L.from(list), at = list.indexOf(x), n = L.add(value, 1, Math.max(0, at - 1));
    if (!head || at < 0) { L.keep('dim', n); t.say(`${x} is not in the list, so nothing changes.`); return out(head); }
    if (at === 0) { n.next = head; L.hot(n); t.say(`${x} is the head: the new node becomes the head.`); return done(t, L, n, 'Done.'); }
    let cur = head;
    L.at({ head, cur }).hot(n); t.say(`Stop when the next node is ${x}.`);
    while (cur.next!.val !== x) { cur = cur.next!; L.at({ cur }).hot(cur); t.say(`Is the node after ${cur.val} the ${x}?`); }
    n.next = cur.next; t.say('The new node takes over the arrow.');
    cur.next = n; L.hot(n); t.say(`${cur.val} points at the new node.`);
    return done(t, L, head, 'Done.');
  }, [[{ list: [9], x: 9, value: 2 }, [2, 9]], [{ list: [9], x: 7, value: 2 }, [9]]]),
  'find-the-length-of-the-linked-list': run('Nobody wrote the length down. Count while you walk.', ['O(n)', 'O(1)'], { list: [5, 8, 2, 9] }, 4, (t, { list }) => {
    const L = t.list();
    let cur = L.from(list), n = 0;
    L.at({ cur }); t.let({ length: 0 }).say('Start with 0.');
    while (cur) { n++; L.hot(cur).keep('ok', cur); t.let({ length: n }).say(`${cur.val} is node number ${n}.`); cur = cur.next; L.at({ cur }); }
    return n;
  }, [[{ list: [] }, 0]]),
  'search-in-linked-list': run('There is no jumping to the middle. Compare node by node.', ['O(n)', 'O(1)'], { list: [5, 8, 2, 9], x: 2 }, true, (t, { list, x }) => {
    const L = t.list();
    let cur = L.from(list);
    L.at({ cur }); t.let({ x }).say('Start at the head.');
    while (cur) {
      L.at({ cur });
      if (cur.val === x) { L.ok(cur); t.say(`Found ${x}.`); return true; }
      L.no(cur).keep('dim', cur); t.say(`${cur.val} is not ${x}.`); cur = cur.next;
    }
    L.at({ cur }); t.say('The end: not found.');
    return false;
  }, [[{ list: [1], x: 2 }, false]]),
};

/* ---- doubly linked: every change needs two arrows per side ---- */
const dbl = 'Every node knows both neighbours. So every change has two sides: a next arrow and a prev arrow.';
const cut = (n: LNode) => { if (n.prev) n.prev.next = n.next; if (n.next) n.next.prev = n.prev; };
const dll = (idea: string, play: (t: Trace, L: List, head: LNode, input: { list: number[]; k: number; x: number }) => Cell[], input: Record<string, number | number[]>, want: number[], cost = 'O(1)') =>
  run(`${dbl} ${idea}`, [cost, 'O(1)'], input as { list: number[]; k: number; x: number }, want, (t, i) => {
    const L = t.list('list', { double: true }), head = L.from(i.list);
    if (!head) { t.say('The list is empty.'); return []; }
    L.at({ head });
    return play(t, L, head, i);
  });
const reach = (t: Trace, L: List, head: LNode, k: number) => {
  let cur = head;
  L.at({ cur }); t.say(`Walk to node ${k}.`);
  for (let i = 1; i < k && cur.next; i++) { cur = cur.next; L.at({ cur }).hot(cur); t.say(`Node ${i + 1}: ${cur.val}.`); }
  return cur;
};
const putBefore = (t: Trace, L: List, head: LNode, at: LNode, x: number) => {
  const n = L.add(x, 1, Math.max(0, at.col - 1)), before = at.prev;
  L.hot(n); t.say('Create the new node.');
  n.next = at; n.prev = before; L.hot(n); t.say('The new node learns its two neighbours.');
  at.prev = n; if (before) before.next = n;
  L.hot(n); t.say('Both neighbours learn about the new node.');
  return done(t, L, before ? head : n, 'Four arrows, and the list is whole again.');
};
const doubly: Runs = {
  'convert-array-to-dll': run(`${dbl} Remember the last node, so each new one can be connected in both directions.`, ['O(n)', 'O(n) for the list'], { list: [4, 7, 1] }, [4, 7, 1], (t, { list }) => {
    const L = t.list('list', { double: true }), a = t.arr('array', list);
    let head: LNode | null = null, prev: LNode | null = null;
    t.say('One node for each element.');
    list.forEach((x, i) => {
      const n = L.add(x);
      a.at({ i }).hot(i);
      if (prev) { prev.next = n; n.prev = prev; } else head = n;
      L.at({ head, prev: n }).hot(n); t.say(prev ? `${prev.val}.next = ${x} and ${x}.prev = ${prev.val}.` : `${x} is the head.`);
      prev = n;
    });
    return out(head);
  }),
  'delete-tail-of-dll': dll('The tail knows the node before it, so you do not have to stop early as in a single list.', (t, L, head) => {
    let cur = head;
    L.at({ cur }); t.say('Walk to the last node.');
    while (cur.next) { cur = cur.next; L.at({ cur }).hot(cur); t.say(`Now at ${cur.val}.`); }
    L.no(cur); if (cur.prev) cur.prev.next = null; t.say('The node before it sets next to null.');
    return done(t, L, cur === head ? null : head, 'Done.');
  }, { list: [4, 7, 1] }, [4, 7], 'O(n)'),
  'delete-kth-element-of-dll': dll('Walk to the node itself and connect its two neighbours with each other.', (t, L, head, { k }) => {
    const n = reach(t, L, head, k);
    L.no(n); t.say(`${n.val} must go. Its neighbours take each other by the hand.`);
    cut(n);
    return done(t, L, n === head ? head.next : head, 'Two arrows changed, done.');
  }, { list: [4, 7, 1, 9], k: 2 }, [4, 1, 9], 'O(k)'),
  'removing-given-node-in-dll': dll('You are handed the node itself: no walking, because it knows both neighbours.', (t, L, head, { x }) => {
    const n = L.nodes.find((q) => q.val === x) ?? head;
    L.at({ node: n }).no(n); t.say(`Someone gives you the node ${n.val}.`);
    cut(n); L.no(n); t.say('node.prev.next = node.next and node.next.prev = node.prev.');
    return done(t, L, n === head ? head.next : head, 'Removed without a single step through the list.');
  }, { list: [4, 7, 1, 9], x: 1 }, [4, 7, 9]),
  'insert-node-before-head-in-dll': dll('The new node becomes the head, and the old head gets a prev.', (t, L, head, { x }) => { t.say('Only the old head is involved.'); return putBefore(t, L, head, head, x); }, { list: [7, 1], x: 4 }, [4, 7, 1]),
  'insert-node-before-tail-in-dll': dll('Walk to the tail; it knows the node before it.', (t, L, head, { x }) => {
    let cur = head;
    L.at({ cur }); t.say('Walk to the tail.');
    while (cur.next) { cur = cur.next; L.at({ cur }).hot(cur); t.say(`Now at ${cur.val}.`); }
    return putBefore(t, L, head, cur, x);
  }, { list: [4, 7, 9], x: 1 }, [4, 7, 1, 9], 'O(n)'),
  'insert-node-before-kth-node-in-dll': dll('Walk to node k and squeeze the new one in front of it.', (t, L, head, { k, x }) => putBefore(t, L, head, reach(t, L, head, k), x), { list: [4, 7, 9], k: 3, x: 1 }, [4, 7, 1, 9], 'O(k)'),
  'insert-before-given-node-in-dll': dll('You hold the node already, so four arrows are all the work.', (t, L, head, { k, x }) => {
    const n = L.nodes.find((q) => q.val === k) ?? head;
    L.at({ node: n }).hot(n); t.say(`Someone gives you the node ${n.val}.`);
    return putBefore(t, L, head, n, x);
  }, { list: [4, 7, 9], k: 7, x: 5 }, [4, 5, 7, 9]),
  'delete-head-of-dll': dll('The second node becomes the head and forgets its prev.', (t, L, head) => {
    const next = head.next;
    L.no(head); t.say('The old head must go.');
    if (next) next.prev = null;
    head.next = null; L.at({ head: next }).no(head); t.say('The new head sets prev to null.');
    return done(t, L, next, 'Done.');
  }, { list: [4, 7, 1] }, [7, 1]),
  'reverse-a-doubly-linked-list': dll('Reversing means: in every node, next and prev change places. The last node you touch is the new head.', (t, L, head) => {
    let cur: LNode | null = head, last = head;
    L.at({ cur }); t.say('Swap the two arrows inside each node.');
    while (cur) { [cur.next, cur.prev] = [cur.prev, cur.next]; L.at({ cur }).hot(cur).keep('ok', cur); t.say(`${cur.val}: next and prev swapped. The way forward is now cur.prev.`); last = cur; cur = cur.prev; }
    return done(t, L, last, `${last.val} is the new head.`);
  }, { list: [4, 7, 1, 9] }, [9, 1, 7, 4], 'O(n)'),
  'delete-all-occurrences-of-a-key-in-dll': dll('Visit every node; whoever has the key leaves, and its neighbours take each other by the hand.', (t, L, head, { k }) => {
    let h: LNode | null = head, cur: LNode | null = head;
    t.let({ key: k }).say('Go through the whole list.');
    while (cur) {
      L.at({ head: h, cur });
      if (cur.val === k) { cut(cur); if (cur === h) h = cur.next; L.no(cur).at({ head: h }).keep('dim', cur); t.say(`${k}: take it out.`); } else { L.hot(cur); t.say(`${cur.val} stays.`); }
      cur = cur.next;
    }
    return done(t, L, h, 'Done.');
  }, { list: [2, 4, 2, 7, 2], k: 2 }, [4, 7], 'O(n)'),
  'remove-duplicated-from-sorted-dll': dll('Sorted means equal values stand together. As long as the next one is equal, take it out.', (t, L, head) => {
    let cur: LNode | null = head;
    L.at({ cur }); t.say('Compare each node with the next one.');
    while (cur?.next) {
      if (cur.next.val === cur.val) { const d: LNode = cur.next; cut(d); L.no(d).keep('dim', d); t.say(`Another ${d.val}: take it out and stay here.`); } else { cur = cur.next; L.at({ cur }).hot(cur); t.say(`${cur.val} is a new value: move on.`); }
    }
    return done(t, L, head, 'Every value is left once.');
  }, { list: [1, 1, 3, 3, 3, 5] }, [1, 3, 5], 'O(n)'),
  'find-pairs-with-given-sum-in-doubly-linked-list': run('The list is sorted and can be walked in both directions: two pointers, one from each end.', ['O(n)', 'O(1)'], { list: [1, 2, 4, 5, 6, 8, 9], sum: 7 }, [[1, 6], [2, 5]], (t, { list, sum }) => {
    const L = t.list('list', { double: true }), res: Cell[][] = [];
    let l = L.from(list), r: LNode | null = L.nodes[L.nodes.length - 1] ?? null;
    L.at({ l, r }); t.let({ target: sum }).say('One pointer at the head, one at the tail.');
    while (l && r && l !== r && l.prev !== r) {
      const s = Number(l.val) + Number(r.val);
      L.at({ l, r });
      if (s === sum) { res.push([l.val, r.val]); L.ok(l, r).keep('ok', l, r); t.say(`${l.val} + ${r.val} = ${sum}: a pair. Move both.`); l = l.next; r = r.prev; }
      else if (s < sum) { L.hot(l, r); t.say(`${s} is too small: the left pointer moves on.`); l = l.next; } else { L.hot(l, r); t.say(`${s} is too large: the right pointer moves back.`); r = r.prev; }
    }
    L.at({ l, r }); t.say('The pointers met.');
    return res;
  }),
};

/* ---- the questions that build on it ---- */
/** Reverses from h up to (not including) stop and returns the new head. */
const reverse = (t: Trace, L: List, h: LNode | null, stop: LNode | null = null, say = true) => {
  let prev: LNode | null = stop, cur = h;
  L.at({ prev, cur }); if (say) t.say('Turn one arrow at a time.');
  while (cur && cur !== stop) {
    const next: LNode | null = cur.next;
    cur.next = prev; L.hot(cur); if (say) t.say(`Remember the rest, then let ${cur.val} point ${prev ? `back at ${prev.val}` : 'at null'}.`);
    prev = cur; cur = next; L.at({ prev, cur });
  }
  return prev;
};
const middle = (t: Trace, L: List, head: LNode | null, firstOfTwo: boolean) => {
  let slow = head, fast = firstOfTwo ? head?.next ?? null : head;
  L.at({ slow, fast }); t.say('fast walks two steps, slow one step.');
  while (fast?.next) { slow = slow!.next; fast = fast.next.next; L.at({ slow, fast }).hot(slow); t.say(fast ? 'Both move.' : 'fast has left the list.'); }
  return slow;
};
const merge = (t: Trace, L: List, a: LNode | null, b: LNode | null, quiet = false): LNode | null => {
  const dummy: LNode = { id: 0, val: '', next: null, prev: null, extra: null, row: 0, col: 0 };
  let tail = dummy;
  L.at({ a, b }); if (!quiet) t.say('Always take the smaller of the two front nodes.');
  while (a && b) {
    const useA = a.val <= b.val, n: LNode = useA ? a : b;
    const note = `${useA ? a.val : b.val} ${a.val === b.val ? 'is equal: take the first' : `< ${useA ? b.val : a.val}`}: hang it on the result.`;
    if (useA) a = a.next; else b = b.next;
    tail.next = n; tail = n;
    L.at({ a, b, tail }).hot(n).keep('ok', n); t.say(note);
  }
  tail.next = a ?? b; L.keep('ok', ...List.walk(a ?? b)); if (!quiet) t.say('One list is empty: the rest of the other is already sorted.');
  return dummy.next;
};
const loopList = (t: Trace, list: number[], pos: number) => {
  const L = t.list(), head = L.from(list);
  if (pos >= 0 && list.length) L.nodes[L.nodes.length - 1].next = L.nodes[pos];
  return { L, head };
};
const meet = (t: Trace, L: List, head: LNode | null) => {
  let slow = head, fast = head;
  L.at({ slow, fast }); t.say('The rabbit runs two steps, the turtle one step.');
  while (fast?.next) {
    slow = slow!.next; fast = fast.next.next;
    L.at({ slow, fast }).hot(slow); t.say(slow === fast ? 'They stand on the same node: only a loop makes that possible.' : 'Not together yet.');
    if (slow === fast) return slow;
  }
  t.say('fast reached the end: there is no loop.');
  return null;
};

const questions: Runs = {
  'add-two-numbers-in-ll': run('The digits are stored backwards, ones first, exactly the order in which you add on paper. Carry the 1 to the next node.', ['O(n + m)', 'O(n + m) for the answer'], { l1: [2, 4, 9], l2: [5, 6, 4, 9] }, [7, 0, 4, 0, 1], (t, { l1, l2 }) => {
    const L = t.list();
    let a = L.from(l1, 0), b = L.from(l2, 1), carry = 0, head: LNode | null = null, tail: LNode | null = null;
    L.at({ a, b }); t.let({ carry }).say('Add digit by digit, like on paper.');
    while (a || b || carry) {
      const x = Number(a?.val ?? 0), y = Number(b?.val ?? 0), s = x + y + carry, n = L.add(s % 10, 2);
      if (tail) tail.next = n; else head = n;
      tail = n;
      L.hot(n, a, b); const note = `${x} + ${y}${carry ? ' + 1' : ''} = ${s}: write ${s % 10}${s > 9 ? ', carry 1' : ''}.`;
      carry = s > 9 ? 1 : 0; t.let({ carry }).say(note);
      a = a?.next ?? null; b = b?.next ?? null; L.at({ a, b });
    }
    return out(head);
  }, [[{ l1: [2, 4, 3], l2: [5, 6, 4] }, [7, 0, 8]], [{ l1: [0], l2: [0] }, [0]]]),
  'segregate-odd-and-even-nodes-in-ll': run('Two chains: odd places and even places. Each node jumps over its neighbour; at the end the even chain is hung behind the odd one.', ['O(n)', 'O(1)'], { list: [1, 2, 3, 4, 5] }, [1, 3, 5, 2, 4], (t, { list }) => {
    const L = t.list(), head = L.from(list);
    if (!head?.next) { t.say('Too short to change.'); return out(head); }
    let odd = head, even: LNode | null = head.next;
    const evenHead = even;
    L.at({ odd, even }).keep('gold', head).keep('win', even); t.say('It is about the place, not the value.');
    while (even?.next) {
      odd.next = even.next; odd = odd.next!; L.at({ odd }).keep('gold', odd).hot(odd); t.say(`odd jumps over to ${odd.val}.`);
      even.next = odd.next; even = even.next; L.at({ even }).keep('win', even).hot(even); t.say(even ? `even jumps over to ${even.val}.` : 'even is at the end.');
    }
    odd.next = evenHead; t.say('Hang the even chain behind the odd chain.');
    return done(t, L, head, 'Done.');
  }, [[{ list: [2, 1, 3, 5, 6, 4, 7] }, [2, 3, 6, 7, 1, 5, 4]]]),
  'sort-a-ll-of-0s-1s-and-2s': run('Three chains, one for each value. Hang each node on its chain, then connect the chains.', ['O(n)', 'O(1)'], { list: [1, 0, 1, 2, 0, 2, 1] }, [0, 0, 1, 1, 1, 2, 2], (t, { list }) => {
    const L = t.list(), nodes = List.walk(L.from(list)), chain: LNode[][] = [[], [], []];
    t.say('No values are copied, only arrows are changed.');
    for (const n of nodes) {
      const c = chain[Number(n.val)];
      if (c.length) c[c.length - 1].next = n;
      c.push(n); n.next = null; n.row = Number(n.val) + 1; n.col = c.length - 1;
      L.hot(n); t.say(`${n.val} goes to the end of chain ${n.val}.`);
    }
    const all = chain.flat();
    chain.filter((c) => c.length).forEach((c, i, used) => { c[c.length - 1].next = used[i + 1]?.[0] ?? null; });
    t.say('End of chain 0 → start of chain 1 → start of chain 2.');
    return done(t, L, all[0] ?? null, 'Sorted.');
  }),
  'remove-nth-node-from-the-back-of-the-ll': run('Give the fast pointer a lead of n steps. When it reaches the end, the slow one is exactly in front of the node to delete.', ['O(n)', 'O(1)'], { list: [1, 2, 3, 4, 5], n: 2 }, [1, 2, 3, 5], (t, { list, n }) => {
    const L = t.list(), first = L.from(list), dummy = L.add('start', 0, -1);
    L.nodes.forEach((x) => { x.col++; });
    dummy.next = first;
    let fast = dummy, slow = dummy;
    L.at({ slow, fast }); t.let({ n }).say('An extra node in front makes deleting the head a normal case.');
    for (let i = 0; i < n; i++) { fast = fast.next!; L.at({ fast }).hot(fast); t.say(`fast walks ahead: ${i + 1} of ${n}.`); }
    while (fast.next) { fast = fast.next; slow = slow.next!; L.at({ slow, fast }); t.say(`Both move. The gap stays ${n}.`); }
    L.no(slow.next); t.say(`fast is at the end, so ${slow.next!.val} is number ${n} from the back.`);
    slow.next = slow.next!.next;
    return done(t, L, dummy.next, 'Jump over it.');
  }, [[{ list: [1], n: 1 }, []], [{ list: [1, 2], n: 2 }, [2]]]),
  'reverse-a-ll': run('Walk through the list and turn each arrow around. Before turning it, save the next node, or the rest of the list is lost.', ['O(n)', 'O(1)'], { list: [1, 2, 3, 4, 5] }, [5, 4, 3, 2, 1], (t, { list }) => {
    const L = t.list(), h = reverse(t, L, L.from(list));
    return done(t, L, h, 'cur is null. prev is the new head.');
  }, [[{ list: [] }, []]]),
  'add-one-to-a-number-represented-by-ll': run('Adding starts at the last digit, but the list starts at the first. Reverse, add 1 with carry, reverse back.', ['O(n)', 'O(1)'], { list: [1, 2, 9, 9] }, [1, 3, 0, 0], (t, { list }) => {
    const L = t.list();
    let h = reverse(t, L, L.from(list), null, false);
    L.off('prev', 'cur').tidy(h); t.say('Reversed: the ones are in front now.');
    let cur = h, carry = 1, last = h!;
    while (cur && carry) { const s = Number(cur.val) + 1; cur.val = s % 10; carry = s > 9 ? 1 : 0; L.at({ cur }).hot(cur); t.let({ carry }).say(carry ? '9 + 1 = 10: write 0, carry 1.' : `Write ${s}. No carry left: stop.`); last = cur; cur = cur.next; }
    if (carry) { last.next = L.add(1); L.hot(last.next); t.let({ carry: 0 }).say('Still a carry: a new digit 1.'); }
    L.off(); h = reverse(t, L, h, null, false);
    return done(t, L, h, 'Reverse back.');
  }, [[{ list: [9, 9] }, [1, 0, 0]]]),
  'find-middle-of-linked-list': run('One pointer walks twice as fast. When it reaches the end, the slow one is in the middle.', ['O(n)', 'O(1)'], { list: [1, 2, 3, 4, 5, 6] }, [4, 5, 6], (t, { list }) => {
    const L = t.list(), m = middle(t, L, L.from(list), false);
    L.ok(m).keep('ok', m); t.say(`${m?.val} is the middle. (With an even number of nodes, the second one of the two.)`);
    return out(m);
  }, [[{ list: [1, 2, 3, 4, 5] }, [3, 4, 5]]]),
  'delete-the-middle-node-in-ll': run('Find the middle with a slow and a fast pointer, and keep one more pointer right behind the slow one: it has to jump over.', ['O(n)', 'O(1)'], { list: [1, 3, 4, 7, 1, 2, 6] }, [1, 3, 4, 1, 2, 6], (t, { list }) => {
    const L = t.list(), head = L.from(list);
    let slow = head, fast = head, prev: LNode | null = null;
    L.at({ slow, fast }); t.say('prev always stays one node behind slow.');
    while (fast?.next) { prev = slow; slow = slow!.next; fast = fast.next.next; L.at({ prev, slow, fast }); t.say('Move.'); }
    L.no(slow); t.say(`${slow?.val} is the middle.`);
    if (!prev) return done(t, L, null, 'It was the only node.');
    prev.next = slow!.next;
    return done(t, L, head, `${prev.val} jumps over it.`);
  }, [[{ list: [1] }, []]]),
  'check-if-ll-is-palindrome-or-not': run('Reverse the second half in place. Then walk from both starts at once and compare.', ['O(n)', 'O(1)'], { list: [1, 2, 3, 2, 1] }, true, (t, { list }) => {
    const L = t.list(), head = L.from(list), m = middle(t, L, head, true);
    L.off('fast'); t.say(`The first half ends at ${m?.val}. Reverse everything after it.`);
    let b = reverse(t, L, m?.next ?? null), a = head;
    L.off(); L.at({ a, b }); t.say('Compare from both ends.');
    while (b && a) {
      if (a.val !== b.val) { L.no(a, b); t.say(`${a.val} is not ${b.val}: no palindrome.`); return false; }
      L.ok(a, b).keep('ok', a, b); t.say(`${a.val} = ${b.val}`); a = a.next; b = b.next; L.at({ a, b });
    }
    t.say('No difference: a palindrome.');
    return true;
  }, [[{ list: [1, 2] }, false], [{ list: [1, 2, 2, 1] }, true]]),
  'find-the-intersection-point-of-y-ll': run('Let each pointer walk its own list and then the other one. Both walk the same total distance, so they arrive at the shared node at the same moment.', ['O(n + m)', 'O(1)'], { a: [4, 1], b: [5, 6, 7], shared: [8, 4, 5] }, 8, (t, input) => {
    const L = t.list(), s = L.from(input.shared, 1), A = L.from(input.a, 0), B = L.from(input.b, 2);
    const gap = Math.max(input.a.length, input.b.length);
    L.nodes.forEach((n) => { if (n.row === 1) n.col += gap; });
    const ends = (h: LNode | null, k: number) => { if (h) List.walk(h)[k - 1].next = s; };
    ends(A, input.a.length); ends(B, input.b.length);
    const hA = A ?? s, hB = B ?? s;
    let a = hA, b = hB;
    L.at({ a, b }); t.say('Two lists that end in the same nodes.');
    while (a !== b) {
      const la = !a, lb = !b;
      a = a ? a.next : hB; b = b ? b.next : hA;
      L.at({ a, b }).hot(a, b); t.say(la ? 'a was at the end: it goes on in the other list.' : lb ? 'b was at the end: it goes on in the other list.' : 'Both take one step.');
    }
    if (!a) { t.say('Both are at the end together: the lists never meet.'); return null; }
    L.ok(a); t.say(`They meet at ${a.val}, the first shared node.`);
    return a.val;
  }, [[{ a: [1], b: [2, 3], shared: [] }, null]]),
  'detect-a-loop-in-ll': run('Two runners on a track: if it is a circle, the fast one catches the slow one. If not, the fast one reaches the end.', ['O(n)', 'O(1)'], { list: [3, 2, 0, -4], pos: 1 }, true, (t, { list, pos }) => { const { L, head } = loopList(t, list, pos); return meet(t, L, head) !== null; }, [[{ list: [1, 2], pos: -1 }, false]]),
  'find-the-starting-point-in-ll': run('After the two runners met, put one back at the head and let both walk one step at a time. The distances are equal, so they meet at the start of the loop.', ['O(n)', 'O(1)'], { list: [1, 2, 3, 4, 5, 6], pos: 2 }, 3, (t, { list, pos }) => {
    const { L, head } = loopList(t, list, pos);
    let b = meet(t, L, head), a = head;
    if (!b) return null;
    L.off().at({ a, b }); t.say('fast walked twice as far as slow. So the way from the head to the loop is as long as the way from here to the start of the loop.');
    while (a !== b) { a = a!.next; b = b!.next; L.at({ a, b }).hot(a, b); t.say('One step each.'); }
    L.ok(a); t.say(`They meet at ${a!.val}: the loop starts here.`);
    return a!.val;
  }, [[{ list: [1], pos: -1 }, null], [{ list: [1, 2], pos: 0 }, 1]]),
  'length-of-loop-in-ll': run('First find a node inside the loop with two runners. Then walk once around and count.', ['O(n)', 'O(1)'], { list: [1, 2, 3, 4, 5], pos: 1 }, 4, (t, { list, pos }) => {
    const { L, head } = loopList(t, list, pos), m = meet(t, L, head);
    if (!m) return 0;
    let cur = m.next, n = 1;
    L.off().keep('gold', m).at({ cur }); t.let({ count: n }).say('Walk around once.');
    while (cur !== m) { cur = cur!.next; n++; L.at({ cur }).hot(cur); t.let({ count: n }).say(cur === m ? 'Back where we started.' : 'One more.'); }
    return n;
  }, [[{ list: [1, 2], pos: -1 }, 0]]),
  'reverse-ll-in-group-of-given-size-k': run('Check that k nodes are left, reverse just these, and connect the turned group with what comes before and after it.', ['O(n)', 'O(1)'], { list: [1, 2, 3, 4, 5], k: 2 }, [2, 1, 4, 3, 5], (t, { list, k }) => {
    const L = t.list();
    let head = L.from(list), before: LNode | null = null, start = head;
    t.let({ k }).say(`Turn the list around in groups of ${k}.`);
    while (start) {
      const group = List.walk(start).slice(0, k);
      if (group.length < k) { L.off().hot(...group); t.say(`Only ${group.length} left: they stay as they are.`); break; }
      const after: LNode | null = group[k - 1].next;
      L.hot(...group); t.say(`Next group: ${group.map((n) => n.val).join(', ')}.`);
      const h = reverse(t, L, start, after);
      if (before) before.next = h; else head = h;
      L.off().keep('ok', ...group); t.say(`Connect it: ${before ? `${before.val} → ${h!.val}` : `${h!.val} is the new head`}.`);
      before = start; start = after;
    }
    return done(t, L, head, 'Done.');
  }, [[{ list: [1, 2, 3, 4, 5], k: 3 }, [3, 2, 1, 4, 5]]]),
  'rotate-a-ll': run('Close the list to a ring, then cut it at the right place: after node number (length - k).', ['O(n)', 'O(1)'], { list: [1, 2, 3, 4, 5], k: 2 }, [4, 5, 1, 2, 3], (t, { list, k }) => {
    const L = t.list(), head = L.from(list), n = list.length;
    if (!head || k % n === 0) { t.say('A full turn changes nothing.'); return out(head); }
    const tail = L.nodes[n - 1];
    L.at({ head, tail }); t.let({ length: n, 'k % length': k % n }).say(`Find the tail and the length. Turning by ${n} would change nothing, so use k % ${n} = ${k % n}.`);
    tail.next = head; t.say('Close the ring.');
    let cur = head;
    for (let i = 1; i < n - (k % n); i++) { cur = cur.next!; L.at({ cur }).hot(cur); t.say(`Walk to node ${n - (k % n)}.`); }
    const h = cur.next!; cur.next = null; L.ok(h); t.say(`Cut after ${cur.val}: ${h.val} is the new head.`);
    return done(t, L, h, 'Done.');
  }, [[{ list: [0, 1, 2], k: 4 }, [2, 0, 1]], [{ list: [], k: 1 }, []]]),
  'merge-sorted-lists': run('Both fronts are the smallest of their lists. Hang the smaller one on the result and move on there.', ['O(n + m)', 'O(1)'], { a: [1, 2, 4], b: [1, 3, 4, 6] }, [1, 1, 2, 3, 4, 4, 6], (t, { a, b }) => {
    const L = t.list(), h = merge(t, L, L.from(a, 0), L.from(b, 1));
    return done(t, L, h, 'One sorted list, made of the same nodes.');
  }, [[{ a: [], b: [0] }, [0]]]),
  'flattening-of-ll': run('Merging two sorted lists is easy. So take the columns one after the other and merge each into the result.', ['O(total × columns)', 'O(1)'], { lists: [[5, 7, 8, 30], [10, 20], [19, 22, 50], [28]] }, [5, 7, 8, 10, 19, 20, 22, 28, 30, 50], (t, { lists }) => {
    const L = t.list(), heads = lists.map((l, i) => L.from(l, i));
    t.say('Each row is one sorted "down" list.');
    let res = heads[0] ?? null;
    for (let i = 1; i < heads.length; i++) { L.hot(...List.walk(heads[i])); t.say(`Merge list ${i + 1} into the result.`); res = merge(t, L, res, heads[i], true); L.off(); }
    return done(t, L, res, 'All in one sorted list.');
  }),
  'merge-k-sorted-lists': run('Merge the lists in pairs, then the results in pairs, like a tournament. Each round halves the number of lists.', ['O(N log k)', 'O(1)'], { lists: [[1, 4, 5], [1, 3, 4], [2, 6]] }, [1, 1, 2, 3, 4, 4, 5, 6], (t, { lists }) => {
    const L = t.list();
    let heads = lists.map((l, i) => L.from(l, i)), round = 0;
    t.say(`${lists.length} sorted lists.`);
    while (heads.length > 1) {
      const next: (LNode | null)[] = [];
      round++;
      for (let i = 0; i < heads.length; i += 2) {
        if (i + 1 === heads.length) { next.push(heads[i]); t.let({ round }).say('This list has no partner and waits for the next round.'); continue; }
        L.nodes.forEach((n) => L.keep(null, n)); t.let({ round }).say(`Round ${round}: merge two lists.`);
        next.push(merge(t, L, heads[i], heads[i + 1], true)); L.off();
      }
      heads = next;
    }
    return done(t, L, heads[0] ?? null, 'One list is left.');
  }, [[{ lists: [] }, []], [{ lists: [[]] }, []]]),
  'sort-ll': run('Merge sort fits lists perfectly: cut in the middle (slow and fast pointer), sort both halves, merge them by changing arrows.', ['O(n log n)', 'O(log n) for the calls'], { list: [4, 2, 1, 3] }, [1, 2, 3, 4], (t, { list }) => {
    const L = t.list(), depth = t.stack('open calls');
    const sort = (h: LNode | null): LNode | null => {
      if (!h?.next) return h;
      const part = List.walk(h);
      depth.push(`sort(${part.map((n) => n.val).join(' ')})`);
      let slow = h, fast: LNode | null = h.next;
      while (fast?.next) { slow = slow.next!; fast = fast.next.next; }
      const right = slow.next; slow.next = null;
      L.off().hot(...part); t.say(`Cut ${part.map((n) => n.val).join(', ')} after ${slow.val}.`);
      const a = sort(h), b = sort(right);
      part.forEach((n) => L.keep(null, n));
      const r = merge(t, L, a, b, true);
      depth.pop(); L.off().ok(...List.walk(r)); t.say(`Sorted: ${out(r).join(', ')}.`);
      return r;
    };
    return done(t, L, sort(L.from(list)), 'Everything is merged.');
  }, [[{ list: [-1, 5, 3, 4, 0] }, [-1, 0, 3, 4, 5]]]),
  'clone-a-ll-with-random-and-next-pointer': run('Put every copy right behind its original. Then the copy of any node is simply node.next, and the random arrows can be copied without a map.', ['O(n)', 'O(1) besides the copy'], { list: [[7, -1], [13, 0], [11, 3], [10, 2]] }, [[7, -1], [13, 0], [11, 3], [10, 2]], (t, { list }) => {
    const L = t.list('list', { extra: 'random' }), head = L.from(list.map((x) => x[0])), old = List.walk(head);
    old.forEach((n, i) => { n.extra = old[list[i][1]] ?? null; });
    if (!head) { t.say('Nothing to copy.'); return []; }
    t.say('The dashed arrows are the random pointers.');
    for (const n of old) { const c = L.add(`${n.val}'`, 1, n.col + 0.5); c.next = n.next; n.next = c; L.hot(c); t.say(`Put a copy of ${n.val} between ${n.val} and the next node.`); }
    for (const n of old) if (n.extra) { n.next!.extra = n.extra.next; L.hot(n, n.next); t.say(`The random of ${n.val} is ${n.extra.val}. So the copy's random is the node right after ${n.extra.val}: its copy.`); }
    const copyHead = head.next!;
    for (const n of old) { const c = n.next!; n.next = c.next; c.next = c.next?.next ?? null; L.hot(n, c); t.say('Pull the two lists apart: every arrow jumps over one node.'); }
    const copy = List.walk(copyHead);
    L.keep('ok', ...copy); t.say('The copy is complete and shares nothing with the original.');
    return copy.map((c) => [parseInt(String(c.val), 10), c.extra ? copy.indexOf(c.extra) : -1]);
  }),
  'reorder-list': run('Three things you already know: find the middle, reverse the second half, then take one node from each half in turn.', ['O(n)', 'O(1)'], { list: [1, 2, 3, 4, 5] }, [1, 5, 2, 4, 3], (t, { list }) => {
    const L = t.list(), head = L.from(list), m = middle(t, L, head, true);
    if (!m || !head) return [];
    const second = m.next; m.next = null;
    L.off(); t.say(`Cut after ${m.val} and reverse the second half.`);
    let b = reverse(t, L, second), a: LNode | null = head;
    L.off().at({ a, b }); t.say('Now zip the two halves together.');
    while (a && b) { const an: LNode | null = a.next, bn: LNode | null = b.next; a.next = b; b.next = an; L.hot(a, b); t.say(`${a.val} → ${b.val}${an ? ` → ${an.val}` : ''}`); a = an; b = bn; L.at({ a, b }); }
    return done(t, L, head, 'Done.');
  }, [[{ list: [1, 2, 3, 4] }, [1, 4, 2, 3]]]),
};

export default { ...single, ...doubly, ...questions } satisfies Runs;
