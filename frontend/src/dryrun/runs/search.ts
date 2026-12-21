import { run, type Arr, type Runs, type Trace } from '../engine';

/*
 * Almost every question here is the same loop: keep a range that must contain the answer, look at the middle, and
 * throw away the half that cannot contain it.
 */
const halve = 'Look at the middle. The order tells you which half cannot contain the answer: throw it away.';

/** First index in l..r where ok() is true (r + 1 if there is none). Everything before it is false. */
function first(t: Trace, a: Arr<number>, ok: (i: number) => boolean, why: (i: number, yes: boolean) => string, l = 0, r = a.v.length - 1) {
  let ans = r + 1;
  a.off().win(l, r).at({ l, r }); t.let({ answer: '?' }).say('The answer is somewhere in the marked part.');
  while (l <= r) {
    const m = (l + r) >> 1, yes = ok(m);
    a.at({ l, r, mid: m }).hot(m);
    if (yes) ans = m;
    t.let({ answer: yes || ans <= r ? ans : '?' }).say(why(m, yes));
    if (yes) r = m - 1; else l = m + 1;
    a.win(l, r);
  }
  return ans;
}

/** Smallest number in lo..hi for which can() is true. The numbers themselves are the search range. */
function onAnswers(t: Trace, lo: number, hi: number, can: (x: number) => { yes: boolean; note: string }, what: string) {
  let ans = hi;
  t.let({ low: lo, high: hi }).say(`${what} is between ${lo} and ${hi}. If one value works, every larger one works too, so binary search on the answer itself.`);
  while (lo <= hi) {
    const m = Math.floor((lo + hi) / 2);
    const { yes, note } = can(m);
    if (yes) { ans = m; hi = m - 1; } else lo = m + 1;
    t.let({ low: lo, high: hi, try: m, 'best so far': ans }).say(`Try ${m}: ${note} ${yes ? 'It works; maybe a smaller one works too.' : 'Not enough: go higher.'}`);
  }
  t.say(`${ans} is the smallest value that works.`);
  return ans;
}

