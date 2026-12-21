import { run, type Runs, type Trace } from '../engine';

/* ---- sorting ---- */
const sorting: Runs = {
  'selection-sort': run('Find the smallest of the unsorted part and put it in front. After round i, the first i places are final.', ['O(n²)', 'O(1)'], { nums: [7, 4, 1, 5, 3] }, [1, 3, 4, 5, 7], (t, { nums }) => {
    const a = t.bars('nums', nums), n = nums.length;
    t.say('The left part will be sorted, the right part is still a mess.');
    for (let i = 0; i < n - 1; i++) {
      let min = i;
      for (let j = i + 1; j < n; j++) {
        const better = a.v[j] < a.v[min];
        a.at({ i, j }).hot(j, min);
        t.say(better ? `${a.v[j]} is smaller than ${a.v[min]}: remember it.` : `${a.v[j]} is not smaller than ${a.v[min]}.`);
        if (better) min = j;
      }
      a.swap(i, min).keep('ok', i);
      t.say(`${a.v[i]} is the smallest of the rest. It goes to place ${i}.`);
    }
    a.off().keep('ok', n - 1); t.say('Only the largest is left, so it is already in place.');
    return a.v;
  }),
  'bubble-sort': run('Compare neighbours and swap them when they are in the wrong order. Each round carries the largest number to the end, like a bubble.', ['O(n²), O(n) if already sorted', 'O(1)'], { nums: [5, 1, 4, 2, 3] }, [1, 2, 3, 4, 5], (t, { nums }) => {
    const a = t.bars('nums', nums);
    t.say('Walk from left to right and fix neighbours.');
    for (let end = nums.length - 1; end > 0; end--) {
      let swapped = false;
      for (let j = 0; j < end; j++) {
        a.at({ j });
        if (a.v[j] > a.v[j + 1]) { a.swap(j, j + 1); swapped = true; t.say(`${a.v[j + 1]} > ${a.v[j]}: swap.`); } else { a.ok(j, j + 1); t.say(`${a.v[j]} ≤ ${a.v[j + 1]}: leave them.`); }
      }
      a.keep('ok', end);
      t.say(`${a.v[end]} has reached its final place.`);
      if (!swapped) { a.win(0, nums.length - 1, 'ok'); t.say('A whole round without a swap: everything is sorted. Stop early.'); break; }
    }
    return a.v;
  }),
  'insertion-sorting': run('Like sorting cards in your hand: take the next card and move it left until its neighbour is not larger.', ['O(n²), O(n) if nearly sorted', 'O(1)'], { nums: [5, 2, 4, 6, 1] }, [1, 2, 4, 5, 6], (t, { nums }) => {
    const a = t.bars('nums', nums);
    a.keep('ok', 0); t.say('The first card alone is sorted.');
    for (let i = 1; i < nums.length; i++) {
      let j = i;
      a.at({ j }).hot(j); t.say(`Take ${a.v[i]} and find its place in the sorted part.`);
      while (j > 0 && a.v[j - 1] > a.v[j]) { a.swap(j - 1, j); j--; a.at({ j }); t.say(`${a.v[j + 1]} is larger, so ${a.v[j]} moves left.`); }
      a.win(0, i, 'ok').ok(j); t.say(`${a.v[j]} is in place. The first ${i + 1} are sorted.`);
    }
    return a.v;
  }),
  'merge-sorting': run('Cut in half until every piece has one element. Then merge: two sorted pieces become one by always taking the smaller front element.', ['O(n log n)', 'O(n)'], { nums: [5, 2, 8, 1, 6, 3] }, [1, 2, 3, 5, 6, 8], (t, { nums }) => {
    const a = t.bars('nums', nums), calls = t.stack('open calls');
    const sort = (l: number, r: number) => {
      if (l === r) return;
      const m = (l + r) >> 1;
      calls.push(`sort(${l}, ${r})`);
      a.win(l, r); t.say(`Split ${l}–${r} into ${l}–${m} and ${m + 1}–${r}.`);
      sort(l, m); sort(m + 1, r);
      const left = a.v.slice(l, m + 1), right = a.v.slice(m + 1, r + 1);
      const L = t.arr('left piece', left), R = t.arr('right piece', right);
      a.win(l, r); t.say('Both pieces are sorted. Merge them back.');
      let i = 0, j = 0;
      for (let k = l; k <= r; k++) {
        const useLeft = j >= right.length || (i < left.length && left[i] <= right[j]);
        const note = i >= left.length ? `The left piece is empty: take ${right[j]}.` : j >= right.length ? `The right piece is empty: take ${left[i]}.` : `${left[i]} or ${right[j]}? The smaller one goes next.`;
        L.at({ i }).hot(i); R.at({ j }).hot(j);
        a.set(k, useLeft ? left[i] : right[j]);
        t.say(note);
        if (useLeft) L.keep('dim', i++); else R.keep('dim', j++);
      }
      t.hide(L).hide(R);
      calls.pop();
    };
    sort(0, nums.length - 1);
    a.win(0, nums.length - 1, 'ok'); t.say('Sorted.');
    return a.v;
  }),
  'quick-sorting': run('Pick one element, the pivot. Put everything smaller on its left and everything larger on its right. The pivot is then final; do the same with both sides.', ['O(n log n) on average', 'O(log n)'], { nums: [4, 6, 2, 5, 1, 3] }, [1, 2, 3, 4, 5, 6], (t, { nums }) => {
    const a = t.bars('nums', nums), done: number[] = [];
    const sort = (lo: number, hi: number) => {
      if (lo > hi) return;
      if (lo === hi) { done.push(lo); a.keep('ok', lo); return; }
      const p = a.v[hi];
      let i = lo;
      a.win(lo, hi).keep('ok', ...done).keep('gold', hi).at({ i });
      t.say(`Pivot is ${p}. Pointer i marks where the next smaller number goes.`);
      for (let j = lo; j < hi; j++) {
        a.at({ i, j });
        if (a.v[j] < p) { a.swap(i, j); i++; a.at({ i }); t.say(`${a.v[i - 1]} < ${p}: move it to the front part.`); } else { a.hot(j); t.say(`${a.v[j]} ≥ ${p}: it stays behind.`); }
      }
      a.swap(i, hi).keep(null, hi).keep('ok', i); done.push(i); a.off('j');
      t.say(`Put the pivot between the two parts. ${p} never moves again.`);
      sort(lo, i - 1); sort(i + 1, hi);
    };
    sort(0, nums.length - 1);
    a.off().win(0, nums.length - 1, 'ok'); t.say('Every element has been a pivot or stands alone. Sorted.');
    return a.v;
  }),
  'recursive-bubble-sort': run('One round of bubble sort puts the largest at the end. After that the same problem is left with one element fewer, so call yourself.', ['O(n²)', 'O(n) for the calls'], { nums: [4, 3, 1, 2] }, [1, 2, 3, 4], (t, { nums }) => {
    const a = t.bars('nums', nums), calls = t.stack('open calls');
    const f = (n: number) => {
      calls.push(`bubble(${n})`);
      if (n <= 1) { a.keep('ok', 0).off(); t.say('One element is always sorted. The calls finish.'); calls.pop(); return; }
      t.say(`One round over the first ${n} elements.`);
      for (let j = 0; j < n - 1; j++) {
        a.at({ j });
        if (a.v[j] > a.v[j + 1]) { a.swap(j, j + 1); t.say(`Swap ${a.v[j + 1]} and ${a.v[j]}.`); } else { a.ok(j, j + 1); t.say(`${a.v[j]} ≤ ${a.v[j + 1]}: fine.`); }
      }
      a.keep('ok', n - 1); t.say(`${a.v[n - 1]} is final. The rest is a smaller version of the same problem.`);
      f(n - 1);
      calls.pop();
    };
    f(nums.length);
    return a.v;
  }),
  'recursive-insertion-sort': run('Trust the call to sort the first n - 1 elements. Then only the last one has to find its place.', ['O(n²)', 'O(n) for the calls'], { nums: [4, 1, 3, 2] }, [1, 2, 3, 4], (t, { nums }) => {
    const a = t.bars('nums', nums), calls = t.stack('open calls');
    const f = (n: number) => {
      calls.push(`insert(${n})`);
      if (n <= 1) { a.keep('ok', 0); t.say('One element is sorted. Now the calls insert the others.'); calls.pop(); return; }
      t.say(`First sort the ${n - 1} elements before it.`);
      f(n - 1);
      let j = n - 1;
      a.at({ j }).hot(j); t.say(`Insert ${a.v[j]} into the sorted part.`);
      while (j > 0 && a.v[j - 1] > a.v[j]) { a.swap(j - 1, j); j--; a.at({ j }); t.say(`Move ${a.v[j]} one place to the left.`); }
      a.win(0, n - 1, 'ok'); t.say(`The first ${n} are sorted.`);
      calls.pop();
    };
    f(nums.length);
    return a.v;
  }),
};

