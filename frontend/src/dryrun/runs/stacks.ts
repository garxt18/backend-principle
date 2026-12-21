import { run, type LNode, type Runs, type Trace } from '../engine';

/* Operations are written as words, e.g. ["push 1", "pop"]. */
const cmd = (op: string) => { const [name, ...rest] = op.split(' '); return { name, x: Number(rest[0]), y: Number(rest[1]) }; };
const ops = <T,>(t: Trace, list: string[], each: (c: ReturnType<typeof cmd>, op: string) => T) => {
  const a = t.arr<string>('operations', list);
  return list.map((op, i) => { a.at({ now: i }).hot(i); return each(cmd(op), op); });
};

const build: Runs = {
  'implement-stack-using-arrays': run('One number, top, says where the last element is. Push raises it, pop lowers it. Nothing is really erased.', ['O(1) each', 'O(n)'], { ops: ['push 5', 'push 8', 'top', 'pop', 'push 3', 'pop', 'pop', 'pop'] }, [null, null, 8, 8, null, 3, 5, -1], (t, i) => {
    const a = t.arr<string | number>('array', Array(4).fill(''));
    let top = -1;
    a.at({ top }); t.let({ top }).say('An empty stack: top is -1, below the first place.');
    return ops(t, i.ops, ({ name, x }) => {
      if (name === 'push') { if (top === 3) { t.say('Full: no room left.'); return null; } top++; a.set(top, x).keep('ok', top).at({ top }); t.let({ top }).say(`top moves up, ${x} goes there.`); return null; }
      if (top < 0) { t.say('The stack is empty: -1.'); return -1; }
      const v = a.v[top];
      if (name === 'top') { a.ok(top); t.say(`Just look: ${v}.`); return v; }
      a.keep('dim', top); top--; a.at({ top }); t.let({ top }).say(`Take ${v}. Only top moves down; the old value will be overwritten later.`);
      return v;
    });
  }),
  'implement-queue-using-arrays': run('Two numbers, front and rear. When one runs off the end it starts again at 0 (`% size`), so the freed places in front are used again.', ['O(1) each', 'O(n)'], { ops: ['push 5', 'push 8', 'push 3', 'pop', 'push 9', 'push 4', 'pop', 'top'] }, [null, null, null, 5, null, null, 8, 3], (t, i) => {
    const N = 4, a = t.arr<string | number>('ring', Array(N).fill(''));
    let front = 0, size = 0;
    a.at({ front, rear: 0 }); t.let({ size }).say('The array is used as a ring.');
    return ops(t, i.ops, ({ name, x }) => {
      if (name === 'push') { if (size === N) { t.say('Full.'); return null; } const p = (front + size) % N; size++; a.set(p, x).keep('ok', p).at({ rear: (p + 1) % N }); t.let({ size }).say(`${x} goes to place ${p}${p === 0 && front ? ' (around the corner)' : ''}.`); return null; }
      if (!size) { t.say('Empty: -1.'); return -1; }
      const v = a.v[front];
      if (name === 'top') { a.ok(front); t.say(`The first in line is ${v}.`); return v; }
      a.keep('dim', front); front = (front + 1) % N; size--; a.at({ front }); t.let({ size }).say(`${v} leaves. front moves on.`);
      return v;
    });
  }),
  'implement-stack-using-queue': run('A queue gives the oldest first, a stack the newest. So after each push, let all older ones go to the back of the line: the newest is in front.', ['push O(n), pop O(1)', 'O(n)'], { ops: ['push 1', 'push 2', 'push 3', 'top', 'pop', 'pop'] }, [null, null, null, 3, 3, 2], (t, i) => {
    const q = t.queue<number>('queue');
    t.say('One queue is enough.');
    return ops(t, i.ops, ({ name, x }) => {
      if (name === 'push') { q.push(x); t.say(`${x} joins at the back.`); for (let k = 1; k < q.size; k++) { q.push(q.shift()); t.say(`${q.top} goes to the back.`); } return null; }
      if (!q.size) { t.say('Empty.'); return -1; }
      const v = name === 'pop' ? q.shift() : q.v[0];
      t.say(name === 'pop' ? `${v} is in front: the newest one.` : `Look at the front: ${v}.`);
      return v;
    });
  }),
  'implement-queue-using-stack': run('Two stacks. New ones go on "in". When "out" is empty, pour everything over: that turns the order around, and the oldest is on top.', ['O(1) on average', 'O(n)'], { ops: ['push 1', 'push 2', 'peek', 'push 3', 'pop', 'pop', 'pop'] }, [null, null, 1, null, 1, 2, 3], (t, i) => {
    const a = t.stack<number>('in'), b = t.stack<number>('out');
    t.say('Each element is moved only once.');
    return ops(t, i.ops, ({ name, x }) => {
      if (name === 'push') { a.push(x); t.say(`${x} goes on "in".`); return null; }
      if (!b.size) while (a.size) { b.push(a.pop()); t.say(`"out" was empty: pour ${b.top} over.`); }
      if (!b.size) { t.say('Both are empty.'); return -1; }
      const v = name === 'pop' ? b.pop() : b.top;
      t.say(`The top of "out" is the oldest: ${v}.`);
      return v;
    });
  }),
  'implement-stack-using-linkedlist': run('Push and pop at the head: both are one step, and there is no size limit.', ['O(1) each', 'O(n)'], { ops: ['push 5', 'push 8', 'push 3', 'pop', 'top'] }, [null, null, null, 3, 8], (t, i) => {
    const L = t.list();
    let head: LNode | null = null;
    t.say('The head is the top of the stack.');
    return ops(t, i.ops, ({ name, x }) => {
      if (name === 'push') { const n = L.add(x); n.next = head; head = n; L.tidy(head).at({ top: head }).hot(n); t.say(`${x} points at the old top and becomes the new one.`); return null; }
      if (!head) { t.say('Empty.'); return -1; }
      const v = head.val;
      if (name === 'pop') { head = head.next; L.tidy(head).at({ top: head }); t.say(`Take ${v}. The next node is the top.`); } else { L.ok(head); t.say(`Look: ${v}.`); }
      return v;
    });
  }),
  'implement-queue-using-linkedlist': run('Take from the head, add at the tail. Keep a pointer to both ends, then nobody has to walk.', ['O(1) each', 'O(n)'], { ops: ['push 5', 'push 8', 'pop', 'push 3', 'top'] }, [null, null, 5, null, 8], (t, i) => {
    const L = t.list();
    let head: LNode | null = null, tail: LNode | null = null;
    t.say('Two pointers: front and rear.');
    return ops(t, i.ops, ({ name, x }) => {
      if (name === 'push') { const n = L.add(x); if (tail) tail.next = n; else head = n; tail = n; L.tidy(head).at({ front: head, rear: tail }).hot(n); t.say(`${x} is hung behind the rear.`); return null; }
      if (!head) { t.say('Empty.'); return -1; }
      const v = head.val;
      if (name === 'pop') { head = head.next; if (!head) tail = null; L.tidy(head).at({ front: head, rear: tail }); t.say(`${v} leaves from the front.`); } else { L.ok(head); t.say(`First in line: ${v}.`); }
      return v;
    });
  }),
  'balanced-paranthesis': run('The bracket opened last must be closed first. That is exactly what a stack does.', ['O(n)', 'O(n)'], { s: '([]{()})' }, true, (t, { s }) => {
    const a = t.chars('s', s), st = t.stack<string>(), pair: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
    t.say('Opening brackets wait on the stack for their partner.');
    for (let i = 0; i < s.length; i++) {
      a.at({ i });
      if (!pair[s[i]]) { st.push(s[i]); a.hot(i); t.say(`"${s[i]}" opens: put it on the stack.`); continue; }
      if (!st.size || st.top !== pair[s[i]]) { a.no(i); t.say(st.size ? `"${s[i]}" does not fit "${st.top}" on top. Not valid.` : `"${s[i]}" closes, but nothing is open. Not valid.`); return false; }
      st.pop(); a.ok(i); t.say(`"${s[i]}" closes the bracket on top.`);
    }
    t.say(st.size ? 'Something is still open: not valid.' : 'The stack is empty: valid.');
    return !st.size;
  }, [[{ s: '(]' }, false], [{ s: '((' }, false]]),
  'implement-min-stack': run('Each entry also remembers the smallest value from itself down to the bottom. So the minimum is always on top.', ['O(1) each', 'O(n)'], { ops: ['push -2', 'push 0', 'push -3', 'min', 'pop', 'top', 'min'] }, [null, null, null, -3, null, 0, -2], (t, i) => {
    const st = t.stack<[number, number]>('value | min', (p) => `${p[0]} | ${p[1]}`);
    t.say('Searching for the minimum would be slow, so write it down with every push.');
    return ops(t, i.ops, ({ name, x }) => {
      if (name === 'push') { st.push([x, Math.min(x, st.size ? st.top[1] : x)]); t.say(`Push ${x}. The minimum from here down is ${st.top[1]}.`); return null; }
      if (name === 'pop') { const v = st.pop(); t.say(`${v[0]} leaves, and its note leaves with it. The minimum below is still written there.`); return null; }
      const v = st.top[name === 'min' ? 1 : 0];
      t.say(name === 'min' ? `Read the note on top: ${v}.` : `The top is ${v}.`);
      return v;
    });
  }),
};