const oneD: Runs = {
  'search-x-in-sorted-array': run(halve, ['O(log n)', 'O(1)'], { nums: [-1, 0, 3, 5, 9, 12, 15], target: 9 }, 4, (t, { nums, target }) => {
    const a = t.arr('nums', nums);
    let l = 0, r = nums.length - 1;
    a.win(l, r).at({ l, r }); t.let({ target }).say('The whole array is possible.');
    while (l <= r) {
      const m = (l + r) >> 1;
      a.at({ mid: m });
      if (nums[m] === target) { a.ok(m); t.say(`The middle is ${target}. Found at index ${m}.`); return m; }
      a.hot(m); t.say(nums[m] < target ? `${nums[m]} < ${target}: the left half is too small. Throw it away.` : `${nums[m]} > ${target}: the right half is too large. Throw it away.`);
      if (nums[m] < target) l = m + 1; else r = m - 1;
      a.win(l, r).at({ l, r });
    }
    t.say(`l passed r: ${target} is not here.`);
    return -1;
  }, [[{ nums: [-1, 0, 3, 5, 9, 12], target: 2 }, -1]]),
  'lower-bound': run('The first place with a value ≥ x. When the middle is large enough, remember it and keep looking on the left.', ['O(log n)', 'O(1)'], { nums: [1, 2, 2, 3, 5, 8], x: 2 }, 1, (t, { nums, x }) => first(t, t.arr('nums', nums), (i) => nums[i] >= x, (i, y) => (y ? `${nums[i]} ≥ ${x}: a possible answer. Look left for an earlier one.` : `${nums[i]} < ${x}: the answer is to the right.`)), [[{ nums: [1, 2], x: 9 }, 2]]),
  'upper-bound': run('The first place with a value > x. The only difference to the lower bound is > instead of ≥.', ['O(log n)', 'O(1)'], { nums: [1, 2, 2, 3, 5, 8], x: 2 }, 3, (t, { nums, x }) => first(t, t.arr('nums', nums), (i) => nums[i] > x, (i, y) => (y ? `${nums[i]} > ${x}: a possible answer. Look left.` : `${nums[i]} ≤ ${x}: go right.`)), [[{ nums: [1, 2], x: 2 }, 2]]),
  'search-insert-position': run('The place to insert is the first value that is not smaller than the target. That is exactly the lower bound.', ['O(log n)', 'O(1)'], { nums: [1, 3, 5, 6, 9], target: 4 }, 2, (t, { nums, target }) => first(t, t.arr('nums', nums), (i) => nums[i] >= target, (i, y) => (y ? `${nums[i]} ≥ ${target}: insert here or further left.` : `${nums[i]} < ${target}: insert further right.`)), [[{ nums: [1, 3, 5, 6], target: 7 }, 4], [{ nums: [1, 3, 5, 6], target: 5 }, 2]]),
  'floor-and-ceil-in-sorted-array': run('The ceil is the first value ≥ x. The floor is x itself if it exists, otherwise the neighbour on the left of the ceil.', ['O(log n)', 'O(1)'], { nums: [3, 4, 4, 7, 8, 10], x: 5 }, [4, 7], (t, { nums, x }) => {
    const a = t.arr('nums', nums);
    const c = first(t, a, (i) => nums[i] >= x, (i, y) => (y ? `${nums[i]} ≥ ${x}: maybe the ceil. Look left.` : `${nums[i]} < ${x}: go right.`));
    const f = nums[c] === x ? c : c - 1;
    a.off().win(0, -1).ok(c, f); t.let({ floor: nums[f] ?? -1, ceil: nums[c] ?? -1 }).say(`Ceil: ${nums[c] ?? 'none'}. Floor: ${nums[f] ?? 'none'}.`);
    return [nums[f] ?? -1, nums[c] ?? -1];
  }, [[{ nums: [3, 4, 7], x: 9 }, [7, -1]], [{ nums: [3, 4, 7], x: 4 }, [4, 4]]]),
  'first-and-last-occurrence': run('Two searches. The first place ≥ target is where it starts; the first place > target is one behind its end.', ['O(log n)', 'O(1)'], { nums: [5, 7, 7, 8, 8, 10], target: 8 }, [3, 4], (t, { nums, target }) => {
    const a = t.arr('nums', nums);
    const lo = first(t, a, (i) => nums[i] >= target, (i, y) => (y ? `${nums[i]} ≥ ${target}: the start is here or left.` : `${nums[i]} < ${target}: go right.`));
    if (nums[lo] !== target) { t.say(`${target} is not in the array.`); return [-1, -1]; }
    const hi = first(t, a, (i) => nums[i] > target, (i, y) => (y ? `${nums[i]} > ${target}: already behind the end.` : `${nums[i]} ≤ ${target}: go right.`)) - 1;
    a.off().win(lo, hi, 'ok'); t.say(`From index ${lo} to ${hi}.`);
    return [lo, hi];
  }, [[{ nums: [5, 7], target: 6 }, [-1, -1]], [{ nums: [], target: 0 }, [-1, -1]]]),
  'count-occurrences-in-a-sorted-array': run('Do not count one by one. The number of times is (first place > target) minus (first place ≥ target).', ['O(log n)', 'O(1)'], { nums: [2, 2, 3, 3, 3, 3, 4], target: 3 }, 4, (t, { nums, target }) => {
    const a = t.arr('nums', nums);
    const lo = first(t, a, (i) => nums[i] >= target, (i, y) => (y ? `${nums[i]} ≥ ${target}: look left.` : `${nums[i]} < ${target}: go right.`));
    const hi = first(t, a, (i) => nums[i] > target, (i, y) => (y ? `${nums[i]} > ${target}: look left.` : `${nums[i]} ≤ ${target}: go right.`));
    a.off().win(lo, hi - 1, 'ok'); t.let({ start: lo, 'behind the end': hi }).say(`${hi} - ${lo} = ${hi - lo}`);
    return hi - lo;
  }, [[{ nums: [1, 2], target: 5 }, 0]]),
};

