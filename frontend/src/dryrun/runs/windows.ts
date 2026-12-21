import { run, type Arr, type Dict, type Runs, type Trace } from '../engine';

const slide = 'Stretch the window on the right. When it breaks the rule, shrink it on the left until it is fine again. Both ends only move forward.';
const add = (m: Dict<string | number, number>, k: string | number, d: number) => { const v = (m.get(k) ?? 0) + d; if (v) m.set(k, v); else m.delete(k); return v; };

/** The longest window that follows a rule. */
function longest<T extends string | number>(t: Trace, list: T[], bad: (m: Dict<string | number, number>, size: number) => boolean, rule: string, why: string) {
  const a = t.arr<T>('window', list), m = t.map<string | number>('in the window');
  let l = 0, best = 0;
  t.let({ best }).say(rule);
  for (let r = 0; r < list.length; r++) {
    add(m, list[r], 1); a.win(l, r).at({ l, r }).hot(r); t.say(`"${list[r]}" comes in.`);
    while (bad(m, r - l + 1)) { a.no(l); const x = list[l]; add(m, x, -1); l++; a.win(l, r).at({ l }); t.say(`${why} "${x}" goes out on the left.`); }
    if (r - l + 1 > best) { best = r - l + 1; a.win(l, r, 'ok'); t.let({ best }).say(`The window is fine: length ${best}, a new best.`); }
  }
  return best;
}
/** How many windows follow "at most k": every window ending at r adds its length. */
function atMost(t: Trace, a: Arr<number>, k: number, cost: (x: number) => number, name: string) {
  let l = 0, used = 0, total = 0;
  a.off().win(0, -1); t.let({ limit: k, used, total }).say(`Count the parts with at most ${k} ${name}.`);
  if (k < 0) { t.say('Less than zero is impossible: 0.'); return 0; }
  a.v.forEach((x, r) => {
    used += cost(x);
    while (used > k) used -= cost(a.v[l++]);
    total += r - l + 1;
    a.win(l, r).at({ l, r }).hot(r); t.let({ used, total }).say(r - l + 1 > 0 ? `${r - l + 1} part${r > l ? 's' : ''} end${r > l ? '' : 's'} here: one for each start in the window.` : 'No part ends here.');
  });
  return total;
}
const exactly = 'It is hard to slide a window for "exactly k", but easy for "at most k". And exactly k = at most k minus at most k - 1.';