/* ---- expressions ---- */
const rank = (c: string) => (c === '^' ? 3 : c === '*' || c === '/' ? 2 : c === '+' || c === '-' ? 1 : 0);
const isName = (c: string) => /[a-z0-9]/i.test(c);
const shunt = (t: Trace, s: string, mirrored: boolean) => {
  const a = t.chars(mirrored ? 'mirrored' : 'infix', s), st = t.stack<string>('operators');
  let out = '';
  t.let({ output: out }).say('Names go straight to the output. Operators wait on the stack until a weaker one comes.');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    let note;
    a.at({ i }).hot(i);
    if (isName(c)) { out += c; note = `"${c}" goes to the output.`; } else if (c === '(') { st.push(c); note = 'An opening bracket is a wall on the stack.'; }
    else if (c === ')') { let k = ''; while (st.top !== '(') k += st.pop(); st.pop(); out += k; note = `Closing bracket: everything back to the wall comes out${k ? `: ${k}` : ''}.`; }
    else {
      let k = '';
      // Equal strength: ^ is read from the right, the others from the left. In the mirrored text it is the other way round.
      while (st.size && st.top !== '(' && (rank(st.top) > rank(c) || (rank(st.top) === rank(c) && (c === '^') === mirrored))) k += st.pop();
      out += k; st.push(c); note = k ? `"${k}" binds at least as strong as "${c}" and comes out first. Then "${c}" waits.` : `"${c}" waits on the stack.`;
    }
    t.let({ output: out }).say(note);
  }
  while (st.size) out += st.pop();
  t.let({ output: out }).say('The end: empty the stack.');
  return out;
};
const rebuild = (t: Trace, s: string, back: boolean, join: (a: string, op: string, b: string) => string, how: string) => {
  const a = t.chars('expression', s), st = t.stack<string>('parts');
  t.say(`Read from the ${back ? 'right, because the operator stands in front of its two parts' : 'left, because the operator stands behind its two parts'}.`);
  for (let k = 0; k < s.length; k++) {
    const i = back ? s.length - 1 - k : k, c = s[i];
    a.at({ i }).hot(i);
    if (isName(c)) { st.push(c); t.say(`"${c}" is a finished part.`); continue; }
    const x = st.pop(), y = st.pop(), [l, r] = back ? [x, y] : [y, x];
    st.push(join(l, c, r)); t.say(`"${c}" takes two parts, ${l} and ${r}, and ${how}: ${st.top}`);
  }
  return st.top;
};
const conv = 'Each part on the stack is a finished piece of the answer. An operator glues the last two pieces together.';
const expressions: Runs = {
  'infix-to-postfix-conversion': run('People write operators between the numbers, a machine wants them behind. Strong operators must come out before weak ones: a stack holds those that have to wait.', ['O(n)', 'O(n)'], { s: 'a+b*(c^d-e)' }, 'abcd^e-*+', (t, { s }) => shunt(t, s, false), [[{ s: '(p+q)*(m-n)' }, 'pq+mn-*'], [{ s: 'a-b-c' }, 'ab-c-'], [{ s: 'a^b^c' }, 'abc^^']]),
  'infix-to-prefix-conversion': run('Mirror the text (and swap the brackets), convert it to postfix, mirror the result back.', ['O(n)', 'O(n)'], { s: 'x+y*z/w+u' }, '++x/*yzwu', (t, { s }) => {
    const m = [...s].reverse().map((c) => (c === '(' ? ')' : c === ')' ? '(' : c)).join('');
    const r = [...shunt(t, m, true)].reverse().join('');
    t.let({ answer: r }).say('Mirror the output: operators are in front now.');
    return r;
  }, [[{ s: '(a+b)*c' }, '*+abc'], [{ s: 'a^b^c' }, '^a^bc']]),
  'prefix-to-infix-conversion': run(conv, ['O(n²)', 'O(n)'], { s: '*+pq-mn' }, '((p+q)*(m-n))', (t, { s }) => rebuild(t, s, true, (a, o, b) => `(${a}${o}${b})`, 'goes between them, in brackets')),
  'prefix-to-postfix-conversion': run(conv, ['O(n²)', 'O(n)'], { s: '/-ab+-cde' }, 'ab-cd-e+/', (t, { s }) => rebuild(t, s, true, (a, o, b) => a + b + o, 'goes behind them')),
  'postfix-to-infix-conversion': run(conv, ['O(n²)', 'O(n)'], { s: 'ab*c+' }, '((a*b)+c)', (t, { s }) => rebuild(t, s, false, (a, o, b) => `(${a}${o}${b})`, 'goes between them, in brackets')),
  'postfix-to-prefix-conversion': run(conv, ['O(n²)', 'O(n)'], { s: 'ab-de+f*/' }, '/-ab*+def', (t, { s }) => rebuild(t, s, false, (a, o, b) => o + a + b, 'goes in front of them')),
  'evaluate-reverse-polish-notation': run('Numbers wait on the stack. An operator takes the last two, and its result goes back as a number.', ['O(n)', 'O(n)'], { tokens: ['4', '13', '5', '/', '+'] }, 6, (t, { tokens }) => {
    const a = t.arr<string>('tokens', tokens), st = t.stack<number>();
    t.say('No brackets are needed: the order says everything.');
    tokens.forEach((x, i) => {
      a.at({ i }).hot(i);
      if (!Number.isNaN(Number(x))) { st.push(Number(x)); t.say(`${x} waits.`); return; }
      const r = st.pop(), l = st.pop(), v = x === '+' ? l + r : x === '-' ? l - r : x === '*' ? l * r : Math.trunc(l / r) || 0;
      st.push(v); t.say(`${l} ${x} ${r} = ${v}${x === '/' ? ' (cut towards 0)' : ''}. The first one popped is the right side.`);
    });
    return st.top;
  }, [[{ tokens: ['2', '1', '+', '3', '*'] }, 9]]),
};