const rotated = (t: Trace, nums: number[], target: number, dup: boolean) => {
  const a = t.arr('nums', nums);
  let l = 0, r = nums.length - 1;
  a.win(l, r).at({ l, r }); t.let({ target }).say('The array was turned, but one of the two halves is always in order.');
  while (l <= r) {
    const m = (l + r) >> 1;
    a.at({ mid: m });
    if (nums[m] === target) { a.ok(m); t.say(`Found ${target} at index ${m}.`); return m; }
    if (dup && nums[l] === nums[m] && nums[m] === nums[r]) { a.hot(l, m, r); t.say('Left, middle and right are equal: nobody knows which half is in order. Drop both ends.'); l++; r--; }
    else if (nums[l] <= nums[m]) {
      const inside = nums[l] <= target && target < nums[m];
      a.hot(l, m); t.say(`${nums[l]} ≤ ${nums[m]}: the left half is in order. ${target} is ${inside ? 'inside it: keep the left half.' : 'not inside it: keep the right half.'}`);
      if (inside) r = m - 1; else l = m + 1;
    } else {
      const inside = nums[m] < target && target <= nums[r];
      a.hot(m, r); t.say(`The right half ${nums[m]}…${nums[r]} is in order. ${target} is ${inside ? 'inside it: keep the right half.' : 'not inside it: keep the left half.'}`);
      if (inside) l = m + 1; else r = m - 1;
    }
    a.win(l, r).at({ l, r });
  }
  t.say(`${target} is not here.`);
  return -1;
};
const minRotated = (t: Trace, nums: number[]) => {
  const a = t.arr('nums', nums);
  let l = 0, r = nums.length - 1;
  a.win(l, r).at({ l, r }); t.say('The smallest number stands right after the break in the order.');
  while (l < r) {
    const m = (l + r) >> 1;
    a.at({ mid: m }).hot(m, r);
    if (nums[m] > nums[r]) { t.say(`${nums[m]} > ${nums[r]}: the break is to the right of the middle.`); l = m + 1; } else { t.say(`${nums[m]} ≤ ${nums[r]}: from the middle on everything is in order. The smallest is here or further left.`); r = m; }
    a.win(l, r).at({ l, r });
  }
  a.off('mid').ok(l); t.say(`${nums[l]} at index ${l} is the smallest.`);
  return l;
};
const twists: Runs = {
  'search-in-rotated-sorted-array-i': run('After the turn, at least one half is still sorted. In a sorted half you can see at once whether the target is inside.', ['O(log n)', 'O(1)'], { nums: [4, 5, 6, 7, 0, 1, 2], target: 0 }, 4, (t, { nums, target }) => rotated(t, nums, target, false), [[{ nums: [4, 5, 6, 7, 0, 1, 2], target: 3 }, -1], [{ nums: [3, 1], target: 1 }, 1]]),
  'search-in-rotated-sorted-array-2': run('The same as before, but equal values can hide which half is sorted. When left, middle and right are equal, just drop both ends.', ['O(log n), worst O(n)', 'O(1)'], { nums: [3, 1, 2, 3, 3, 3, 3], target: 2 }, true, (t, { nums, target }) => rotated(t, nums, target, true) >= 0, [[{ nums: [2, 5, 6, 0, 0, 1, 2], target: 3 }, false], [{ nums: [1, 0, 1, 1, 1], target: 0 }, true]]),
  'find-minimum-in-rotated-sorted-array': run('Compare the middle with the right end. Larger means the break is between them; otherwise the smallest is at the middle or left of it.', ['O(log n)', 'O(1)'], { nums: [4, 5, 6, 7, 0, 1, 2] }, 0, (t, { nums }) => nums[minRotated(t, nums)], [[{ nums: [11, 13, 15] }, 11]]),
  'find-out-how-many-times-the-array-is-rotated': run('Every turn moves the smallest element one place. So the index of the smallest is the number of turns.', ['O(log n)', 'O(1)'], { nums: [6, 7, 9, 1, 3, 4] }, 3, (t, { nums }) => minRotated(t, nums), [[{ nums: [1, 2, 3] }, 0]]),
  'single-element-in-sorted-array': run('Pairs start at even places as long as the single one has not come. Behind it they start at odd places. So the middle tells you on which side it is.', ['O(log n)', 'O(1)'], { nums: [1, 1, 2, 3, 3, 4, 4, 8, 8] }, 2, (t, { nums }) => {
    const a = t.arr('nums', nums);
    let l = 0, r = nums.length - 1;
    a.win(l, r).at({ l, r }); t.say('Before the single element, pairs sit at (even, odd) places.');
    while (l < r) {
      let m = (l + r) >> 1;
      if (m % 2) m--;
      const fine = nums[m] === nums[m + 1];
      a.at({ mid: m });
      if (fine) a.ok(m, m + 1); else a.no(m, m + 1);
      t.say(fine ? `Place ${m} is even and starts a pair: all is normal until here. Go right.` : `Place ${m} should start a pair but does not: the single one is here or further left.`);
      if (fine) l = m + 2; else r = m;
      a.win(l, r).at({ l, r });
    }
    a.off('mid').ok(l); t.say(`${nums[l]} stands alone.`);
    return nums[l];
  }, [[{ nums: [3, 3, 7, 7, 10, 11, 11] }, 10], [{ nums: [1] }, 1]]),
  'find-peak-element': run('Stand in the middle and walk uphill. If the right neighbour is higher, a peak must exist on the right, because the mountain has to end somewhere.', ['O(log n)', 'O(1)'], { nums: [1, 2, 1, 3, 5, 6, 4] }, 5, (t, { nums }) => {
    const a = t.bars('nums', nums);
    let l = 0, r = nums.length - 1;
    a.win(l, r).at({ l, r }); t.say('Beyond both ends it goes down, so a peak always exists.');
    while (l < r) {
      const m = (l + r) >> 1, up = nums[m] < nums[m + 1];
      a.at({ mid: m }).hot(m, m + 1); t.say(up ? `${nums[m]} < ${nums[m + 1]}: uphill to the right. A peak is there.` : `${nums[m]} > ${nums[m + 1]}: downhill. A peak is here or on the left.`);
      if (up) l = m + 1; else r = m;
      a.win(l, r).at({ l, r });
    }
    a.off('mid').ok(l); t.say(`${nums[l]} is higher than its neighbours.`);
    return l;
  }, [[{ nums: [1, 2, 3, 1] }, 2]]),
};