/* ---- array fundamentals ---- */
const flip = (a: ReturnType<Trace['arr']>, t: Trace, l: number, r: number, note: string) => {
  a.win(l, r).at({ l, r }); t.say(note);
  while (l < r) { a.swap(l, r); a.at({ l: l + 1, r: r - 1 }); t.say(`Swap ${a.v[r]} and ${a.v[l]}.`); l++; r--; }
};
const rotate = (t: Trace, nums: number[], k: number) => {
  const a = t.arr<string | number>('nums', nums), n = nums.length;
  k = n ? k % n : 0;
  if (!k) { t.let({ k }).say('Turning by a full round changes nothing.'); return a.v; }
  t.let({ k }).say('Three reversals do it without a second array.');
  return { a, n, k };
};
const basics: Runs = {
  'linear-search': run('No order, no trick: look at one element after the other until you find it.', ['O(n)', 'O(1)'], { nums: [8, 3, 5, 9, 1], target: 9 }, 3, (t, { nums, target }) => {
    const a = t.arr('nums', nums);
    t.let({ target }).say('Start at the front.');
    for (let i = 0; i < nums.length; i++) {
      a.at({ i });
      if (nums[i] === target) { a.ok(i); t.say(`Found ${target} at index ${i}.`); return i; }
      a.keep('dim', i).no(i); t.say(`${nums[i]} is not it.`);
    }
    t.say('Reached the end without finding it.');
    return -1;
  }, [[{ nums: [1], target: 2 }, -1]]),
  'largest-element': run('Assume the first is the largest and let every other element try to beat it.', ['O(n)', 'O(1)'], { nums: [3, 8, 2, 10, 6] }, 10, (t, { nums }) => {
    const a = t.bars('nums', nums);
    let best = 0;
    a.keep('gold', 0); t.let({ largest: nums[0] }).say(`${nums[0]} is the largest so far.`);
    for (let i = 1; i < nums.length; i++) {
      const better = nums[i] > nums[best];
      a.at({ i }).hot(i);
      if (better) { a.keep(null, best).keep('gold', i); best = i; }
      t.let({ largest: nums[best] }).say(better ? `${nums[i]} takes over.` : `${nums[i]} is not larger.`);
    }
    return nums[best];
  }, [[{ nums: [-4, -2] }, -2]]),
  'second-largest-element': run('Remember two values. When a new largest appears, the old largest becomes the second. Equal values do not count.', ['O(n)', 'O(1)'], { nums: [8, 8, 7, 6, 9, 5] }, 8, (t, { nums }) => {
    const a = t.bars('nums', nums);
    let top = -Infinity, second = -Infinity;
    t.let({ largest: top, second }).say('Nothing seen yet.');
    nums.forEach((x, i) => {
      a.at({ i }).hot(i);
      const note = x > top ? `${x} is the new largest; the old one moves to second place.` : x < top && x > second ? `${x} is between the two: new second.` : x === top ? `${x} equals the largest, so it does not count.` : `${x} is too small.`;
      if (x > top) { second = top; top = x; } else if (x < top && x > second) second = x;
      t.let({ largest: top, second }).say(note);
    });
    return second === -Infinity ? -1 : second;
  }, [[{ nums: [10, 10] }, -1]]),
  'maximum-consecutive-ones': run('Count while you see ones. A zero sets the counter back to 0. Remember the best count.', ['O(n)', 'O(1)'], { nums: [1, 1, 0, 1, 1, 1, 0] }, 3, (t, { nums }) => {
    const a = t.arr('nums', nums);
    let run1 = 0, best = 0;
    t.let({ run: 0, best: 0 }).say('Both counters start at 0.');
    nums.forEach((x, i) => {
      run1 = x === 1 ? run1 + 1 : 0;
      best = Math.max(best, run1);
      a.win(i - run1 + 1, i, 'ok').at({ i });
      if (!x) a.no(i);
      t.let({ run: run1, best }).say(x === 1 ? `A one: the run is ${run1} long.` : 'A zero breaks the run.');
    });
    return best;
  }),
  'left-rotate-array-by-one': run('Save the first element, move everyone one step left, put the saved one at the end.', ['O(n)', 'O(1)'], { nums: [1, 2, 3, 4, 5] }, [2, 3, 4, 5, 1], (t, { nums }) => {
    const a = t.arr('nums', nums), first = nums[0];
    a.hot(0); t.let({ saved: first }).say(`Save ${first}, because its place is overwritten first.`);
    for (let i = 1; i < nums.length; i++) { a.set(i - 1, a.v[i]).at({ i }); t.say(`${a.v[i]} moves one step left.`); }
    a.set(nums.length - 1, first).off(); t.say(`Put ${first} at the end.`);
    return a.v;
  }),
  'left-rotate-array': run('Reverse the first k, reverse the rest, then reverse everything. Each part ends up in the right order again, but on the other side.', ['O(n)', 'O(1)'], { nums: [1, 2, 3, 4, 5, 6], k: 2 }, [3, 4, 5, 6, 1, 2], (t, { nums, k }) => {
    const s = rotate(t, nums, k);
    if (Array.isArray(s)) return s;
    flip(s.a, t, 0, s.k - 1, `Reverse the first ${s.k}.`);
    flip(s.a, t, s.k, s.n - 1, 'Reverse the rest.');
    flip(s.a, t, 0, s.n - 1, 'Reverse everything.');
    s.a.off().win(0, s.n - 1, 'ok'); t.say(`Turned left by ${s.k}.`);
    return s.a.v;
  }, [[{ nums: [1, 2, 3], k: 4 }, [2, 3, 1]]]),
  'rotate-array': run('Turning right by k: reverse everything, then reverse the first k and the rest separately.', ['O(n)', 'O(1)'], { nums: [1, 2, 3, 4, 5, 6, 7], k: 3 }, [5, 6, 7, 1, 2, 3, 4], (t, { nums, k }) => {
    const s = rotate(t, nums, k);
    if (Array.isArray(s)) return s;
    flip(s.a, t, 0, s.n - 1, 'Reverse everything. The last k are now in front, but backwards.');
    flip(s.a, t, 0, s.k - 1, `Reverse the first ${s.k} to repair them.`);
    flip(s.a, t, s.k, s.n - 1, 'Reverse the rest to repair it.');
    s.a.off().win(0, s.n - 1, 'ok'); t.say(`Turned right by ${s.k}.`);
    return s.a.v;
  }, [[{ nums: [-1], k: 2 }, [-1]]]),
};