/* ---- monotonic stack ---- */
const mono = 'Keep a stack of elements that are still waiting for an answer. When a new element is the answer for the top ones, pop them.';
/** For every element the index of the next (or previous) smaller/larger one. */
const nearest = (a: number[], bad: (top: number, x: number) => boolean, back: boolean) => {
  const res = Array(a.length).fill(back ? a.length : -1), st: number[] = [];
  for (let k = 0; k < a.length; k++) { const i = back ? a.length - 1 - k : k; while (st.length && bad(a[st[st.length - 1]], a[i])) st.pop(); if (st.length) res[i] = st[st.length - 1]; st.push(i); }
  return res;
};
const nextWalk = (t: Trace, nums: number[], hit: (x: number, top: number) => boolean, word: string, ring: boolean, dist: boolean) => {
  const a = t.bars('nums', nums), out = t.arr<number>('answer', nums.map(() => (dist ? 0 : -1))), st = t.stack<number>('waiting', (i) => String(nums[i])), n = nums.length;
  t.say(`Every element waits on the stack until something ${word} comes along.`);
  for (let k = 0; k < (ring ? 2 * n : n); k++) {
    const i = k % n;
    a.at({ i }).hot(i);
    if (ring && k === n) t.say('Second round: the array is a ring, so the ones still waiting get another chance.');
    while (st.size && hit(nums[i], nums[st.top])) { const j = st.pop(); out.set(j, dist ? i - j : nums[i]); a.hot(i).ok(j); t.say(`${nums[i]} is ${word} than the waiting ${nums[j]}: that is its answer${dist ? `, ${i - j} later` : ''}.`); }
    if (k < n) { st.push(i); a.hot(i); t.say(`${nums[i]} waits now.`); }
  }
  t.say(`Whoever is still waiting has no answer: ${dist ? 0 : -1}.`);
  return out.v;
};
/** Adds, for every element, value × (number of subarrays in which it is the smallest / largest). */
const sumOf = (t: Trace, nums: number[], max: boolean) => {
  const word = max ? 'largest' : 'smallest';
  const left = nearest(nums, (p, x) => (max ? p <= x : p >= x), false), right = nearest(nums, (p, x) => (max ? p < x : p > x), true);
  const a = t.bars(`nums, each as the ${word}`, nums);
  let total = 0;
  t.let({ [`sum of ${word}`]: 0 }).say(`Ask each element: in how many subarrays are you the ${word}?`);
  nums.forEach((x, i) => {
    const l = i - left[i], r = right[i] - i;
    total += x * l * r;
    a.win(left[i] + 1, right[i] - 1).at({ i }).hot(i); t.let({ [`sum of ${word}`]: total }).say(`${x} is the ${word} inside the marked part. ${l} possible start${l > 1 ? 's' : ''} × ${r} possible end${r > 1 ? 's' : ''} = ${l * r} subarrays: add ${x * l * r}.`);
  });
  t.hide(a);
  return total;
};
const largest = (t: Trace, h: number[], name = 'heights') => {
  const a = t.bars(name, h), st = t.stack<number>('rising bars', (i) => `${h[i]} (at ${i})`);
  let best = 0;
  t.let({ best }).say('A bar can spread to both sides until a lower bar stops it.');
  for (let i = 0; i <= h.length; i++) {
    const x = h[i] ?? 0;
    a.at({ i }); if (i < h.length) a.hot(i);
    while (st.size && h[st.top] > x) {
      const top = st.pop(), l = st.size ? st.top + 1 : 0, area = h[top] * (i - l);
      best = Math.max(best, area);
      a.win(l, i - 1, 'ok'); t.let({ area, best }).say(`${i < h.length ? `${x} is lower` : 'The end stops everyone'}: bar ${h[top]} reaches from ${l} to ${i - 1}. ${h[top]} × ${i - l} = ${area}.`);
    }
    a.win(0, -1);
    if (i < h.length) { st.push(i); a.hot(i); t.say(`Bar ${x} may still grow to the right: put it on the stack.`); }
  }
  t.hide(a).hide(st);
  return best;
};
const monotonic: Runs = {
  'next-greater-element': run(mono, ['O(n)', 'O(n)'], { nums: [4, 1, 2, 5, 3] }, [5, 2, 5, -1, -1], (t, { nums }) => nextWalk(t, nums, (x, y) => x > y, 'larger', false, false)),
  'next-greater-element-2': run(`${mono} The array is a ring, so walk around twice.`, ['O(n)', 'O(n)'], { nums: [1, 2, 1] }, [2, -1, 2], (t, { nums }) => nextWalk(t, nums, (x, y) => x > y, 'larger', true, false), [[{ nums: [1, 2, 3, 4, 3] }, [2, 3, 4, -1, 4]]]),
  'next-smaller-element': run(mono, ['O(n)', 'O(n)'], { nums: [4, 8, 5, 2, 25] }, [2, 5, 2, -1, -1], (t, { nums }) => nextWalk(t, nums, (x, y) => x < y, 'smaller', false, false)),
  'daily-temperatures': run(`${mono} Here the answer is the distance, so store places instead of values.`, ['O(n)', 'O(n)'], { temperatures: [73, 74, 75, 71, 69, 72, 76, 73] }, [1, 1, 4, 2, 1, 1, 0, 0], (t, { temperatures }) => nextWalk(t, temperatures, (x, y) => x > y, 'warmer', false, true)),
  'asteroid-collision': run('Only a rock flying right followed by one flying left can collide. The ones flying right wait on the stack.', ['O(n)', 'O(n)'], { asteroids: [5, 10, -5, 8, -20, 3] }, [-20, 3], (t, { asteroids }) => {
    const a = t.arr('asteroids', asteroids), st = t.stack<number>('still flying');
    t.say('Positive flies right, negative flies left.');
    asteroids.forEach((x, i) => {
      a.at({ i }).hot(i);
      let alive = true;
      while (alive && x < 0 && st.size && st.top > 0) {
        const y = st.top;
        if (y < -x) { st.pop(); t.say(`${y} meets ${x}: the smaller ${y} explodes.`); } else { alive = false; if (y === -x) { st.pop(); t.say('Equal size: both explode.'); } else t.say(`${y} is larger: ${x} explodes.`); }
      }
      if (alive) { st.push(x); a.hot(i); t.say(`${x} flies on.`); }
    });
    return st.v;
  }, [[{ asteroids: [8, -8] }, []], [{ asteroids: [10, 2, -5] }, [10]]]),
  'sum-of-subarray-minimums': run('Turn the question around: instead of asking each subarray for its minimum, ask each element in how many subarrays it is the minimum. The nearest smaller neighbours give the limits.', ['O(n)', 'O(n)'], { arr: [3, 1, 2, 4] }, 17, (t, { arr }) => { const s = sumOf(t, arr, false) % 1_000_000_007; t.say(`The sum is ${s}.`); return s; }, [[{ arr: [11, 81, 94, 43, 3] }, 444], [{ arr: [2, 2] }, 6]]),
  'sum-of-subarray-ranges': run('Range = largest - smallest. So add up all the largest ones, add up all the smallest ones, and subtract.', ['O(n)', 'O(n)'], { nums: [4, -2, -3, 4, 1] }, 59, (t, { nums }) => { const hi = sumOf(t, nums, true), lo = sumOf(t, nums, false); t.let({ answer: hi - lo }).say(`${hi} - ${lo} = ${hi - lo}`); return hi - lo; }, [[{ nums: [1, 2, 3] }, 4], [{ nums: [1, 3, 3] }, 4]]),
  'remove-k-digits': run('A digit that is larger than the one after it makes the number big. Remove it as long as you may: earlier places count more.', ['O(n)', 'O(n)'], { num: '1432219', k: 3 }, '1219', (t, { num, k }) => {
    const a = t.chars('num', num), st = t.stack<string>('kept');
    t.let({ 'may remove': k }).say('Keep the digits rising as far as possible.');
    [...num].forEach((c, i) => {
      a.at({ i }).hot(i);
      while (k && st.size && st.top > c) { const d = st.pop(); k--; a.hot(i); t.let({ 'may remove': k }).say(`${d} > ${c}: remove the ${d}.`); }
      st.push(c); a.hot(i); t.say(`Keep ${c}.`);
    });
    while (k && st.size) { st.pop(); k--; t.let({ 'may remove': k }).say('The rest is rising, so cut from the end.'); }
    const r = st.v.join('').replace(/^0+/, '') || '0';
    t.let({ answer: r }).say('Drop zeros in front.');
    return r;
  }, [[{ num: '10200', k: 1 }, '200'], [{ num: '10', k: 2 }, '0']]),
  'sliding-window-maximum': run('A number is useless as soon as a larger one comes after it: it leaves the window earlier and never wins. Keep only the useful ones, in falling order. The front is the maximum.', ['O(n)', 'O(k)'], { nums: [1, 3, -1, -3, 5, 3, 6, 7], k: 3 }, [3, 3, 5, 5, 6, 7], (t, { nums, k }) => {
    const a = t.bars('nums', nums), q = t.queue<number>('useful', (i) => String(nums[i])), out = t.arr<number>('answer', []);
    t.let({ k }).say('The queue holds candidates, the largest in front.');
    nums.forEach((x, i) => {
      a.win(Math.max(0, i - k + 1), i).at({ i });
      if (q.size && q.v[0] <= i - k) { const g = q.shift(); t.say(`${nums[g]} has left the window.`); }
      while (q.size && nums[q.top] <= x) { const j = q.pop(); a.no(j); t.say(`${x} is at least as large as ${nums[j]}: ${nums[j]} can never win again.`); }
      q.push(i); a.hot(i);
      if (i >= k - 1) { out.push(nums[q.v[0]]); a.ok(q.v[0]); }
      t.say(i >= k - 1 ? `The maximum of this window is the front: ${nums[q.v[0]]}.` : `${x} is a candidate. The window is not full yet.`);
    });
    return out.v;
  }, [[{ nums: [1], k: 1 }, [1]]]),
  'trapping-rainwater': run('Water above a bar is as high as the lower of the two highest walls, left and right. Move the pointer on the lower side: its wall decides.', ['O(n)', 'O(1)'], { height: [4, 2, 0, 3, 2, 5] }, 9, (t, { height }) => {
    const a = t.bars('height', height), w = t.arr<number>('water', height.map(() => 0));
    let l = 0, r = height.length - 1, L = 0, R = 0, sum = 0;
    a.at({ l, r }); t.let({ 'left wall': L, 'right wall': R, water: sum }).say('Two pointers, and the highest wall seen from each side.');
    while (l < r) {
      const left = height[l] <= height[r], i = left ? l : r;
      const wall = left ? (L = Math.max(L, height[l])) : (R = Math.max(R, height[r])), d = wall - height[i];
      sum += d; w.set(i, d); a.hot(i);
      t.let({ 'left wall': L, 'right wall': R, water: sum }).say(`The ${left ? 'left' : 'right'} side is lower, so its wall ${wall} decides: ${wall} - ${height[i]} = ${d} water here.`);
      if (left) l++; else r--;
      a.at({ l, r });
    }
    return sum;
  }, [[{ height: [0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1] }, 6]]),
  'largest-rectangle-in-a-histogram': run('For each bar the widest rectangle ends where a lower bar comes. Keep rising bars on a stack; a lower bar settles everything that is higher.', ['O(n)', 'O(n)'], { heights: [2, 1, 5, 6, 2, 3] }, 10, (t, { heights }) => largest(t, heights), [[{ heights: [2, 4] }, 4]]),
  'maximum-rectangles': run('Stand on each row and look up: the ones above each other form bars. Every row is the histogram question.', ['O(rows × columns)', 'O(columns)'], { matrix: ['10100', '10111', '11111', '10010'] }, 6, (t, { matrix }) => {
    const g = t.grid('matrix', matrix.map((r) => [...r]));
    const h = Array(matrix[0].length).fill(0);
    let best = 0;
    matrix.forEach((row, r) => {
      [...row].forEach((c, k) => { h[k] = c === '1' ? h[k] + 1 : 0; });
      g.wipe().keep('win', ...h.flatMap((x, k) => Array.from({ length: x }, (_, i) => [r - i, k]))); t.say(`Row ${r}: the bars are ${h.join(', ')}. A 0 breaks a bar.`);
      best = Math.max(best, largest(t, [...h], `bars of row ${r}`)); t.let({ best });
    });
    t.say(`The largest rectangle has ${best} cells.`);
    return best;
  }, [[{ matrix: ['0'] }, 0]]),
  'stock-span-problem': run('How many days back was the price not higher? Days that are lower than today are covered by today: forget them, but keep their count.', ['O(1) on average', 'O(n)'], { prices: [100, 80, 60, 70, 60, 75, 85] }, [1, 1, 1, 2, 1, 4, 6], (t, { prices }) => {
    const a = t.bars('prices', prices), st = t.stack<[number, number]>('price × days', (p) => `${p[0]} × ${p[1]}`), out = t.arr<number>('span', []);
    t.say('Each entry stands for a price and the days it covers.');
    prices.forEach((p, i) => {
      let d = 1;
      a.at({ i });
      while (st.size && st.top[0] <= p) { const [q, k] = st.pop(); d += k; a.win(i - d + 1, i); t.say(`${q} ≤ ${p}: swallow its ${k} day${k > 1 ? 's' : ''}.`); }
      st.push([p, d]); out.push(d); a.win(i - d + 1, i, 'ok'); t.say(`Price ${p} covers ${d} day${d > 1 ? 's' : ''}.`);
    });
    return out.v;
  }),
  'celebrity-problem': run('Ask one question about two people: "does A know B?" Yes: A is no celebrity. No: B is no celebrity. Each question removes one person. Check the last one.', ['O(n)', 'O(1)'], { knows: [[1, 1, 0], [0, 1, 0], [1, 1, 1]] }, 1, (t, { knows }) => {
    const g = t.grid('knows (row knows column)', knows, { rows: knows.map((_, i) => i), cols: knows.map((_, i) => i) }), n = knows.length;
    let a = 0, b = n - 1;
    t.let({ a, b }).say('A celebrity is known by everybody and knows nobody else.');
    while (a < b) { g.hot([a, b]); const yes = knows[a][b] === 1; t.say(yes ? `${a} knows ${b}: ${a} is out.` : `${a} does not know ${b}: ${b} is out.`); if (yes) a++; else b--; t.let({ a, b }); }
    let ok = true;
    for (let i = 0; i < n; i++) if (i !== a) { if (knows[a][i]) { ok = false; g.no([a, i]); } else g.ok([a, i]); if (!knows[i][a]) { ok = false; g.no([i, a]); } else g.ok([i, a]); }
    t.say(ok ? `Check ${a}: knows nobody, known by all. The celebrity.` : `Check ${a}: it fails, so there is no celebrity.`);
    return ok ? a : -1;
  }, [[{ knows: [[1, 0], [0, 1]] }, -1]]),
  'number-of-greater-elements-to-the-right': run('For each question look only at the elements after the place and count the larger ones. For many questions you would sort from the right, as in counting inversions.', ['O(n) per question', 'O(1)'], { arr: [3, 4, 2, 7, 5, 8, 10, 6], indices: [0, 5] }, [6, 1], (t, { arr, indices }) => {
    const a = t.bars('arr', arr);
    t.say('Two questions, two walks.');
    return indices.map((k) => {
      let c = 0;
      a.win(k, k, 'gold'); t.let({ count: 0 }).say(`How many elements after ${arr[k]} are larger?`);
      for (let j = k + 1; j < arr.length; j++) { const y = arr[j] > arr[k]; if (y) { c++; a.keep('ok', j); } a.at({ j }).hot(j); t.let({ count: c }).say(y ? `${arr[j]} is larger: ${c}.` : `${arr[j]} is not.`); }
      return c;
    });
  }),
};