const windows: Runs = {
  'maximum-points-you-can-obtain-from-cards': run('Taking k cards from the two ends leaves one block in the middle. Start with the first k cards, then give back one on the left and take one on the right.', ['O(k)', 'O(1)'], { cardPoints: [1, 2, 3, 4, 5, 6, 1], k: 3 }, 12, (t, { cardPoints: c, k }) => {
    const a = t.arr('cards', c), n = c.length;
    let sum = 0;
    for (let i = 0; i < k; i++) sum += c[i];
    let best = sum;
    a.win(0, k - 1, 'ok'); t.let({ sum, best }).say(`Take the first ${k} cards: ${sum}.`);
    for (let i = k - 1, j = n - 1; i >= 0; i--, j--) {
      sum += c[j] - c[i]; best = Math.max(best, sum);
      a.win(0, i - 1, 'ok').keep('ok', ...Array.from({ length: n - j }, (_, x) => j + x)).no(i).hot(j); t.let({ sum, best }).say(`Give ${c[i]} back, take ${c[j]} from the right: ${sum}.`);
    }
    return best;
  }, [[{ cardPoints: [9, 7, 7, 9, 7, 7, 9], k: 7 }, 55]]),
  'longest-substring-without-repeating-characters': run(`${slide} Rule: no letter twice.`, ['O(n)', 'O(alphabet)'], { s: 'abcabcbb' }, 3, (t, { s }) => longest(t, [...s], (m) => [...m.v.values()].some((c) => c > 1), 'Rule: no letter may appear twice.', 'A letter is there twice.'), [[{ s: 'pwwkew' }, 3], [{ s: '' }, 0]]),
  'max-consecutive-ones-iii': run(`${slide} "Flip at most k zeros" simply means: at most k zeros in the window.`, ['O(n)', 'O(1)'], { nums: [1, 1, 0, 0, 1, 1, 0, 1], k: 2 }, 6, (t, { nums, k }) => longest(t, nums, (m) => (m.get(0) ?? 0) > k, `Rule: at most ${k} zeros.`, 'Too many zeros.'), [[{ nums: [1, 1, 1, 0, 0, 0, 1, 1, 1, 1, 0], k: 2 }, 6]]),
  'fruit-into-baskets': run(`${slide} Two baskets, one kind each: at most two different numbers in the window.`, ['O(n)', 'O(1)'], { fruits: [1, 2, 3, 2, 2] }, 4, (t, { fruits }) => longest(t, fruits, (m) => m.size > 2, 'Rule: at most two kinds of fruit.', 'Three kinds.'), [[{ fruits: [0, 1, 2, 2] }, 3]]),
  'longest-substring-with-at-most-k-distinct-characters': run(`${slide} Rule: at most k different letters.`, ['O(n)', 'O(k)'], { s: 'eceba', k: 2 }, 3, (t, { s, k }) => longest(t, [...s], (m) => m.size > k, `Rule: at most ${k} different letters.`, 'Too many different letters.'), [[{ s: 'aa', k: 1 }, 2]]),
  'longest-repeating-character-replacement': run(`${slide} Keep the most frequent letter and change the others: window length - highest count must not be more than k.`, ['O(26 × n)', 'O(26)'], { s: 'AABABBA', k: 1 }, 4, (t, { s, k }) => longest(t, [...s], (m, size) => size - Math.max(...m.v.values()) > k, `Rule: at most ${k} letter${k > 1 ? 's' : ''} different from the most frequent one.`, 'Too many letters to change.'), [[{ s: 'ABAB', k: 2 }, 4]]),
  'minimum-window-substring': run('Stretch until everything needed is inside, then shrink as long as it still is. Keep a count of the letters you still need.', ['O(n + m)', 'O(alphabet)'], { s: 'ADOBECODEBANC', t: 'ABC' }, 'BANC', (t, { s, t: need }) => {
    const a = t.chars('s', s), m = t.map<string>('still needed');
    for (const c of need) m.set(c, (m.get(c) ?? 0) + 1);
    let l = 0, missing = need.length, best = '';
    t.let({ missing, best }).say(`The window must contain ${[...need].join(', ')}. A negative number means: more than needed.`);
    for (let r = 0; r < s.length; r++) {
      if (m.has(s[r])) { if (m.get(s[r])! > 0) missing--; m.set(s[r], m.get(s[r])! - 1); a.win(l, r).at({ l, r }).hot(r); t.let({ missing }).say(`"${s[r]}" is on the list. ${missing} still missing.`); }
      while (!missing) {
        const w = s.slice(l, r + 1), better = !best || w.length < best.length;
        if (better) best = w;
        a.win(l, r, 'ok').at({ l, r }); t.let({ best }).say(better ? `Complete: "${w}" is the shortest so far. Try to shrink it.` : `"${w}" is complete too, but not shorter. Shrink.`);
        if (m.has(s[l])) { m.set(s[l], m.get(s[l])! + 1); if (m.get(s[l])! > 0) { missing++; a.no(l); t.let({ missing }).say(`"${s[l]}" leaves and is missing now.`); } }
        l++;
      }
    }
    return best;
  }, [[{ s: 'a', t: 'aa' }, ''], [{ s: 'a', t: 'a' }, 'a']]),
  'minimum-window-subsequence': run('Walk forward until all letters of t were seen in order. From there walk back to find the latest possible start. Then search on behind that start.', ['O(n × m)', 'O(1)'], { s: 'abcdebdde', t: 'bde' }, 'bcde', (t, { s, t: w }) => {
    const a = t.chars('s', s), b = t.chars('t', w);
    let best = '', i = 0;
    t.let({ best }).say('The letters must appear in order, with gaps allowed.');
    for (;;) {
      let j = 0, k = i;
      for (; k < s.length && j < w.length; k++) if (s[k] === w[j]) { a.at({ i: k }).hot(k); b.at({ j }).ok(j); t.say(`Forward: found "${w[j]}".`); j++; }
      if (j < w.length) { t.say('The end of s: no further window.'); return best; }
      const end = k;
      k--; j = w.length - 1;
      while (j >= 0) { if (s[k] === w[j]) j--; k--; }
      const start = k + 1, better = !best || end - start < best.length;
      if (better) best = s.slice(start, end);
      a.win(start, end - 1, better ? 'ok' : 'win').at({ i: start }); t.let({ best }).say(`Backward: the latest start is ${start}. Window "${s.slice(start, end)}"${better ? ', the best so far.' : ', not shorter.'}`);
      i = start + 1;
    }
  }, [[{ s: 'abc', t: 'x' }, '']]),
  'number-of-substrings-containing-all-three-characters': run('For each end, look where a, b and c were seen last. Every start up to the earliest of these three gives a good substring.', ['O(n)', 'O(1)'], { s: 'abcabc' }, 10, (t, { s }) => {
    const a = t.chars('s', s), m = t.map<string>('last seen at');
    let total = 0;
    for (const c of 'abc') m.set(c, -1);
    t.let({ total }).say('-1 means: not seen yet.');
    [...s].forEach((c, i) => {
      m.set(c, i);
      const lo = Math.min(...m.v.values());
      total += lo + 1;
      a.win(Math.max(lo, 0), i, lo < 0 ? 'win' : 'ok').at({ i }); t.let({ total }).say(lo < 0 ? 'One of the letters is still missing.' : `The earliest of the three is at ${lo}. ${lo + 1} start${lo ? 's' : ''} work${lo ? '' : 's'}: 0 to ${lo}.`);
    });
    return total;
  }, [[{ s: 'aaacb' }, 3]]),
  'binary-subarrays-with-sum': run(`${exactly}`, ['O(n)', 'O(1)'], { nums: [1, 0, 1, 0, 1], goal: 2 }, 4, (t, { nums, goal }) => { const a = t.arr('nums', nums), x = atMost(t, a, goal, (v) => v, 'ones'), y = atMost(t, a, goal - 1, (v) => v, 'ones'); t.let({ answer: x - y }).say(`${x} - ${y} = ${x - y}`); return x - y; }, [[{ nums: [0, 0, 0, 0, 0], goal: 0 }, 15]]),
  'count-number-of-nice-subarrays': run(`${exactly} Only odd numbers count.`, ['O(n)', 'O(1)'], { nums: [1, 1, 2, 1, 1], k: 3 }, 2, (t, { nums, k }) => { const a = t.arr('nums', nums), x = atMost(t, a, k, (v) => v % 2, 'odd numbers'), y = atMost(t, a, k - 1, (v) => v % 2, 'odd numbers'); t.let({ answer: x - y }).say(`${x} - ${y} = ${x - y}`); return x - y; }, [[{ nums: [2, 4, 6], k: 1 }, 0]]),
  'subarrays-with-k-different-integers': run(exactly, ['O(n)', 'O(k)'], { nums: [1, 2, 1, 2, 3], k: 2 }, 7, (t, { nums, k }) => {
    const a = t.arr('nums', nums), m = t.map<number>('in the window');
    const most = (lim: number) => {
      let l = 0, total = 0;
      m.v.clear(); a.off().win(0, -1); t.let({ limit: lim, total }).say(`Count the parts with at most ${lim} different numbers.`);
      if (lim > 0) nums.forEach((x, r) => { add(m, x, 1); while (m.size > lim) add(m, nums[l++], -1); total += r - l + 1; a.win(l, r).at({ l, r }).hot(r); t.let({ total }).say(`${r - l + 1} part${r > l ? 's' : ''} ending here.`); });
      return total;
    };
    const x = most(k), y = most(k - 1);
    t.let({ answer: x - y }).say(`${x} - ${y} = ${x - y}`);
    return x - y;
  }, [[{ nums: [1, 2, 1, 3, 4], k: 3 }, 3]]),
  'permutation-in-string': run('A permutation has the same letter counts. Slide a window with the length of the word and compare counts; each step changes only two letters.', ['O(n)', 'O(26)'], { s1: 'ab', s2: 'eidbaooo' }, true, (t, { s1, s2 }) => {
    const a = t.chars('s2', s2), m = t.map<string>('still needed'), k = s1.length;
    for (const c of s1) add(m, c, 1);
    t.say(`The window has ${k} letters. When nothing is needed any more, it is a permutation.`);
    for (let r = 0; r < s2.length; r++) {
      add(m, s2[r], -1); if (r >= k) add(m, s2[r - k], 1);
      a.win(Math.max(0, r - k + 1), r, m.size ? 'win' : 'ok').at({ r }); t.say(m.size ? `"${s2[r]}" comes in${r >= k ? `, "${s2[r - k]}" goes out` : ''}. The counts do not match.` : 'All counts are zero: found.');
      if (!m.size) return true;
    }
    return false;
  }, [[{ s1: 'ab', s2: 'eidboaoo' }, false]]),
  'two-sum-ii-input-array-is-sorted': run('Sorted input: start with the smallest and the largest. Too small means the left one must grow, too large means the right one must shrink.', ['O(n)', 'O(1)'], { numbers: [2, 5, 7, 11, 15], target: 12 }, [2, 3], (t, { numbers, target }) => {
    const a = t.arr('numbers', numbers);
    let l = 0, r = numbers.length - 1;
    a.at({ l, r }); t.let({ target }).say('One pointer at each end.');
    while (l < r) {
      const s = numbers[l] + numbers[r];
      a.at({ l, r }).hot(l, r); t.let({ sum: s });
      if (s === target) { a.ok(l, r); t.say(`${s}: found. (Places are counted from 1.)`); return [l + 1, r + 1]; }
      if (s < target) { t.say(`${s} is too small. Even with the largest number, ${numbers[l]} is not enough: drop it.`); a.keep('dim', l++); } else { t.say(`${s} is too large. Even with the smallest number, ${numbers[r]} is too much: drop it.`); a.keep('dim', r--); }
    }
    return [];
  }, [[{ numbers: [2, 7, 11, 15], target: 9 }, [1, 2]]]),
  'container-with-most-water': run('The lower wall limits the water. Moving the higher wall can only make it worse, so always move the lower one.', ['O(n)', 'O(1)'], { height: [1, 8, 6, 2, 5, 4, 8, 3, 7] }, 49, (t, { height }) => {
    const a = t.bars('height', height);
    let l = 0, r = height.length - 1, best = 0;
    t.let({ best }).say('Start with the widest container.');
    while (l < r) {
      const area = Math.min(height[l], height[r]) * (r - l), left = height[l] < height[r];
      best = Math.max(best, area);
      a.win(l, r).at({ l, r }).hot(l, r); t.let({ area, best }).say(`${Math.min(height[l], height[r])} high × ${r - l} wide = ${area}. The ${left ? 'left' : 'right'} wall is ${height[l] === height[r] ? 'not higher' : 'lower'}: move it.`);
      if (left) l++; else r--;
    }
    return best;
  }, [[{ height: [1, 1] }, 1]]),
};