/* ---- logic building ---- */
const logic: Runs = {
  'move-zeros-to-end': run('Pointer w marks the place for the next number that is not zero. Walk through, and swap each such number to w.', ['O(n)', 'O(1)'], { nums: [0, 1, 0, 3, 12] }, [1, 3, 12, 0, 0], (t, { nums }) => {
    const a = t.arr('nums', nums);
    let w = 0;
    a.at({ w }); t.say('w is where the next non-zero belongs.');
    for (let i = 0; i < nums.length; i++) {
      a.at({ i });
      if (a.v[i] === 0) { a.hot(i); t.say('A zero: walk on, w waits.'); continue; }
      a.swap(w, i).keep('ok', w); t.say(`${a.v[w]} is not zero: swap it to w.`);
      w++; a.at({ w });
    }
    return a.v;
  }, [[{ nums: [0] }, [0]]]),
  'remove-duplicates-from-sorted-array': run('Equal numbers stand next to each other. Pointer k holds the last unique one; a different number goes to k + 1.', ['O(n)', 'O(1)'], { nums: [0, 0, 1, 1, 2, 3, 3] }, 4, (t, { nums }) => {
    const a = t.arr('nums', nums);
    let k = 0;
    a.keep('ok', 0).at({ k }); t.say('The first number is always unique.');
    for (let i = 1; i < nums.length; i++) {
      a.at({ i });
      if (a.v[i] === a.v[k]) { a.hot(i); t.say(`${a.v[i]} is a repeat, skip it.`); continue; }
      k++; a.set(k, a.v[i]).keep('ok', k).at({ k }); t.say(`${a.v[i]} is new: write it to place ${k}.`);
    }
    t.let({ unique: k + 1 }).say(`The first ${k + 1} places hold the unique numbers.`);
    return k + 1;
  }, [[{ nums: [1, 1, 2] }, 2]]),
  'find-missing-number': run('The numbers 0 to n add up to n(n + 1) / 2. The difference to the real sum is the missing one.', ['O(n)', 'O(1)'], { nums: [3, 0, 1, 5, 2] }, 4, (t, { nums }) => {
    const a = t.arr('nums', nums), n = nums.length;
    let left = (n * (n + 1)) / 2;
    t.let({ n, left }).say(`With nothing missing, 0 to ${n} would add up to ${left}.`);
    nums.forEach((x, i) => { left -= x; a.at({ i }).hot(i); t.let({ left }).say(`Take away ${x}.`); });
    t.say(`${left} was never taken away: it is missing.`);
    return left;
  }, [[{ nums: [9, 6, 4, 2, 3, 5, 7, 0, 1] }, 8]]),
  'union-of-two-sorted-arrays': run('Both are sorted, so the next result is always the smaller front element. Skip it when it equals the last one written.', ['O(n + m)', 'O(n + m) for the answer'], { a: [1, 2, 3, 4, 5], b: [2, 3, 4, 6] }, [1, 2, 3, 4, 5, 6], (t, input) => {
    const a = t.arr('a', input.a), b = t.arr('b', input.b), out = t.arr<number>('union', []);
    let i = 0, j = 0;
    a.at({ i }); b.at({ j }); t.say('One pointer in each array.');
    while (i < a.v.length || j < b.v.length) {
      const useA = j >= b.v.length || (i < a.v.length && a.v[i] <= b.v[j]);
      const x = useA ? a.v[i] : b.v[j];
      if (useA) a.hot(i); else b.hot(j);
      const isNew = out.v[out.v.length - 1] !== x;
      if (isNew) out.push(x);
      t.say(isNew ? `${x} is the smaller front element: write it.` : `${x} was just written, skip it.`);
      if (useA) a.keep('dim', i++).at({ i }); else b.keep('dim', j++).at({ j });
    }
    return out.v;
  }),
  'intersection-of-two-sorted-arrays': run('Compare the two front elements. Equal: take it. Otherwise the smaller one can never find a partner, so move past it.', ['O(n + m)', 'O(1) besides the answer'], { a: [1, 2, 2, 3, 5], b: [2, 2, 3, 6] }, [2, 2, 3], (t, input) => {
    const a = t.arr('a', input.a), b = t.arr('b', input.b), out = t.arr<number>('both', []);
    let i = 0, j = 0;
    a.at({ i }); b.at({ j }); t.say('One pointer in each array.');
    while (i < a.v.length && j < b.v.length) {
      const x = a.v[i], y = b.v[j];
      if (x === y) { a.ok(i); b.ok(j); out.push(x); t.say(`${x} is in both: take it, move both.`); i++; j++; }
      else if (x < y) { a.no(i); b.hot(j); t.say(`${x} < ${y}: everything left in b is larger, so ${x} is out.`); a.keep('dim', i++); }
      else { b.no(j); a.hot(i); t.say(`${y} < ${x}: ${y} is out.`); b.keep('dim', j++); }
      a.at({ i }); b.at({ j });
    }
    t.say('One array is finished, so nothing more can be in both.');
    return out.v;
  }),
};