/* ---- caches ---- */
const cacheOps = ['put 1 1', 'put 2 2', 'get 1', 'put 3 3', 'get 2', 'put 4 4', 'get 1', 'get 3', 'get 4'];
const caches: Runs = {
  'lru-cache': run('A hash map finds an entry at once. A doubly linked list keeps the order of use: every touched entry moves to the front, the one at the back is thrown out.', ['O(1) each', 'O(capacity)'], { capacity: 2, ops: cacheOps }, [null, null, 1, null, -1, null, -1, 3, 4], (t, { capacity, ops: list }) => {
    const m = t.map<number, LNode>('key → node', (n) => String(n.val)), L = t.list('newest … oldest', { double: true });
    let order: LNode[] = [];
    const relink = () => { order.forEach((n, i) => { n.prev = order[i - 1] ?? null; n.next = order[i + 1] ?? null; }); L.tidy(order[0] ?? null); };
    t.let({ capacity }).say('Map for finding, list for the order.');
    const key = (n: LNode) => Number(String(n.val).split(':')[0]);
    return ops(t, list, ({ name, x, y }) => {
      const n = m.get(x);
      if (n) order = [n, ...order.filter((q) => q !== n)];
      if (name === 'get') { relink(); if (n) { L.ok(n); m.ok(x); } t.say(n ? `Key ${x} is there. It was just used: move it to the front.` : `Key ${x} is not in the map: -1.`); return n ? Number(String(n.val).split(':')[1]) : -1; }
      if (n) { n.val = `${x}:${y}`; relink(); L.hot(n); t.say(`Key ${x} exists: new value, move it to the front.`); return null; }
      if (order.length === capacity) { const dead = order.pop()!; L.no(dead); t.say(`Full. ${dead.val} was used longest ago: out.`); m.delete(key(dead)); }
      const f = L.add(`${x}:${y}`); order.unshift(f); m.set(x, f); relink(); L.hot(f); t.say(`Put ${x}:${y} in front.`);
      return null;
    });
  }),
  'lfu-cache': run('Throw out what was used least often. Keep one list per count and remember the smallest count; inside a list the oldest goes first.', ['O(1) each', 'O(capacity)'], { capacity: 2, ops: ['put 1 1', 'put 2 2', 'get 1', 'put 3 3', 'get 2', 'get 3', 'put 4 4', 'get 1', 'get 3', 'get 4'] }, [null, null, 1, null, -1, 3, null, -1, 3, 4], (t, { capacity, ops: list }) => {
    const val = new Map<number, number>(), uses = new Map<number, number>();
    const by = t.map<number, number[]>('uses → keys (oldest first)', (k) => k.join(', ')), show = t.map<number>('key → value');
    let low = 0;
    t.let({ capacity, 'smallest count': low }).say('Every entry sits in the list of its count.');
    const touch = (k: number) => {
      const c = uses.get(k)!, rest = by.get(c)!.filter((q) => q !== k);
      if (rest.length) by.v.set(c, rest); else { by.delete(c); if (low === c) low = c + 1; }
      uses.set(k, c + 1); by.set(c + 1, [...(by.get(c + 1) ?? []), k]);
    };
    return ops(t, list, ({ name, x, y }) => {
      if (name === 'get') { if (!val.has(x)) { t.say(`Key ${x} is not here: -1.`); return -1; } touch(x); show.ok(x); t.let({ 'smallest count': low }).say(`Key ${x} was used once more: it moves to list ${uses.get(x)}.`); return val.get(x)!; }
      if (!capacity) return null;
      if (val.has(x)) { val.set(x, y); show.set(x, y); touch(x); t.let({ 'smallest count': low }).say(`New value for ${x}; that counts as a use.`); return null; }
      if (val.size === capacity) { const l = by.get(low)!, dead = l[0]; if (l.length > 1) by.set(low, l.slice(1)); else by.delete(low); val.delete(dead); uses.delete(dead); show.delete(dead); t.say(`Full. List ${low} has the least used keys, and ${dead} is the oldest there: out.`); }
      val.set(x, y); uses.set(x, 1); show.set(x, y); by.set(1, [...(by.get(1) ?? []), x]); low = 1; t.let({ 'smallest count': 1 }).say(`Put ${x}:${y}. A new key starts with one use.`);
      return null;
    });
  }, [[{ capacity: 0, ops: ['put 0 0', 'get 0'] }, [null, -1]]]),
};

export default { ...build, ...expressions, ...monotonic, ...caches } satisfies Runs;