/** Greedy filling: how many groups are needed when no group may be larger than cap? */
const groups = (list: number[], cap: number) => { let g = 1, sum = 0; for (const x of list) { if (sum + x > cap) { g++; sum = 0; } sum += x; } return g; };
const split = (t: Trace, list: number[], k: number, name: string, part: string, what: string) => {
  const a = t.bars(name, list);
  t.let({ [`${part}s allowed`]: k });
  const ans = onAnswers(t, Math.max(...list), list.reduce((x, y) => x + y, 0), (cap) => {
    const need = groups(list, cap);
    let sum = 0, g = 0;
    const tone = ['ok', 'gold', 'win', 'hot'] as const;
    a.win(0, -1);
    list.forEach((x, i) => { if (sum + x > cap) { g++; sum = 0; } sum += x; a.keep(tone[g % 4], i); });
    return { yes: need <= k, note: `fill each ${part} up to ${cap}. That needs ${need} ${part}s.` };
  }, what);
  return ans;
};
const splitIdea = (part: string) => `Guess the limit instead of the split. For a fixed limit it is easy to count how many ${part}s you need: fill one until the next piece does not fit. A higher limit never needs more.`;
const answers: Runs = {
  'find-square-root-of-a-number': run('Search among the numbers 1 to n. If m × m is not larger than n, m is possible, and maybe a larger one is too.', ['O(log n)', 'O(1)'], { x: 40 }, 6, (t, { x }) => {
    let l = 1, r = x, ans = 0;
    t.let({ l, r, answer: ans }).say(`The largest m with m × m ≤ ${x}.`);
    while (l <= r) {
      const m = Math.floor((l + r) / 2), yes = m * m <= x;
      if (yes) { ans = m; l = m + 1; } else r = m - 1;
      t.let({ m, 'm × m': m * m, l, r, answer: ans }).say(yes ? `${m * m} ≤ ${x}: ${m} is possible. Try larger ones.` : `${m * m} > ${x}: too large.`);
    }
    return ans;
  }, [[{ x: 0 }, 0], [{ x: 4 }, 2], [{ x: 8 }, 2]]),
  'find-nth-root-of-a-number': run('The same search as for the square root, with m multiplied n times. Only an exact hit counts.', ['O(n log m)', 'O(1)'], { n: 3, m: 64 }, 4, (t, { n, m }) => {
    let l = 1, r = m;
    t.let({ l, r }).say(`Which number, multiplied ${n} times, gives ${m}?`);
    while (l <= r) {
      const k = Math.floor((l + r) / 2), p = k ** n;
      if (p === m) { t.let({ try: k }).say(`${k}^${n} = ${m}. Found.`); return k; }
      if (p < m) l = k + 1; else r = k - 1;
      t.let({ try: k, l, r }).say(`${k}^${n} = ${p}: too ${p < m ? 'small' : 'large'}.`);
    }
    t.say('No whole number fits.');
    return -1;
  }, [[{ n: 4, m: 69 }, -1]]),
  'find-the-smallest-divisor': run('A larger divisor makes the sum smaller. So the divisors are sorted by "works / does not work": binary search for the first that works.', ['O(n log max)', 'O(1)'], { nums: [1, 2, 5, 9], threshold: 6 }, 5, (t, { nums, threshold }) => {
    const a = t.arr('nums', nums), b = t.arr<number>('rounded up', nums);
    t.let({ limit: threshold });
    return onAnswers(t, 1, Math.max(...nums), (d) => { nums.forEach((x, i) => { b.v[i] = Math.ceil(x / d); }); a.hot(); const s = b.v.reduce((x, y) => x + y, 0); return { yes: s <= threshold, note: `divide everything by ${d} and round up. The sum is ${s}, the limit ${threshold}.` }; }, 'The divisor');
  }, [[{ nums: [44, 22, 33, 11, 1], threshold: 5 }, 44]]),
  'koko-eating-bananas': run('Guess the speed. For a given speed the hours are easy to add up, and a higher speed never needs more hours.', ['O(n log max)', 'O(1)'], { piles: [3, 6, 7, 11], h: 8 }, 4, (t, { piles, h }) => {
    t.bars('piles', piles); const b = t.arr<number>('hours per pile', piles);
    t.let({ 'hours allowed': h });
    return onAnswers(t, 1, Math.max(...piles), (k) => { piles.forEach((x, i) => { b.v[i] = Math.ceil(x / k); }); const s = b.v.reduce((x, y) => x + y, 0); return { yes: s <= h, note: `with ${k} bananas per hour Koko needs ${s} hours.` }; }, 'The speed');
  }, [[{ piles: [30, 11, 23, 4, 20], h: 5 }, 30]]),
  'minimum-days-to-make-m-bouquets': run('Guess the day. On a given day you can see which flowers are open; count runs of k neighbours. Later days never have fewer flowers.', ['O(n log max)', 'O(1)'], { bloomDay: [7, 7, 7, 7, 12, 7, 7], m: 2, k: 3 }, 12, (t, { bloomDay, m, k }) => {
    const a = t.bars('day each flower opens', bloomDay);
    if (m * k > bloomDay.length) { t.say(`${m} × ${k} flowers are needed, but there are only ${bloomDay.length}.`); return -1; }
    t.let({ bouquets: m, 'flowers each': k });
    return onAnswers(t, Math.min(...bloomDay), Math.max(...bloomDay), (day) => {
      let line = 0, made = 0;
      a.win(0, -1);
      bloomDay.forEach((b, i) => { if (b <= day) { a.keep('ok', i); if (++line === k) { made++; line = 0; } } else { a.keep('dim', i); line = 0; } });
      return { yes: made >= m, note: `the green flowers are open on day ${day}. They give ${made} bouquet${made === 1 ? '' : 's'} of ${k} neighbours.` };
    }, 'The day');
  }, [[{ bloomDay: [1, 10, 3, 10, 2], m: 3, k: 1 }, 3], [{ bloomDay: [1, 10, 3, 10, 2], m: 3, k: 2 }, -1]]),
  'capacity-to-ship-packages-within-d-days': run(splitIdea('day'), ['O(n log sum)', 'O(1)'], { weights: [3, 2, 2, 4, 1, 4], days: 3 }, 6, (t, { weights, days }) => split(t, weights, days, 'weights', 'day', 'The capacity'), [[{ weights: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], days: 5 }, 15]]),
  'kth-missing-positive-number': run('At index i the array should hold i + 1. So arr[i] - (i + 1) numbers are missing before it. Search for the place where that reaches k.', ['O(log n)', 'O(1)'], { arr: [2, 3, 4, 7, 11], k: 5 }, 9, (t, { arr, k }) => {
    const a = t.arr('arr', arr); t.arr('missing before it', arr.map((x, i) => x - i - 1));
    const p = first(t, a, (i) => arr[i] - i - 1 >= k, (i, y) => (y ? `${arr[i] - i - 1} are missing before ${arr[i]}: that is enough, look left.` : `Only ${arr[i] - i - 1} are missing before ${arr[i]}: go right.`));
    t.say(`${p} numbers of the array come before the answer, so it is ${k} + ${p} = ${k + p}.`);
    return k + p;
  }, [[{ arr: [1, 2, 3, 4], k: 2 }, 6]]),
  'painters-partition': run(splitIdea('painter'), ['O(n log sum)', 'O(1)'], { boards: [10, 20, 30, 40], painters: 2 }, 60, (t, { boards, painters }) => split(t, boards, painters, 'boards', 'painter', 'The longest time')),
  'book-allocation-problem': run(splitIdea('student'), ['O(n log sum)', 'O(1)'], { pages: [12, 34, 67, 90], students: 2 }, 113, (t, { pages, students }) => { if (students > pages.length) { t.let({ students }).say('More students than books: someone would get nothing.'); return -1; } return split(t, pages, students, 'pages', 'student', 'The most pages'); }, [[{ pages: [25, 46, 28, 49, 24], students: 4 }, 71], [{ pages: [1], students: 2 }, -1]]),
  'split-array-largest-sum': run(splitIdea('part'), ['O(n log sum)', 'O(1)'], { nums: [7, 2, 5, 10, 8], k: 2 }, 18, (t, { nums, k }) => split(t, nums, k, 'nums', 'part', 'The largest sum'), [[{ nums: [1, 2, 3, 4, 5], k: 2 }, 9]]),
  'aggressive-cows': run('Guess the distance. For a fixed distance put each cow in the first stall that is far enough away. A larger distance never fits more cows, so search for the largest that works.', ['O(n log range)', 'O(1)'], { stalls: [1, 2, 4, 8, 9], cows: 3 }, 3, (t, { stalls, cows }) => {
    const s = [...stalls].sort((x, y) => x - y), a = t.arr('stalls', s);
    let l = 1, r = s[s.length - 1] - s[0], ans = 0;
    t.let({ cows, l, r }).say('The smallest gap should be as large as possible.');
    while (l <= r) {
      const d = (l + r) >> 1;
      let last = -Infinity, put = 0;
      a.win(0, -1);
      s.forEach((x, i) => { if (x - last >= d) { put++; last = x; a.keep('ok', i); } });
      const yes = put >= cows;
      if (yes) { ans = d; l = d + 1; } else r = d - 1;
      t.let({ 'try gap': d, placed: put, l, r, best: ans }).say(`With a gap of ${d}, ${put} cows fit. ${yes ? 'Enough: try a larger gap.' : 'Too few: the gap must be smaller.'}`);
    }
    return ans;
  }, [[{ stalls: [0, 3, 4, 7, 10, 9], cows: 4 }, 3]]),
  'minimise-max-distance-to-gas-stations': run('Guess the largest gap. A stretch of length L needs ⌈L ÷ gap⌉ - 1 new stations. A decimal answer: stop when the range is tiny instead of when it is empty.', ['O(n log(range ÷ precision))', 'O(1)'], { stations: [1, 5, 8, 14], k: 3 }, 3, (t, { stations, k }) => {
    const gaps = stations.slice(1).map((x, i) => x - stations[i]);
    t.arr('stations', stations); const need = t.arr<number>('new stations per gap', gaps.map(() => 0), { index: gaps.map((g) => `gap ${g}`) });
    let lo = 0, hi = Math.max(...gaps), round = 0;
    t.let({ k, lo, hi }).say(`Without new stations the largest gap is ${hi}.`);
    while (hi - lo > 1e-6) {
      const mid = (lo + hi) / 2;
      gaps.forEach((g, i) => { need.v[i] = Math.ceil(g / mid - 1e-9) - 1; });
      const sum = need.v.reduce((x, y) => x + y, 0), yes = sum <= k;
      if (yes) hi = mid; else lo = mid;
      if (++round <= 9) t.let({ 'try gap': +mid.toFixed(3), lo: +lo.toFixed(3), hi: +hi.toFixed(3) }).say(`A gap of ${mid.toFixed(3)} needs ${sum} new stations. ${yes ? 'Allowed: try smaller.' : 'Too many: larger.'}`);
    }
    const ans = +hi.toFixed(2);
    t.let({ lo: ans, hi: ans }).say(`After ${round} halvings the range is smaller than a millionth: ${ans}.`);
    return ans;
  }, [[{ stations: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], k: 9 }, 0.5]]),
};