/* ---- the famous medium and hard ones ---- */
const nextPerm = (t: Trace, nums: number[]) => {
  const a = t.arr('nums', nums);
  let i = nums.length - 2;
  t.say('Find the next larger arrangement. Change as far to the right as possible.');
  while (i >= 0 && a.v[i] >= a.v[i + 1]) { a.at({ i }).hot(i, i + 1); t.say(`${a.v[i]} ≥ ${a.v[i + 1]}: this end is already as large as it gets.`); i--; }
  if (i >= 0) {
    a.at({ i }).ok(i).keep('gold', i); t.say(`${a.v[i]} < ${a.v[i + 1]}: this is the number to raise.`);
    let j = nums.length - 1;
    while (a.v[j] <= a.v[i]) j--;
    a.at({ j }).hot(j); t.say(`${a.v[j]} is the smallest number to the right that is larger.`);
    a.swap(i, j).keep(null, i).keep('ok', i); t.say('Swap them.');
  } else t.say('No place to raise anything: this is the largest arrangement. Start again from the smallest.');
  for (let l = i + 1, r = nums.length - 1; l < r; l++, r--) { a.swap(l, r).off(); t.say('The end is in falling order. Turn it around to make it as small as possible.'); }
  return a.v;
};
const spiral = (t: Trace, m: number[][]) => {
  const g = t.grid('matrix', m), out = t.arr<number>('answer', []);
  let top = 0, bottom = m.length - 1, left = 0, right = m[0].length - 1;
  t.say('Walk along the border, then make the border smaller.');
  const take = (cells: number[][], note: string) => { for (const [r, c] of cells) out.v.push(m[r][c]); g.keep('ok', ...cells).hot(...cells); t.let({ top, bottom, left, right }).say(note); };
  const line = (a: number, b: number) => Array.from({ length: Math.abs(a - b) + 1 }, (_, i) => a + Math.sign(b - a) * i);
  while (top <= bottom && left <= right) {
    take(line(left, right).map((c) => [top, c]), 'Top row, to the right. The top wall moves down.'); top++;
    if (top > bottom) break;
    take(line(top, bottom).map((r) => [r, right]), 'Right column, down. The right wall moves in.'); right--;
    if (left > right) break;
    take(line(right, left).map((c) => [bottom, c]), 'Bottom row, to the left. The bottom wall moves up.'); bottom--;
    if (top > bottom) break;
    take(line(bottom, top).map((r) => [r, left]), 'Left column, up. The left wall moves in.'); left++;
  }
  return out.v;
};
const sums = (t: Trace, nums: number[], target: number, size: 3 | 4) => {
  const a = t.arr('sorted', [...nums].sort((x, y) => x - y)), out = t.text('found'), n = nums.length, res: number[][] = [];
  t.let({ target }).say('Sort first. Then equal numbers stand together, and two pointers can work.');
  const pair = (from: number, fixed: number[]) => {
    let l = from, r = n - 1;
    while (l < r) {
      const sum = fixed.reduce((s, k) => s + a.v[k], 0) + a.v[l] + a.v[r];
      a.at({ l, r }).hot(l, r); t.let({ sum });
      if (sum === target) {
        const hit = [...fixed.map((k) => a.v[k]), a.v[l], a.v[r]];
        res.push(hit); out.push(hit.join(', ')); a.ok(l, r); t.say(`Sum ${sum}: found ${hit.join(', ')}.`);
        l++; r--;
        while (l < r && a.v[l] === a.v[l - 1]) l++;
        while (l < r && a.v[r] === a.v[r + 1]) r--;
      } else if (sum < target) { t.say(`${sum} is too small: move l to a larger number.`); l++; } else { t.say(`${sum} is too large: move r to a smaller number.`); r--; }
    }
  };
  for (let i = 0; i < n - size + 1; i++) {
    if (i && a.v[i] === a.v[i - 1]) continue;
    a.win(i, i, 'gold').off(); t.say(`Fix ${a.v[i]}. (Repeats are skipped, so no answer appears twice.)`);
    if (size === 3) { pair(i + 1, [i]); continue; }
    for (let j = i + 1; j < n - 2; j++) {
      if (j > i + 1 && a.v[j] === a.v[j - 1]) continue;
      a.win(i, i, 'gold').keep('gold', j); pair(j + 1, [i, j]);
    }
  }
  return res;
};