/* ---- greedy ---- */
const pad = (n: number) => `${Math.floor(n / 100)}:${String(n % 100).padStart(2, '0')}`;
const greedy: Runs = {
  'assign-cookies': run('Sort both. Give the smallest cookie that is enough to the child who is easiest to please. Nothing is wasted.', ['O(n log n)', 'O(1)'], { g: [1, 5, 3, 3, 4], s: [4, 2, 1, 2, 1, 3] }, 3, (t, { g, s }) => {
    const a = t.arr('children need', [...g].sort((x, y) => x - y)), b = t.arr('cookies', [...s].sort((x, y) => x - y));
    let i = 0;
    a.at({ child: 0 }); t.let({ happy: 0 }).say('Both are sorted.');
    for (let j = 0; j < b.v.length && i < a.v.length; j++) {
      b.at({ j });
      if (b.v[j] >= a.v[i]) { a.ok(i).keep('ok', i); b.ok(j).keep('ok', j); i++; a.at({ child: i }); t.let({ happy: i }).say(`Cookie ${b.v[j]} is enough for this child.`); } else { b.no(j).keep('dim', j); t.say(`Cookie ${b.v[j]} is too small even for the most modest child: useless.`); }
    }
    return i;
  }, [[{ g: [1, 2, 3], s: [1, 1] }, 1]]),
  'lemonade-change': run('Keep the change coins counted. For a 20, give back 10 + 5 if possible: a 5 is more useful than a 10, so save the fives.', ['O(n)', 'O(1)'], { bills: [5, 5, 5, 10, 20] }, true, (t, { bills }) => {
    const a = t.arr('bills', bills);
    let five = 0, ten = 0;
    t.let({ fives: 0, tens: 0 }).say('A lemonade costs 5. The till is empty.');
    for (let i = 0; i < bills.length; i++) {
      const b = bills[i];
      let note;
      a.at({ i }).hot(i);
      if (b === 5) { five++; note = 'Exactly 5: no change needed.'; } else if (b === 10) { five--; ten++; note = 'Give back one 5.'; } else if (ten) { ten--; five--; note = 'Give back 10 + 5.'; } else { five -= 3; note = 'No 10 there: give back three 5s.'; }
      if (five < 0) { a.no(i); t.let({ fives: 0, tens: ten }).say(`Change for ${b} is needed, but there are not enough fives: false.`); return false; }
      t.let({ fives: five, tens: ten }).say(note);
    }
    return true;
  }, [[{ bills: [5, 5, 10, 10, 20] }, false]]),
  'fractional-knapsack': run('Sort by value per weight. Take the best one completely, then the next, and of the last one just the part that still fits.', ['O(n log n)', 'O(1)'], { values: [60, 100, 120], weights: [10, 20, 30], capacity: 50 }, 240, (t, { values, weights, capacity }) => {
    const o = values.map((_, i) => i).sort((x, y) => values[y] / weights[y] - values[x] / weights[x]);
    const g = t.grid<string | number>('best value per kilo first', o.map((i) => [values[i], weights[i], +(values[i] / weights[i]).toFixed(2)]), { cols: ['value', 'weight', 'per kilo'], rows: o.map((i) => `item ${i}`) });
    let left = capacity, sum = 0;
    t.let({ 'room left': left, value: 0 }).say('Parts are allowed, so the best kilo always goes first.');
    o.forEach((i, r) => {
      if (!left) return;
      const w = Math.min(left, weights[i]);
      sum += (values[i] * w) / weights[i]; left -= w; g.keep('ok', [r, 0], [r, 1], [r, 2]);
      t.let({ 'room left': left, value: +sum.toFixed(2) }).say(w === weights[i] ? `Item ${i} fits completely.` : `Only ${w} of ${weights[i]} kilos fit: take that part, worth ${+((values[i] * w) / weights[i]).toFixed(2)}.`);
    });
    return +sum.toFixed(2);
  }),
  'jump-game-i': run('Remember the furthest place you can reach. Walk along; if you ever stand behind that limit, you could not have come here.', ['O(n)', 'O(1)'], { nums: [3, 2, 1, 0, 4] }, false, (t, { nums }) => {
    const a = t.arr('nums', nums);
    let far = 0;
    t.let({ furthest: 0 }).say('Only the furthest reachable place matters, not the way.');
    for (let i = 0; i < nums.length; i++) {
      if (i > far) { a.at({ i }).no(i); t.say(`Place ${i} is behind the limit ${far}: stuck.`); return false; }
      far = Math.max(far, i + nums[i]);
      a.win(0, Math.min(far, nums.length - 1)).at({ i }).hot(i); t.let({ furthest: far }).say(`From ${i} you can jump ${nums[i]}: the limit is ${far}.`);
      if (far >= nums.length - 1) { t.say('The end is reachable.'); return true; }
    }
    return true;
  }, [[{ nums: [2, 3, 1, 1, 4] }, true]]),
  'jump-game-ii': run('Think in waves: with one jump you reach a range, with two jumps the next range. When the range ends, one more jump is needed.', ['O(n)', 'O(1)'], { nums: [2, 3, 1, 1, 4] }, 2, (t, { nums }) => {
    const a = t.arr('nums', nums), n = nums.length;
    let end = 0, far = 0, jumps = 0;
    a.win(0, 0); t.let({ jumps, furthest: 0 }).say('With 0 jumps you are at place 0.');
    for (let i = 0; i < n - 1; i++) {
      far = Math.max(far, i + nums[i]);
      a.at({ i }).hot(i); t.let({ furthest: far }).say(`From ${i} you get as far as ${i + nums[i]}.`);
      if (i === end) { jumps++; const s = end + 1; end = far; a.win(s, Math.min(end, n - 1)); t.let({ jumps }).say(`The range is over: jump number ${jumps} opens the places ${s} to ${Math.min(end, n - 1)}.`); if (end >= n - 1) break; }
    }
    return jumps;
  }, [[{ nums: [0] }, 0], [{ nums: [1, 2, 3] }, 2]]),
  'shortest-job-first': run('Every job makes all later jobs wait. So short jobs go first.', ['O(n log n)', 'O(1)'], { jobs: [4, 3, 7, 1, 2] }, 4, (t, { jobs }) => {
    const s = [...jobs].sort((x, y) => x - y), a = t.bars('sorted by length', s);
    let time = 0, wait = 0;
    t.let({ clock: 0, 'waiting in total': 0 }).say('Sort by length.');
    s.forEach((x, i) => { wait += time; a.at({ i }).hot(i).keep('ok', i); t.let({ clock: time, 'waiting in total': wait }).say(`This job waited ${time} before it started. It runs for ${x}.`); time += x; });
    const r = Math.floor(wait / jobs.length);
    t.let({ clock: time, average: r }).say(`${wait} ÷ ${jobs.length} = ${r} (rounded down).`);
    return r;
  }),
  'job-sequencing-problem': run('Best paid first. Put each job on the latest free day before its deadline, so early days stay free for urgent ones.', ['O(n log n + n × days)', 'O(days)'], { jobs: [[1, 4, 20], [2, 1, 10], [3, 1, 40], [4, 1, 30]] }, [2, 60], (t, { jobs }) => {
    const s = [...jobs].sort((x, y) => y[2] - x[2]), g = t.grid('jobs, best paid first', s, { cols: ['id', 'deadline', 'profit'] }), D = Math.max(...jobs.map((j) => j[1]));
    const d = t.arr<string | number>('days', Array(D).fill(''), { index: Array.from({ length: D }, (_, i) => `day ${i + 1}`) });
    let c = 0, p = 0;
    t.let({ jobs: 0, profit: 0 }).say('One job per day.');
    s.forEach(([id, dl, pr], r) => {
      let day = dl - 1;
      while (day >= 0 && d.v[day] !== '') day--;
      g.hot([r, 0], [r, 1], [r, 2]);
      if (day < 0) { g.keep('dim', [r, 0], [r, 1], [r, 2]); t.say(`Job ${id}: every day up to ${dl} is taken. Drop it.`); return; }
      c++; p += pr; d.set(day, `job ${id}`).keep('ok', day); g.keep('ok', [r, 0], [r, 1], [r, 2]); t.let({ jobs: c, profit: p }).say(`Job ${id} goes to day ${day + 1}, the latest free one.`);
    });
    return [c, p];
  }),
  'n-meetings-in-one-room': run('Take the meeting that ends first: it leaves the most time for the others. Then the next one that starts after it, and so on.', ['O(n log n)', 'O(1)'], { start: [1, 3, 0, 5, 8, 5], end: [2, 4, 6, 7, 9, 9] }, 4, (t, { start, end }) => {
    const m = start.map((s, i) => [s, end[i]]).sort((x, y) => x[1] - y[1] || x[0] - y[0]), v = t.spans('sorted by end', m);
    let last = -1, c = 0;
    t.let({ meetings: 0 }).say('The top one ends first.');
    m.forEach(([s, e], i) => {
      if (s > last) { c++; last = e; v.line = e; v.keep('ok', i).ok(i); t.let({ meetings: c }).say(`Starts at ${s}, the room is free: take it. Busy until ${e}.`); } else { v.keep('dim', i).no(i); t.say(`Starts at ${s}, but the room is busy until ${last}.`); }
    });
    return c;
  }),
  'non-overlapping-intervals': run('Keeping as many as possible is the same as removing as few as possible. So sort by the end and keep every one that fits.', ['O(n log n)', 'O(1)'], { intervals: [[1, 2], [2, 3], [3, 4], [1, 3]] }, 1, (t, { intervals }) => {
    const m = [...intervals].sort((x, y) => x[1] - y[1]), v = t.spans('sorted by end', m);
    let last = -Infinity, out = 0;
    t.let({ removed: 0 }).say('The one that ends first leaves the most room.');
    m.forEach(([s, e], i) => {
      if (s >= last) { last = e; v.line = e; v.keep('ok', i).ok(i); t.say(`${s}–${e} fits: keep it.`); } else { out++; v.keep('dim', i).no(i); t.let({ removed: out }).say(`${s}–${e} starts before ${last}: remove it.`); }
    });
    return out;
  }, [[{ intervals: [[1, 2], [1, 2], [1, 2]] }, 2]]),
  'insert-interval': run('Three groups: those that end before the new one, those that touch it (swallow them), and those that start after it.', ['O(n)', 'O(1) besides the answer'], { intervals: [[1, 2], [3, 5], [6, 7], [8, 10], [12, 16]], newInterval: [4, 8] }, [[1, 2], [3, 10], [12, 16]], (t, { intervals, newInterval }) => {
    const v = t.spans('intervals', intervals), out = t.spans('answer', []);
    let [s, e] = newInterval, i = 0;
    t.let({ new: `${s}–${e}` }).say('The list is sorted.');
    for (; i < intervals.length && intervals[i][1] < s; i++) { out.add([intervals[i][0], intervals[i][1]]); v.ok(i); t.say(`${intervals[i].join('–')} ends before the new one starts: copy it.`); }
    for (; i < intervals.length && intervals[i][0] <= e; i++) { s = Math.min(s, intervals[i][0]); e = Math.max(e, intervals[i][1]); v.hot(i); t.let({ new: `${s}–${e}` }).say(`${intervals[i].join('–')} touches it: the new one grows to ${s}–${e}.`); }
    out.add([s, e]); out.ok(out.v.length - 1); t.say('Nothing touches it any more: write it down.');
    for (; i < intervals.length; i++) { out.add([intervals[i][0], intervals[i][1]]); v.ok(i); t.say(`${intervals[i].join('–')} comes after: copy it.`); }
    return out.v;
  }, [[{ intervals: [[1, 3], [6, 9]], newInterval: [2, 5] }, [[1, 5], [6, 9]]], [{ intervals: [], newInterval: [5, 7] }, [[5, 7]]]]),
  'merge-intervals': run('Sort by the start. Then an interval can only touch the last one you wrote: either it makes it longer, or a new one begins.', ['O(n log n)', 'O(n)'], { intervals: [[8, 10], [1, 3], [2, 6], [15, 18]] }, [[1, 6], [8, 10], [15, 18]], (t, { intervals }) => {
    const m = [...intervals].sort((x, y) => x[0] - y[0]), v = t.spans('sorted by start', m), out = t.spans('merged', []);
    t.say('Sorting puts possible partners next to each other.');
    m.forEach(([s, e], i) => {
      const last = out.v[out.v.length - 1];
      v.hot(i);
      if (last && s <= last[1]) { last[1] = Math.max(last[1], e); out.ok(out.v.length - 1); t.say(`${s}–${e} starts before ${last[0]}–… ends: join them to ${last[0]}–${last[1]}.`); } else { out.add([s, e]); out.hot(out.v.length - 1); t.say(`${s}–${e} touches nothing: a new block.`); }
    });
    return out.v;
  }, [[{ intervals: [[1, 4], [4, 5]] }, [[1, 5]]]]),
  'minimum-number-of-platforms-required-for-a-railway': run('Forget which train is which. Sort all arrivals and all departures. An arrival before the next departure needs one more platform.', ['O(n log n)', 'O(1)'], { arrival: [900, 940, 950, 1100, 1500, 1800], departure: [910, 1200, 1120, 1130, 1900, 2000] }, 3, (t, { arrival, departure }) => {
    const A = [...arrival].sort((x, y) => x - y), D = [...departure].sort((x, y) => x - y), a = t.arr<string>('arrivals', A.map(pad)), d = t.arr<string>('departures', D.map(pad));
    let i = 0, j = 0, now = 0, best = 0;
    a.at({ i }); d.at({ j }); t.let({ 'in the station': 0, platforms: 0 }).say('Go through the day in order.');
    while (i < A.length) {
      if (A[i] <= D[j]) { now++; best = Math.max(best, now); a.hot(i); t.let({ 'in the station': now, platforms: best }).say(`${pad(A[i])}: a train arrives.`); a.keep('dim', i); i++; } else { now--; d.hot(j); t.let({ 'in the station': now }).say(`${pad(D[j])}: a train leaves first, its platform is free.`); d.keep('dim', j); j++; }
      a.at({ i }); d.at({ j });
    }
    return best;
  }),
  'valid-paranthesis-checker': run('A star can be "(", ")" or nothing. So do not count one number but a range: the fewest and the most brackets that could be open.', ['O(n)', 'O(1)'], { s: '(*))' }, true, (t, { s }) => {
    const a = t.chars('s', s);
    let lo = 0, hi = 0;
    t.let({ fewest: 0, most: 0 }).say('How many could be open?');
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '(') { lo++; hi++; } else if (s[i] === ')') { lo--; hi--; } else { lo--; hi++; }
      a.at({ i }).hot(i);
      if (hi < 0) { a.no(i); t.let({ fewest: 0, most: hi }).say('Even with every star as "(", there are too many ")".'); return false; }
      lo = Math.max(lo, 0);
      t.let({ fewest: lo, most: hi }).say(s[i] === '*' ? 'A star: one fewer or one more could be open.' : `"${s[i]}" changes both.`);
    }
    t.say(lo === 0 ? '0 open brackets is possible: valid.' : `At least ${lo} stay open: not valid.`);
    return lo === 0;
  }, [[{ s: '(' }, false], [{ s: '*' }, true], [{ s: '(((*' }, false]]),
  'candy': run('Look at the two neighbours separately. From the left: more than the left neighbour if rated higher. From the right: the same for the right neighbour. Take the larger of both.', ['O(n)', 'O(n)'], { ratings: [1, 0, 2, 3, 1] }, 9, (t, { ratings }) => {
    t.bars('ratings', ratings); const c = t.arr<number>('candies', ratings.map(() => 1)), n = ratings.length;
    t.say('Everybody gets one.');
    for (let i = 1; i < n; i++) if (ratings[i] > ratings[i - 1]) { c.set(i, c.v[i - 1] + 1).at({ i }); t.say(`${ratings[i]} > ${ratings[i - 1]} on the left: one more than the neighbour.`); }
    t.say('Now from the right.');
    for (let i = n - 2; i >= 0; i--) if (ratings[i] > ratings[i + 1]) { const x = Math.max(c.v[i], c.v[i + 1] + 1), was = c.v[i]; c.set(i, x).at({ i }); t.say(x === was ? `${ratings[i]} > ${ratings[i + 1]}: ${was} is already enough.` : `${ratings[i]} > ${ratings[i + 1]} on the right: raise it to ${x}.`); }
    const s = c.v.reduce((x, y) => x + y, 0);
    t.let({ total: s }).say(`Together ${s}.`);
    return s;
  }, [[{ ratings: [1, 0, 2] }, 5], [{ ratings: [1, 2, 2] }, 4]]),
  'gas-station': run('If the total gas is enough, a start exists. And if you run dry at station i, no station between your start and i can be the start either: try i + 1.', ['O(n)', 'O(1)'], { gas: [1, 2, 3, 4, 5], cost: [3, 4, 5, 1, 2] }, 3, (t, { gas, cost }) => {
    const a = t.arr('gas - cost', gas.map((g, i) => g - cost[i]));
    let tank = 0, total = 0, start = 0;
    a.at({ start }); t.let({ tank, total }).say('Only the difference at each station matters.');
    a.v.forEach((d, i) => {
      tank += d; total += d;
      const dry = tank < 0;
      a.at({ i }).hot(i); if (dry) a.no(i);
      t.let({ tank, total }).say(dry ? `The tank is at ${tank}: dry. Start again at ${i + 1} with an empty tank.` : `Tank: ${tank}.`);
      if (dry) { start = i + 1; tank = 0; a.at({ start }); }
    });
    t.say(total < 0 ? 'In total there is not enough gas: impossible.' : `In total there is enough gas, so ${start} works.`);
    return total < 0 ? -1 : start;
  }, [[{ gas: [2, 3, 4], cost: [3, 4, 3] }, -1]]),
};

export default { ...windows, ...greedy } satisfies Runs;