const twoArrays = (t: Trace, x: number[], y: number[], need: number) => {
  if (x.length > y.length) [x, y] = [y, x];
  const a = t.arr('shorter', x), b = t.arr('longer', y);
  let l = Math.max(0, need - y.length), r = Math.min(need, x.length);
  t.let({ 'left side needs': need }).say(`Cut both arrays so that ${need} numbers are on the left and nothing on the left is larger than anything on the right.`);
  for (;;) {
    const i = (l + r) >> 1, j = need - i;
    const l1 = x[i - 1] ?? -Infinity, l2 = y[j - 1] ?? -Infinity, r1 = x[i] ?? Infinity, r2 = y[j] ?? Infinity;
    a.win(0, i - 1).hot(...(i ? [i - 1] : []), ...(i < x.length ? [i] : [])); b.win(0, j - 1).hot(...(j ? [j - 1] : []), ...(j < y.length ? [j] : []));
    t.let({ 'from shorter': i, 'from longer': j });
    if (l1 > r2) { t.say(`${l1} (left) > ${r2} (right): take fewer from the shorter array.`); r = i - 1; }
    else if (l2 > r1) { t.say(`${l2} (left) > ${r1} (right): take more from the shorter array.`); l = i + 1; }
    else { t.say('Both crossings are in order: the cut is right.'); return { left: Math.max(l1, l2), right: Math.min(r1, r2) }; }
  }
};
const two: Runs = {
  'median-of-2-sorted-arrays': run('Do not merge. Look for the cut that puts half of all numbers on the left. Only the four numbers next to the cut decide whether it is right.', ['O(log min(m, n))', 'O(1)'], { a: [1, 3, 8, 9], b: [2, 4, 7, 10, 12] }, 7, (t, { a, b }) => {
    const n = a.length + b.length, s = twoArrays(t, a, b, (n + 1) >> 1);
    const med = n % 2 ? s.left : (s.left + s.right) / 2;
    t.let({ median: med }).say(n % 2 ? `An odd number of values: the median is the largest on the left, ${med}.` : `An even number: the mean of ${s.left} and ${s.right} is ${med}.`);
    return med;
  }, [[{ a: [1, 2], b: [3, 4] }, 2.5], [{ a: [], b: [1] }, 1]]),
  'kth-element-of-2-sorted-arrays': run('The same cut as for the median, but with exactly k numbers on the left. The answer is the largest of them.', ['O(log min(m, n))', 'O(1)'], { a: [2, 3, 6, 7, 9], b: [1, 4, 8, 10], k: 5 }, 6, (t, { a, b, k }) => {
    const s = twoArrays(t, a, b, k);
    t.let({ answer: s.left }).say(`The largest number on the left side is ${s.left}: element number ${k}.`);
    return s.left;
  }, [[{ a: [1], b: [2, 3], k: 3 }, 3]]),
};