const famous: Runs = {
  'majority-element-i': run('Moore voting: a different number cancels one vote. The majority has more than half of the votes, so it cannot be cancelled completely.', ['O(n)', 'O(1)'], { nums: [2, 2, 1, 1, 1, 2, 2] }, 2, (t, { nums }) => {
    const a = t.arr('nums', nums);
    let who = nums[0], votes = 0;
    t.say('Hold one candidate and a number of votes.');
    nums.forEach((x, i) => {
      a.at({ i });
      let note;
      if (!votes) { who = x; votes = 1; a.ok(i); note = `No votes left: ${x} becomes the candidate.`; }
      else if (x === who) { votes++; a.ok(i); note = `${x} votes for itself.`; } else { votes--; a.no(i); note = `${x} is different and cancels one vote.`; }
      t.let({ candidate: who, votes }).say(note);
    });
    t.say(`${who} could not be cancelled. It is the majority.`);
    return who;
  }, [[{ nums: [3, 2, 3] }, 3]]),
  'leaders-in-an-array': run('A leader is larger than everything to its right. Walk from the right and keep the largest number seen; whoever beats it is a leader.', ['O(n)', 'O(1) besides the answer'], { nums: [10, 22, 12, 3, 0, 6] }, [22, 12, 6], (t, { nums }) => {
    const a = t.bars('nums', nums), out: number[] = [];
    let max = -Infinity;
    t.let({ 'largest to the right': max }).say('Nothing stands to the right of the last element.');
    for (let i = nums.length - 1; i >= 0; i--) {
      a.at({ i });
      const lead = nums[i] > max;
      if (lead) { max = nums[i]; out.unshift(nums[i]); a.keep('gold', i); } else a.no(i);
      t.let({ 'largest to the right': max }).say(lead ? `${nums[i]} is larger than everything after it: a leader.` : `${nums[i]} is hidden behind ${max}.`);
    }
    return out;
  }),
  'rearrange-array-elements-by-sign': run('Positive numbers belong to the even places, negative ones to the odd places. Keep one pointer for each and fill a new array.', ['O(n)', 'O(n)'], { nums: [3, 1, -2, -5, 2, -4] }, [3, -2, 1, -5, 2, -4], (t, { nums }) => {
    const a = t.arr('nums', nums), out = t.arr<string | number>('answer', nums.map(() => ''));
    let pos = 0, neg = 1;
    out.at({ pos, neg }); t.say('pos starts at 0, neg at 1. Both jump by 2.');
    nums.forEach((x, i) => {
      a.at({ i }).hot(i);
      if (x > 0) { out.set(pos, x); pos += 2; } else { out.set(neg, x); neg += 2; }
      out.at({ pos, neg }); t.say(`${x} is ${x > 0 ? 'positive: next even place' : 'negative: next odd place'}.`);
    });
    return out.v;
  }),
  'print-the-matrix-in-spiral-manner': run('Four walls: top, right, bottom, left. Walk along one wall, then move that wall inwards.', ['O(rows × columns)', 'O(1) besides the answer'], { matrix: [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12]] }, [1, 2, 3, 4, 8, 12, 11, 10, 9, 5, 6, 7], (t, { matrix }) => spiral(t, matrix), [[{ matrix: [[1, 2, 3], [4, 5, 6], [7, 8, 9]] }, [1, 2, 3, 6, 9, 8, 7, 4, 5]], [{ matrix: [[1], [2]] }, [1, 2]]]),
  'pascals-triangle-i': run('One single value of Pascal\'s triangle is "r choose c". Multiply and divide step by step, so the numbers stay small.', ['O(c)', 'O(1)'], { r: 5, c: 3 }, 6, (t, { r, c }) => {
    let res = 1;
    t.let({ row: r, column: c, value: res }).say(`Row ${r}, column ${c} (counted from 1) is ${r - 1} choose ${c - 1}.`);
    for (let i = 0; i < c - 1; i++) { const was = res; res = (res * (r - 1 - i)) / (i + 1); t.let({ value: res }).say(`${was} × ${r - 1 - i} ÷ ${i + 1} = ${res}`); }
    return res;
  }, [[{ r: 1, c: 1 }, 1]]),
  'pascals-triangle-ii': run('Build one row in place. Going from right to left means the old value on the left is still there when you need it.', ['O(n²)', 'O(n)'], { rowIndex: 4 }, [1, 4, 6, 4, 1], (t, { rowIndex }) => {
    const a = t.arr<number>('row', [1]);
    t.say('Row 0 is just 1.');
    for (let i = 1; i <= rowIndex; i++) {
      a.push(1); t.say(`Row ${i}: add a 1 at the end.`);
      for (let j = i - 1; j > 0; j--) { const l = a.v[j - 1], x = a.v[j]; a.set(j, l + x).at({ j }); t.say(`${l} + ${x} = ${l + x}`); }
    }
    return a.v;
  }, [[{ rowIndex: 0 }, [1]]]),
  'pascals-triangle-iii': run('Each inner number is the sum of the two above it. The edges are always 1.', ['O(n²)', 'O(1) besides the answer'], { numRows: 5 }, [[1], [1, 1], [1, 2, 1], [1, 3, 3, 1], [1, 4, 6, 4, 1]], (t, { numRows }) => {
    const g = t.grid<number>('triangle', []);
    for (let r = 0; r < numRows; r++) {
      g.v.push(Array(r + 1).fill(1)); g.hot([r, 0], [r, r]); t.say(`Row ${r + 1} starts and ends with 1.`);
      for (let c = 1; c < r; c++) { g.ok([r - 1, c - 1], [r - 1, c]).set(r, c, g.v[r - 1][c - 1] + g.v[r - 1][c]); t.say(`${g.v[r - 1][c - 1]} + ${g.v[r - 1][c]} = ${g.v[r][c]}`); }
    }
    return g.v;
  }),
  'rotate-matrix-by-90-degrees': run('Two simple steps make a turn: mirror along the diagonal (rows become columns), then reverse each row.', ['O(n²)', 'O(1)'], { matrix: [[1, 2, 3], [4, 5, 6], [7, 8, 9]] }, [[7, 4, 1], [8, 5, 2], [9, 6, 3]], (t, { matrix }) => {
    const g = t.grid('matrix', matrix), n = matrix.length;
    const swap = (a: [number, number], b: [number, number]) => { const x = g.v[a[0]][a[1]]; g.set(a[0], a[1], g.v[b[0]][b[1]]).set(b[0], b[1], x); };
    g.hot(...matrix.map((_, i) => [i, i])); t.say('Step 1: mirror along this diagonal.');
    for (let r = 0; r < n; r++) for (let c = r + 1; c < n; c++) { swap([r, c], [c, r]); t.say(`Swap ${g.v[c][r]} and ${g.v[r][c]}.`); }
    t.say('Rows have become columns. Step 2: reverse each row.');
    for (let r = 0; r < n; r++) { for (let l = 0, e = n - 1; l < e; l++, e--) swap([r, l], [r, e]); g.keep('ok', ...g.v[r].map((_, c) => [r, c])); t.say(`Row ${r} reversed.`); }
    return g.v;
  }),
  'set-matrix-zeroes': run('Use the first row and the first column as notepads: a zero there means "this column / row must become zero". One extra flag for the first column itself.', ['O(rows × columns)', 'O(1)'], { matrix: [[1, 1, 1, 1], [1, 0, 1, 1], [1, 1, 0, 1]] }, [[1, 0, 0, 1], [0, 0, 0, 0], [0, 0, 0, 0]], (t, { matrix }) => {
    const g = t.grid('matrix', matrix), R = matrix.length, C = matrix[0].length;
    let firstCol = false;
    t.let({ firstCol }).say('First collect notes, do not write zeros yet: new zeros would be mistaken for old ones.');
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (g.v[r][c] === 0) {
      if (c === 0) firstCol = true; else { g.set(0, c, 0); }
      if (c > 0 || r > 0) g.set(r, 0, 0);
      g.no([r, c]); t.let({ firstCol }).say(`Zero at (${r}, ${c}): note it at the start of its row and column.`);
    }
    for (let r = R - 1; r >= 0; r--) {
      for (let c = C - 1; c >= 1; c--) if (g.v[r][0] === 0 || g.v[0][c] === 0) { g.v[r][c] = 0; g.hot([r, c]); }
      if (firstCol) g.v[r][0] = 0;
      t.say(`Row ${r}: a cell becomes 0 when its row note or its column note is 0. Going upwards keeps the notes alive until the end.`);
    }
    return g.v;
  }, [[{ matrix: [[0, 1, 2, 0], [3, 4, 5, 2], [1, 3, 1, 5]] }, [[0, 0, 0, 0], [0, 4, 5, 0], [0, 3, 1, 0]]], [{ matrix: [[1, 2], [0, 3]] }, [[0, 2], [0, 0]]]]),
  'two-sum': run('For each number you know exactly which partner it needs: target - x. Remember what you have seen in a map, and ask for the partner.', ['O(n)', 'O(n)'], { nums: [3, 2, 9, 11, 7], target: 9 }, [1, 4], (t, { nums, target }) => {
    const a = t.arr('nums', nums), seen = t.map<number>('seen: number → index');
    t.let({ target }).say('Instead of trying all pairs, remember every number with its index.');
    for (let i = 0; i < nums.length; i++) {
      const need = target - nums[i];
      a.at({ i }).hot(i); t.let({ need });
      if (seen.has(need)) { a.ok(i, seen.get(need)!); seen.ok(need); t.say(`${nums[i]} needs ${need}, and ${need} was seen at index ${seen.get(need)}. Done.`); return [seen.get(need), i]; }
      seen.set(nums[i], i); t.say(`${nums[i]} needs ${need}: not seen yet. Remember ${nums[i]}.`);
    }
    return [];
  }, [[{ nums: [3, 3], target: 6 }, [0, 1]]]),
  '3-sum': run('Fix one number, then find a pair for it with two pointers. That works because the array is sorted: a sum too small moves the left pointer, too large moves the right one.', ['O(n²)', 'O(1) besides the answer'], { nums: [-1, 0, 1, 2, -1, -4] }, [[-1, -1, 2], [-1, 0, 1]], (t, { nums }) => sums(t, nums, 0, 3), [[{ nums: [0, 0, 0, 0] }, [[0, 0, 0]]], [{ nums: [0, 1, 1] }, []]]),
  '4-sum': run('The same as 3 sum with one more loop: fix two numbers, two pointers find the other two.', ['O(n³)', 'O(1) besides the answer'], { nums: [1, 0, -1, 0, -2, 2], target: 0 }, [[-2, -1, 1, 2], [-2, 0, 0, 2], [-1, 0, 0, 1]], (t, { nums, target }) => sums(t, nums, target, 4), [[{ nums: [2, 2, 2, 2, 2], target: 8 }, [[2, 2, 2, 2]]]]),
  'sort-an-array-of-0s-1s-and-2s': run('Dutch flag: three pointers split the array into zeros, ones, unknown, twos. Look at the first unknown one and send it to its side.', ['O(n)', 'O(1)'], { nums: [2, 0, 2, 1, 1, 0] }, [0, 0, 1, 1, 2, 2], (t, { nums }) => {
    const a = t.arr('nums', nums);
    let low = 0, mid = 0, high = nums.length - 1;
    a.at({ low, mid, high }); t.say('Everything between mid and high is unknown.');
    while (mid <= high) {
      const x = a.v[mid];
      if (x === 0) { a.swap(low, mid); a.keep('ok', low); t.say('A 0: swap it to low. Both pointers move on.'); low++; mid++; }
      else if (x === 1) { a.hot(mid); t.say('A 1 is already in the middle part. Move mid.'); mid++; }
      else { a.swap(mid, high); a.keep('gold', high); t.say('A 2: swap it to high. mid stays, because the number that came back is still unknown.'); high--; }
      a.at({ low, mid, high });
    }
    a.off(); t.say('No unknown numbers left. Sorted in one walk.');
    return a.v;
  }, [[{ nums: [2, 0, 1] }, [0, 1, 2]]]),
  'kadanes-algorithm': run('At each number decide: is the sum so far a help or a burden? If it is negative, throw it away and start fresh here.', ['O(n)', 'O(1)'], { nums: [-2, 1, -3, 4, -1, 2, 1, -5, 4] }, 6, (t, { nums }) => {
    const a = t.arr('nums', nums);
    let sum = 0, best = -Infinity, start = 0, l = 0, r = 0;
    t.let({ sum, best }).say('sum is the best sum that ends exactly here.');
    nums.forEach((x, i) => {
      const fresh = sum < 0 || i === 0;
      if (fresh) { sum = x; start = i; } else sum += x;
      const better = sum > best;
      if (better) { best = sum; l = start; r = i; }
      a.win(start, i).at({ i }).hot(i);
      t.let({ sum, best }).say(`${fresh ? `Start fresh with ${x}.` : `Add ${x}: the sum is ${sum}.`}${better ? ' New best!' : ''}`);
    });
    a.off().win(l, r, 'ok'); t.say(`The best part is from index ${l} to ${r}, with sum ${best}.`);
    return best;
  }, [[{ nums: [-3, -1] }, -1]]),
  'next-permutation': run('From the right, find the first number that can be raised. Swap it with the smallest larger number after it, and turn the end around so it is as small as possible.', ['O(n)', 'O(1)'], { nums: [2, 1, 5, 4, 3, 0, 0] }, [2, 3, 0, 0, 1, 4, 5], (t, { nums }) => nextPerm(t, nums), [[{ nums: [3, 2, 1] }, [1, 2, 3]], [{ nums: [1, 1, 5] }, [1, 5, 1]]]),
  'majority-element-ii': run('More than a third can be true for at most two numbers. So hold two candidates; a third, different number cancels one vote of each. Count again at the end.', ['O(n)', 'O(1)'], { nums: [1, 1, 1, 3, 3, 2, 2, 2] }, [1, 2], (t, { nums }) => {
    const a = t.arr('nums', nums);
    let x = NaN, y = NaN, cx = 0, cy = 0;
    const show = () => t.let({ 'candidate 1': cx ? x : '-', 'votes 1': cx, 'candidate 2': cy ? y : '-', 'votes 2': cy });
    show().say('Two chairs for candidates.');
    nums.forEach((v, i) => {
      a.at({ i });
      let note;
      if (cx && v === x) { cx++; note = `${v} votes for candidate 1.`; } else if (cy && v === y) { cy++; note = `${v} votes for candidate 2.`; }
      else if (!cx) { x = v; cx = 1; note = `Chair 1 is free: ${v} sits down.`; } else if (!cy) { y = v; cy = 1; note = `Chair 2 is free: ${v} sits down.`; }
      else { cx--; cy--; note = `${v} is a third number: it cancels one vote of both.`; }
      a.hot(i); show().say(note);
    });
    const out = [...new Set([x, y])].filter((v) => nums.filter((k) => k === v).length > nums.length / 3).sort((p, q) => p - q);
    nums.forEach((v, i) => out.includes(v) && a.keep('ok', i));
    a.off(); t.say(`Count the candidates again to be sure. More than ${Math.floor(nums.length / 3)} times: ${out.join(' and ') || 'nobody'}.`);
    return out;
  }, [[{ nums: [3, 2, 3] }, [3]], [{ nums: [1, 2, 3] }, []]]),
  'find-the-repeating-and-missing-number': run('Two unknowns need two equations: the sum gives (repeating - missing), the sum of squares gives (repeating² - missing²).', ['O(n)', 'O(1)'], { nums: [3, 5, 4, 1, 1] }, [1, 2], (t, { nums }) => {
    const a = t.arr('nums', nums);
    let d = 0, q = 0;
    t.say('Compare the array with the perfect list 1, 2, …, n.');
    nums.forEach((x, i) => { d += x - (i + 1); q += x * x - (i + 1) ** 2; a.at({ i }).hot(i); t.let({ 'sum difference': d, 'square difference': q }).say(`Add ${x} and ${x}², take away ${i + 1} and ${i + 1}².`); });
    const plus = q / d, rep = (plus + d) / 2, mis = plus - rep;
    t.let({ 'r - m': d, 'r + m': plus }).say(`r - m = ${d} and r² - m² = ${q}, so r + m = ${q} ÷ ${d} = ${plus}.`);
    t.let({ repeating: rep, missing: mis }).say(`Add the two equations: r = ${rep}, and so m = ${mis}.`);
    return [rep, mis];
  }, [[{ nums: [1, 2, 3, 6, 7, 5, 7] }, [7, 4]]]),
  'count-inversions': run('An inversion is a larger number standing before a smaller one. While merging two sorted halves: if the right front is smaller, it jumps over everything left in the left half. Count them all at once.', ['O(n log n)', 'O(n)'], { nums: [2, 3, 7, 1, 3, 5] }, 5, (t, { nums }) => {
    const a = t.bars('nums', nums);
    let total = 0;
    t.let({ inversions: 0 }).say('Merge sort, with one extra line for counting.');
    const sort = (l: number, r: number) => {
      if (l >= r) return;
      const m = (l + r) >> 1;
      sort(l, m); sort(m + 1, r);
      const L = t.arr('left half', a.v.slice(l, m + 1)), R = t.arr('right half', a.v.slice(m + 1, r + 1));
      a.win(l, r); t.say(`Merge ${l}–${m} with ${m + 1}–${r}.`);
      let i = 0, j = 0;
      for (let k = l; k <= r; k++) {
        L.at({ i }); R.at({ j });
        if (j >= R.v.length || (i < L.v.length && L.v[i] <= R.v[j])) { L.ok(i); a.set(k, L.v[i]); t.say(`Take ${L.v[i]} from the left: no inversion.`); L.keep('dim', i++); }
        else { const jump = L.v.length - i; total += jump; R.ok(j); if (jump) L.no(...Array.from({ length: jump }, (_, x) => i + x)); a.set(k, R.v[j]); t.let({ inversions: total }).say(jump ? `${R.v[j]} jumps over ${jump} larger number${jump > 1 ? 's' : ''}: ${jump} more.` : `Take ${R.v[j]}: nothing left to jump over.`); R.keep('dim', j++); }
      }
      t.hide(L).hide(R);
    };
    sort(0, nums.length - 1);
    a.win(0, nums.length - 1, 'ok'); t.say(`${total} inversions.`);
    return total;
  }, [[{ nums: [5, 4, 3, 2, 1] }, 10]]),
  'reverse-pairs': run('Like counting inversions, but the condition is nums[i] > 2 × nums[j]. Count with two pointers before each merge, while both halves are sorted.', ['O(n log n)', 'O(n)'], { nums: [1, 3, 2, 3, 1] }, 2, (t, { nums }) => {
    const a = t.bars('nums', nums);
    let total = 0;
    t.let({ pairs: 0 }).say('Merge sort again: both halves are sorted when we count.');
    const sort = (l: number, r: number) => {
      if (l >= r) return;
      const m = (l + r) >> 1;
      sort(l, m); sort(m + 1, r);
      let j = m + 1;
      a.win(l, m, 'win').keep('gold', ...Array.from({ length: r - m }, (_, x) => m + 1 + x)); t.say('Count pairs between the left half and the right half.');
      for (let i = l; i <= m; i++) {
        while (j <= r && a.v[i] > 2 * a.v[j]) j++;
        total += j - m - 1;
        a.at({ i, j }).hot(i); t.let({ pairs: total }).say(`${a.v[i]} is more than twice as large as ${j - m - 1} number${j - m - 1 === 1 ? '' : 's'} on the right. j never has to go back.`);
      }
      const merged = a.v.slice(l, r + 1).sort((x, y) => x - y);
      merged.forEach((x, k) => { a.v[l + k] = x; });
      a.off().win(l, r, 'ok'); t.say('Now merge the halves as usual.');
    };
    sort(0, nums.length - 1);
    return total;
  }, [[{ nums: [2, 4, 3, 5, 1] }, 3]]),
  'maximum-product-subarray-in-an-array': run('A negative number turns the smallest product into the largest. So carry both: the best and the worst product ending here.', ['O(n)', 'O(1)'], { nums: [2, 3, -2, 4, -1] }, 48, (t, { nums }) => {
    const a = t.arr('nums', nums);
    let hi = 1, lo = 1, best = -Infinity;
    t.let({ high: hi, low: lo, best }).say('high and low are the best and worst product that end exactly here.');
    nums.forEach((x, i) => {
      if (x < 0) [hi, lo] = [lo, hi];
      hi = Math.max(x, hi * x); lo = Math.min(x, lo * x);
      const better = hi > best; best = Math.max(best, hi);
      a.at({ i }).hot(i); t.let({ high: hi, low: lo, best }).say(`${x < 0 ? `${x} is negative: high and low change places. ` : x === 0 ? 'A zero resets both. ' : ''}high = ${hi}, low = ${lo}.${better ? ' New best.' : ''}`);
    });
    return best;
  }, [[{ nums: [-2, 0, -1] }, 0], [{ nums: [-3] }, -3]]),
  'merge-two-sorted-arrays-without-extra-space': run('The free places are at the end, so fill from the end: always write the larger of the two last elements. Nothing important gets overwritten.', ['O(m + n)', 'O(1)'], { nums1: [1, 2, 3, 0, 0, 0], m: 3, nums2: [2, 5, 6], n: 3 }, [1, 2, 2, 3, 5, 6], (t, { nums1, m, nums2, n }) => {
    const a = t.arr('nums1', nums1), b = t.arr('nums2', nums2);
    let i = m - 1, j = n - 1, k = m + n - 1;
    a.at({ i, k }); b.at({ j }); t.say('k is the free place at the far end.');
    while (j >= 0) {
      if (i >= 0 && a.v[i] > b.v[j]) { const x = a.v[i]; a.set(k, x); t.say(`${x} > ${b.v[j]}: ${x} goes to place ${k}.`); i--; }
      else { a.set(k, b.v[j]); b.keep('dim', j); t.say(`${b.v[j]} from nums2 goes to place ${k}.`); j--; }
      a.keep('ok', k); k--; a.at({ i, k }); b.at({ j });
    }
    t.say('nums2 is empty. What is left in nums1 is already in place.');
    return a.v;
  }, [[{ nums1: [0], m: 0, nums2: [1], n: 1 }, [1]]]),
  'contains-duplicate': run('Put every number into a set. If it is already there, you have your answer.', ['O(n)', 'O(n)'], { nums: [4, 7, 1, 7, 3] }, true, (t, { nums }) => {
    const a = t.arr('nums', nums), seen = t.bag<number>('seen');
    t.say('A set answers "did I see this?" at once.');
    for (let i = 0; i < nums.length; i++) {
      a.at({ i });
      if (seen.has(nums[i])) { a.no(i); seen.hot(nums[i]); t.say(`${nums[i]} is already in the set. A duplicate!`); return true; }
      seen.add(nums[i]); a.hot(i); t.say(`${nums[i]} is new.`);
    }
    return false;
  }, [[{ nums: [1, 2] }, false]]),
  'product-of-array-except-self': run('The answer for i is everything left of i times everything right of i. One walk from the left, one walk back from the right.', ['O(n)', 'O(1) besides the answer'], { nums: [1, 2, 3, 4] }, [24, 12, 8, 6], (t, { nums }) => {
    const a = t.arr('nums', nums), out = t.arr<number>('answer', nums.map(() => 1));
    let p = 1;
    t.let({ product: p }).say('First walk: write the product of everything on the left.');
    for (let i = 0; i < nums.length; i++) { out.set(i, p); a.at({ i }).hot(i); t.let({ product: p }).say(`Left of index ${i} the product is ${p}.`); p *= nums[i]; }
    p = 1;
    t.let({ product: p }).say('Second walk, from the right: multiply with everything on the right.');
    for (let i = nums.length - 1; i >= 0; i--) { const was = out.v[i]; out.set(i, was * p); a.at({ i }).hot(i); t.let({ product: p }).say(`${was} (left) × ${p} (right) = ${was * p}`); p *= nums[i]; }
    return out.v;
  }, [[{ nums: [-1, 1, 0, -3, 3] }, [0, 0, 9, 0, 0]]]),
  'first-missing-positive': run('The answer is between 1 and n + 1. So let the array be its own hash map: number x belongs to place x - 1. Then look for the first place with the wrong number.', ['O(n)', 'O(1)'], { nums: [3, 4, -1, 1] }, 2, (t, { nums }) => {
    const a = t.arr('nums', nums, { index: nums.map((_, i) => i + 1) }), n = nums.length;
    t.say('Send each number home: 1 to the first place, 2 to the second, and so on.');
    for (let i = 0; i < n; i++) {
      a.at({ i });
      while (a.v[i] > 0 && a.v[i] <= n && a.v[a.v[i] - 1] !== a.v[i]) { const x = a.v[i]; a.swap(i, x - 1); t.say(`${x} goes home to place ${x}.`); }
      a.hot(i); t.say(a.v[i] === i + 1 ? `Place ${i + 1} is right.` : `${a.v[i]} has no home here. Move on.`);
    }
    for (let i = 0; i < n; i++) { a.at({ i }); if (a.v[i] !== i + 1) { a.no(i); t.say(`Place ${i + 1} does not hold ${i + 1}: that is the first missing one.`); return i + 1; } a.keep('ok', i); }
    t.say(`1 to ${n} are all there, so ${n + 1} is missing.`);
    return n + 1;
  }, [[{ nums: [1, 2, 0] }, 3], [{ nums: [7, 8, 9] }, 1], [{ nums: [1, 1] }, 2]]),
};