const grids: Runs = {
  'find-row-with-maximum-1s': run('Rows are sorted, so ones are at the end. Start at the top right: on a one go left, on a zero go down. You only ever move to rows that are better.', ['O(rows + columns)', 'O(1)'], { mat: [[0, 0, 0, 1], [0, 1, 1, 1], [0, 0, 1, 1]] }, 1, (t, { mat }) => {
    const g = t.grid('mat', mat);
    let r = 0, c = mat[0].length - 1, best = -1;
    g.at({ here: [r, c] }); t.let({ best }).say('Start at the top right corner.');
    while (r < mat.length && c >= 0) {
      g.at({ here: [r, c] }).hot([r, c]);
      if (mat[r][c] === 1) { best = r; g.keep('ok', [r, c]); t.let({ best }).say(`A one: row ${r} is the best so far. Go left to see if it has more.`); c--; } else { t.say(`A zero: row ${r} cannot do better. Go down.`); r++; }
    }
    return best;
  }, [[{ mat: [[0, 0], [0, 0]] }, -1]]),
  'search-in-a-2d-matrix': run('Each row starts after the last one ends, so the matrix is one long sorted array. Index i is row i ÷ columns, column i % columns.', ['O(log(rows × columns))', 'O(1)'], { matrix: [[1, 3, 5, 7], [10, 11, 16, 20], [23, 30, 34, 60]], target: 3 }, true, (t, { matrix, target }) => {
    const g = t.grid('matrix', matrix), C = matrix[0].length;
    let l = 0, r = matrix.length * C - 1;
    t.let({ target, l, r }).say(`Think of it as one line with ${r + 1} numbers.`);
    while (l <= r) {
      const m = (l + r) >> 1, cell = [Math.floor(m / C), m % C], v = matrix[cell[0]][cell[1]];
      if (v === target) { g.ok(cell); t.let({ mid: m }).say(`Found ${target} in row ${cell[0]}, column ${cell[1]}.`); return true; }
      g.hot(cell);
      const drop: number[][] = [];
      if (v < target) { for (let i = l; i <= m; i++) drop.push([Math.floor(i / C), i % C]); l = m + 1; } else { for (let i = m; i <= r; i++) drop.push([Math.floor(i / C), i % C]); r = m - 1; }
      t.let({ mid: m, l, r }).say(`Number ${m} on the line is ${v}: too ${v < target ? 'small, drop everything before it' : 'large, drop everything after it'}.`);
      g.keep('dim', ...drop);
    }
    t.say('Nothing left.');
    return false;
  }, [[{ matrix: [[1, 3, 5, 7], [10, 11, 16, 20], [23, 30, 34, 60]], target: 13 }, false]]),
  'search-in-2d-matrix-ii': run('Stand at the top right. Everything left is smaller, everything below is larger. So each comparison removes a whole column or a whole row.', ['O(rows + columns)', 'O(1)'], { matrix: [[1, 4, 7, 11], [2, 5, 8, 12], [3, 6, 9, 16], [10, 13, 14, 17]], target: 5 }, true, (t, { matrix, target }) => {
    const g = t.grid('matrix', matrix);
    let r = 0, c = matrix[0].length - 1;
    t.let({ target }).say('Start at the top right corner.');
    while (r < matrix.length && c >= 0) {
      const v = matrix[r][c];
      g.at({ here: [r, c] });
      if (v === target) { g.ok([r, c]); t.say(`Found ${target}.`); return true; }
      g.hot([r, c]);
      if (v > target) { t.say(`${v} > ${target}: the whole column below is even larger. Go left.`); g.keep('dim', ...matrix.map((_, k) => [k, c])); c--; } else { t.say(`${v} < ${target}: the rest of this row is even smaller. Go down.`); g.keep('dim', ...matrix[0].map((_, k) => [r, k])); r++; }
    }
    t.say('Left the matrix: not there.');
    return false;
  }, [[{ matrix: [[1, 4], [2, 5]], target: 3 }, false]]),
  'find-peak-element-ii': run('Take the middle column and its largest number. Nobody above or below beats it, so only left and right matter: walk towards the larger side.', ['O(rows × log columns)', 'O(1)'], { mat: [[10, 8, 10, 10], [14, 13, 12, 11], [15, 9, 11, 21], [16, 17, 19, 20]] }, [2, 3], (t, { mat }) => {
    const g = t.grid('mat', mat);
    let l = 0, r = mat[0].length - 1;
    t.say('Binary search over the columns.');
    while (l <= r) {
      const m = (l + r) >> 1;
      let row = 0;
      mat.forEach((x, i) => { if (x[m] > mat[row][m]) row = i; });
      const v = mat[row][m], L = mat[row][m - 1] ?? -1, R = mat[row][m + 1] ?? -1;
      g.hot(...mat.map((_, i) => [i, m])).ok([row, m]);
      if (v > L && v > R) { t.say(`${v} is the largest of column ${m} and beats its neighbours ${L} and ${R}. A peak.`); return [row, m]; }
      t.say(`${v} is the largest of column ${m}, but the ${L > v ? 'left' : 'right'} neighbour is higher. A peak must be on that side.`);
      if (L > v) r = m - 1; else l = m + 1;
    }
    return [-1, -1];
  }, [[{ mat: [[10, 20, 15], [21, 30, 14], [7, 16, 32]] }, [1, 1]]]),
  'matrix-median': run('Guess the value. Count how many numbers are ≤ the guess (binary search in every sorted row). The median is the smallest value with more than half of them.', ['O(rows × log columns × log range)', 'O(1)'], { matrix: [[1, 1, 3], [2, 6, 9], [3, 6, 9]] }, 3, (t, { matrix }) => {
    const g = t.grid('matrix', matrix), n = matrix.length * matrix[0].length, need = (n + 1) >> 1;
    t.let({ 'numbers needed': need });
    return onAnswers(t, Math.min(...matrix.map((r) => r[0])), Math.max(...matrix.map((r) => r[r.length - 1])), (x) => {
      let c = 0;
      g.wipe();
      matrix.forEach((row, r) => row.forEach((v, k) => { if (v <= x) { c++; g.keep('ok', [r, k]); } }));
      return { yes: c >= need, note: `${c} of ${n} numbers are ≤ ${x}, ${need} are needed.` };
    }, 'The median');
  }, [[{ matrix: [[1, 1, 3, 3, 3]] }, 3]]),
};

export default { ...oneD, ...twists, ...answers, ...two, ...grids } satisfies Runs;