/* ---- hashing ---- */
const prefixWalk = (t: Trace, nums: number[], k: number, zeroOnly: boolean) => {
  const a = t.arr('nums', nums), first = t.map<number>('sum → first index');
  let sum = 0, best = 0;
  first.set(0, -1); t.let({ sum, best, ...(zeroOnly ? {} : { k }) }).say('The empty start has sum 0. Write it down as index -1.');
  nums.forEach((x, i) => {
    sum += x;
    const from = first.get(sum - k);
    a.at({ i }).hot(i);
    let note = zeroOnly ? `Sum ${sum} is new: write it down.` : `Sum ${sum}. No earlier sum ${sum - k}.`;
    if (from !== undefined) {
      first.ok(sum - k);
      a.win(from + 1, i, 'ok');
      note = `The sum was ${sum - k} at index ${from}. So the part ${from + 1}–${i} adds up to ${k}: length ${i - from}.`;
      best = Math.max(best, i - from);
    } else a.win(0, -1);
    if (!first.has(sum)) first.set(sum, i);
    t.let({ sum, best }).say(note);
  });
  return best;
};
const countWalk = (t: Trace, nums: number[], k: number, xor: boolean) => {
  const a = t.arr('nums', nums), seen = t.map<number>(xor ? 'xor → how often' : 'sum → how often');
  let sum = 0, total = 0;
  seen.set(0, 1); t.let({ [xor ? 'xor' : 'sum']: 0, total }).say('The empty start counts once.');
  nums.forEach((x, i) => {
    sum = xor ? sum ^ x : sum + x;
    const need = xor ? sum ^ k : sum - k;
    const c = seen.get(need) ?? 0;
    total += c; seen.set(sum, (seen.get(sum) ?? 0) + 1); if (c) seen.ok(need);
    a.at({ i }).hot(i);
    t.let({ [xor ? 'xor' : 'sum']: sum, total }).say(c ? `Now ${sum}. An earlier start with ${need} was seen ${c} time${c > 1 ? 's' : ''}: ${c} part${c > 1 ? 's' : ''} ending here.` : `Now ${sum}. An earlier start with ${need} would be needed: none.`);
  });
  return total;
};
const hashing: Runs = {
  'longest-consecutive-sequence-in-an-array': run('Only start counting at the beginning of a chain: x is a beginning when x - 1 is missing. Then every number is visited only about twice.', ['O(n)', 'O(n)'], { nums: [100, 4, 200, 1, 3, 2] }, 4, (t, { nums }) => {
    const a = t.arr('nums', nums), set = t.bag<number>('set');
    nums.forEach((x) => set.add(x));
    let best = 0;
    t.let({ best }).say('Put everything into a set, so "is x there?" costs nothing.');
    for (const x of new Set(nums)) {
      a.at({ x: nums.indexOf(x) });
      if (set.has(x - 1)) { set.hot(x - 1).hot(x); t.say(`${x} is not a beginning, because ${x - 1} exists.`); continue; }
      let len = 1;
      while (set.has(x + len)) len++;
      for (let i = 0; i < len; i++) set.ok(x + i);
      best = Math.max(best, len);
      t.let({ length: len, best }).say(`${x} is a beginning. Count upwards: ${Array.from({ length: len }, (_, i) => x + i).join(', ')}.`);
    }
    return best;
  }, [[{ nums: [] }, 0], [{ nums: [0, 3, 7, 2, 5, 8, 4, 6, 0, 1] }, 9]]),
  'longest-subarray-with-sum-k': run('Keep a running sum. A part that ends here has sum k exactly when the running sum was (sum - k) somewhere before. Remember the first place of each sum, because earlier means longer.', ['O(n)', 'O(n)'], { nums: [1, -1, 5, -2, 3], k: 3 }, 4, (t, { nums, k }) => prefixWalk(t, nums, k, false), [[{ nums: [-2, -1, 2, 1], k: 1 }, 2]]),
  'largest-subarray-with-sum-0': run('If the running sum has the same value twice, everything between the two places adds up to 0.', ['O(n)', 'O(n)'], { nums: [15, -2, 2, -8, 1, 7, 10] }, 5, (t, { nums }) => prefixWalk(t, nums, 0, true), [[{ nums: [1, 2] }, 0]]),
  'count-subarrays-with-given-sum': run('Count how often each running sum appeared. At every place, ask how many earlier sums equal (sum - k).', ['O(n)', 'O(n)'], { nums: [1, 2, 3, -3, 1], k: 3 }, 4, (t, { nums, k }) => countWalk(t, nums, k, false), [[{ nums: [1, 1, 1], k: 2 }, 2]]),
  'count-subarrays-with-given-xor-k': run('The same trick as with sums, because xor can be undone by itself: the earlier value must be (xor ^ k).', ['O(n)', 'O(n)'], { nums: [4, 2, 2, 6, 4], k: 6 }, 4, (t, { nums, k }) => countWalk(t, nums, k, true), [[{ nums: [5, 6, 7, 8, 9], k: 5 }, 2]]),
  'group-anagrams': run('Anagrams become equal when their letters are sorted. Use the sorted word as the key of a map.', ['O(n × k log k)', 'O(n × k)'], { strs: ['eat', 'tea', 'tan', 'ate', 'nat', 'bat'] }, [['eat', 'tea', 'ate'], ['tan', 'nat'], ['bat']], (t, { strs }) => {
    const a = t.arr<string>('words', strs), m = t.map<string, string[]>('key → group', (v) => v.join(', '));
    t.say('All words of a group need the same label.');
    strs.forEach((s, i) => { const key = [...s].sort().join(''); m.set(key, [...(m.get(key) ?? []), s]); a.at({ i }).hot(i); t.say(`"${s}" sorted is "${key}". Put it there.`); });
    return [...m.v.values()];
  }),
  'valid-sudoku': run('Read the board once. Each digit leaves three notes: seen in this row, in this column, in this 3 × 3 box. A note that exists twice means it is not valid.', ['O(81)', 'O(81)'], { board: ['53..7....', '6..195...', '.98....6.', '8...6...3', '4..8.3..1', '7...2...6', '.6....28.', '...419..5', '....8..79'] }, true, (t, { board }) => {
    const g = t.grid('board', board.map((r) => [...r].map((c) => (c === '.' ? '' : c))));
    const seen = new Set<string>();
    t.say('Every filled cell must be alone in its row, its column and its box.');
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const d = board[r][c];
        if (d === '.') continue;
        for (const [note, where] of [[`r${r}${d}`, 'row'], [`c${c}${d}`, 'column'], [`b${Math.floor(r / 3)}${Math.floor(c / 3)}${d}`, 'box']]) {
          if (seen.has(note)) { g.no([r, c]); t.say(`${d} at (${r}, ${c}) was already in this ${where}. Not valid.`); return false; }
          seen.add(note);
        }
        g.keep('ok', [r, c]);
      }
      t.let({ notes: seen.size }).say(`Row ${r}: no digit collides with an earlier note.`);
    }
    return true;
  }, [[{ board: ['55.......', '.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........'] }, false]]),
};

export default { ...sorting, ...basics, ...logic, ...famous, ...hashing } satisfies Runs;
