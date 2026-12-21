import { run, type Run, type Runs } from '../engine';

/* ---- patterns: one row at a time ---- */
const LETTER = (i: number) => String.fromCharCode(65 + i);
const seq = (n: number, f: (i: number) => unknown) => Array.from({ length: Math.max(0, n) }, (_, i) => f(i)).join('');
function pattern(idea: string, rows: (n: number) => number, row: (i: number, n: number) => [string, string], want: string[]): Run {
  return run(`${idea} Always ask three things: how many rows, what stands in one row, and how that depends on the row number.`, ['O(n²)', 'O(1)'], { n: 4 }, want, (t, { n }) => {
    const out = t.text('output');
    t.let({ n });
    t.say(`The outer loop makes ${rows(n)} rows. The inner loops fill one row.`);
    for (let i = 0; i < rows(n); i++) {
      const [line, why] = row(i, n);
      t.let({ row: i + 1 });
      out.push(line);
      t.say(`Row ${i + 1}: ${why}.`);
    }
    return out.v;
  });
}
const same = (rows: number) => rows;

const patterns: Runs = {
  'pattern-1': pattern('Every row is equal: n stars.', same, (_, n) => ['*'.repeat(n), `${n} stars, whatever the row is`], ['****', '****', '****', '****']),
  'pattern-2': pattern('Row i has i stars.', same, (i) => ['*'.repeat(i + 1), `as many stars as the row number, ${i + 1}`], ['*', '**', '***', '****']),
  'pattern-3': pattern('Row i counts from 1 to i. Print the column number.', same, (i) => [seq(i + 1, (j) => j + 1), `the column number, from 1 up to ${i + 1}`], ['1', '12', '123', '1234']),
  'pattern-4': pattern('Row i repeats its own number. Print the row number.', same, (i) => [String(i + 1).repeat(i + 1), `the row number ${i + 1}, printed ${i + 1} times`], ['1', '22', '333', '4444']),
  'pattern-5': pattern('The rows get shorter: row i has n - i + 1 stars.', same, (i, n) => ['*'.repeat(n - i), `${n} - ${i} = ${n - i} stars`], ['****', '***', '**', '*']),
  'pattern-6': pattern('The rows get shorter and count from 1.', same, (i, n) => [seq(n - i, (j) => j + 1), `count from 1 to ${n - i}`], ['1234', '123', '12', '1']),
  'pattern-7': pattern('A pyramid is spaces, then stars. Spaces go down by 1 while stars go up by 2.', same, (i, n) => [' '.repeat(n - i - 1) + '*'.repeat(2 * i + 1), `${n - i - 1} spaces, then 2 × ${i} + 1 = ${2 * i + 1} stars`], ['   *', '  ***', ' *****', '*******']),
  'pattern-8': pattern('The pyramid upside down: spaces go up by 1, stars go down by 2.', same, (i, n) => [' '.repeat(i) + '*'.repeat(2 * (n - i) - 1), `${i} spaces, then ${2 * (n - i) - 1} stars`], ['*******', ' *****', '  ***', '   *']),
  'pattern-9': pattern('A diamond is the pyramid followed by the same pyramid upside down.', (n) => 2 * n, (r, n) => { const i = r < n ? r : 2 * n - 1 - r; return [' '.repeat(n - i - 1) + '*'.repeat(2 * i + 1), `${r < n ? 'upper' : 'lower'} half, ${n - i - 1} spaces and ${2 * i + 1} stars`]; }, ['   *', '  ***', ' *****', '*******', '*******', ' *****', '  ***', '   *']),
  'pattern-10': pattern('Stars grow until the middle row and shrink after it.', (n) => 2 * n - 1, (r, n) => { const s = r < n ? r + 1 : 2 * n - r - 1; return ['*'.repeat(s), r < n ? `still growing, ${s} stars` : `past the middle, so 2 × ${n} - ${r + 1} = ${s} stars`]; }, ['*', '**', '***', '****', '***', '**', '*']),
  'pattern-11': pattern('0 and 1 take turns. Even or odd decides: (row + column) even gives 1.', same, (i) => [seq(i + 1, (j) => ((i + j) % 2 === 0 ? 1 : 0)), `starts with ${i % 2 === 0 ? 1 : 0} and flips at every step`], ['1', '01', '101', '0101']),
  'pattern-12': pattern('Numbers going up, spaces, the same numbers going down. The spaces shrink by 2 per row.', same, (i, n) => [seq(i + 1, (j) => j + 1) + ' '.repeat(2 * (n - i - 1)) + seq(i + 1, (j) => i + 1 - j), `up to ${i + 1}, then ${2 * (n - i - 1)} spaces, then back down`], ['1      1', '12    21', '123  321', '12344321']),
  'pattern-13': pattern('One counter that never starts again. It lives outside both loops.', same, (i) => [Array.from({ length: i + 1 }, (_, j) => (i * (i + 1)) / 2 + j + 1).join(' '), `the counter goes on from ${(i * (i + 1)) / 2 + 1}`], ['1', '2 3', '4 5 6', '7 8 9 10']),
  'pattern-14': pattern('Like counting to i, with letters: a letter is A plus the column number.', same, (i) => [seq(i + 1, LETTER), `letters A to ${LETTER(i)}`], ['A', 'AB', 'ABC', 'ABCD']),
  'pattern-15': pattern('Letters from A, one fewer in every row.', same, (i, n) => [seq(n - i, LETTER), `letters A to ${LETTER(n - i - 1)}`], ['ABCD', 'ABC', 'AB', 'A']),
  'pattern-16': pattern('The letter depends on the row, not on the column.', same, (i) => [LETTER(i).repeat(i + 1), `the letter ${LETTER(i)}, ${i + 1} times`], ['A', 'BB', 'CCC', 'DDDD']),
  'pattern-17': pattern('Spaces, letters going up to the middle, letters going down.', same, (i, n) => [' '.repeat(n - i - 1) + seq(i + 1, LETTER) + seq(i, (j) => LETTER(i - 1 - j)), `${n - i - 1} spaces, up to ${LETTER(i)} and back`], ['   A', '  ABA', ' ABCBA', 'ABCDCBA']),
  'pattern-18': pattern('Every row ends with the last letter and starts one letter earlier.', same, (i, n) => [seq(i + 1, (j) => LETTER(n - 1 - i + j)), `start at ${LETTER(n - 1 - i)}, end at ${LETTER(n - 1)}`], ['D', 'CD', 'BCD', 'ABCD']),
  'pattern-19': pattern('Stars, a hole, stars. The hole grows by 2 and then shrinks by 2.', (n) => 2 * n, (r, n) => { const h = r < n ? r : 2 * n - 1 - r; return ['*'.repeat(n - h) + ' '.repeat(2 * h) + '*'.repeat(n - h), `${n - h} stars, a hole of ${2 * h}, ${n - h} stars`]; }, ['********', '***  ***', '**    **', '*      *', '*      *', '**    **', '***  ***', '********']),
  'pattern-20': pattern('A butterfly: two wings that grow until the middle row, with a hole between them.', (n) => 2 * n - 1, (r, n) => { const s = r < n ? r + 1 : 2 * n - r - 1; return ['*'.repeat(s) + ' '.repeat(2 * (n - s)) + '*'.repeat(s), `wings of ${s}, a hole of 2 × (${n} - ${s}) = ${2 * (n - s)}`]; }, ['*      *', '**    **', '***  ***', '********', '***  ***', '**    **', '*      *']),
  'pattern-21': pattern('Only the border is drawn: first row, last row, first column, last column.', same, (i, n) => [seq(n, (j) => (i === 0 || j === 0 || i === n - 1 || j === n - 1 ? '*' : ' ')), i === 0 || i === n - 1 ? 'a border row, all stars' : 'only the first and the last column'], ['****', '*  *', '*  *', '****']),
  'pattern-22': pattern('Rings of numbers. The number in a cell is n minus its distance to the nearest edge.', (n) => 2 * n - 1, (i, n) => { const last = 2 * n - 2; return [seq(2 * n - 1, (j) => n - Math.min(i, j, last - i, last - j)), `${n} minus the distance to the nearest of the four edges`]; }, ['4444444', '4333334', '4322234', '4321234', '4322234', '4333334', '4444444']),
};

/* ---- maths ---- */
const digitsOf = 'Two tools take any number apart: `n % 10` gives the last digit and `n / 10` removes it.';
const maths: Runs = {
  'count-all-digits-of-a-number': run(`${digitsOf} Count how often you can remove one.`, ['O(log n)', 'O(1)'], { n: 7789 }, 4, (t, { n }) => {
    let count = 0;
    t.let({ n, count }).say('How many digits? Remove the last digit until nothing is left.');
    do {
      const d = n % 10;
      n = Math.floor(n / 10);
      count++;
      t.let({ n, count }).say(`Take away the ${d}. That is digit number ${count}.`);
    } while (n > 0);
    return count;
  }, [[{ n: 0 }, 1]]),
  'count-number-of-odd-digits-in-a-number': run(`${digitsOf} Look at each digit once and count the odd ones.`, ['O(log n)', 'O(1)'], { n: 5823 }, 2, (t, { n }) => {
    let odd = 0;
    t.let({ n, odd }).say('Read the digits from the back.');
    while (n > 0) {
      const d = n % 10;
      n = Math.floor(n / 10);
      if (d % 2 === 1) odd++;
      t.let({ n, digit: d, odd }).say(d % 2 === 1 ? `${d} is odd, so count it.` : `${d} is even, skip it.`);
    }
    return odd;
  }),
  'reverse-a-number': run(`${digitsOf} Push each removed digit onto the answer: answer × 10 + digit. Check the limit of a 32-bit int before pushing.`, ['O(log n)', 'O(1)'], { x: -1234 }, -4321, (t, { x }) => {
    const sign = x < 0 ? -1 : 1;
    let n = Math.abs(x);
    let rev = 0;
    t.let({ n, rev }).say(`Keep the sign (${sign < 0 ? 'minus' : 'plus'}) aside and work with ${n}.`);
    while (n > 0) {
      const d = n % 10;
      if (rev > (2147483647 - d) / 10) { t.let({ digit: d }).say(`${rev} × 10 + ${d} does not fit into 32 bits. The question asks for 0 then.`); return 0; }
      rev = rev * 10 + d;
      n = Math.floor(n / 10);
      t.let({ n, digit: d, rev }).say(`Move ${d} over: the answer so far is ${rev}.`);
    }
    return rev * sign || 0;
  }, [[{ x: 120 }, 21], [{ x: 1999999999 }, 0]]),
  'palindrome-number': run('Turn the number around and compare. A minus sign can never be a palindrome.', ['O(log n)', 'O(1)'], { x: 1221 }, true, (t, { x }) => {
    if (x < 0) { t.let({ x }).say('A negative number ends with its minus sign when read backwards. Not a palindrome.'); return false; }
    let n = x, rev = 0;
    t.let({ x, n, rev }).say('Build the number backwards, digit by digit.');
    while (n > 0) {
      rev = rev * 10 + (n % 10);
      n = Math.floor(n / 10);
      t.let({ n, rev }).say(`Backwards so far: ${rev}.`);
    }
    t.say(rev === x ? `${rev} equals ${x}: a palindrome.` : `${rev} is not ${x}.`);
    return rev === x;
  }, [[{ x: 10 }, false], [{ x: -121 }, false]]),
  'return-the-largest-digit-in-a-number': run(`${digitsOf} Keep the best digit you have seen.`, ['O(log n)', 'O(1)'], { n: 25863 }, 8, (t, { n }) => {
    let best = 0;
    t.let({ n, best }).say('No digit seen yet, so the best is 0.');
    while (n > 0) {
      const d = n % 10;
      n = Math.floor(n / 10);
      const better = d > best;
      best = Math.max(best, d);
      t.let({ n, digit: d, best }).say(better ? `${d} is the new best.` : `${d} does not beat ${best}.`);
    }
    return best;
  }),
  'factorial-of-a-given-number-i': run('n! means 1 × 2 × … × n. Start with 1 and multiply one number after the other.', ['O(n)', 'O(1)'], { n: 5 }, 120, (t, { n }) => {
    let f = 1;
    t.let({ n, result: f }).say('Start with 1, because multiplying by 1 changes nothing.');
    for (let i = 2; i <= n; i++) { const was = f; f *= i; t.let({ i, result: f }).say(`${was} × ${i} = ${f}`); }
    return f;
  }, [[{ n: 0 }, 1]]),
  'check-if-the-number-if-armstrong': run('An Armstrong number equals the sum of its digits, each raised to the number of digits. Count the digits first, then add up.', ['O(log n)', 'O(1)'], { n: 153 }, true, (t, { n }) => {
    const k = String(n).length;
    let left = n, sum = 0;
    t.let({ n, digits: k, sum }).say(`${n} has ${k} digits, so every digit is raised to the power ${k}.`);
    while (left > 0) {
      const d = left % 10;
      left = Math.floor(left / 10);
      sum += d ** k;
      t.let({ left, sum }).say(`${d}^${k} = ${d ** k}. The sum is ${sum}.`);
    }
    t.say(sum === n ? `${sum} is the number itself: yes.` : `${sum} is not ${n}: no.`);
    return sum === n;
  }, [[{ n: 123 }, false]]),
  'check-for-perfect-number': run('Add up all divisors smaller than n. Divisors come in pairs (d and n / d), so looking up to √n is enough.', ['O(√n)', 'O(1)'], { n: 28 }, true, (t, { n }) => {
    let sum = n > 1 ? 1 : 0;
    t.let({ n, sum }).say('1 divides everything. n itself does not count.');
    for (let d = 2; d * d <= n; d++) {
      if (n % d) { t.let({ d }).say(`${d} does not divide ${n}.`); continue; }
      sum += d + (d * d === n ? 0 : n / d);
      t.let({ d, sum }).say(d * d === n ? `${d} × ${d} = ${n}: count ${d} once.` : `${d} × ${n / d} = ${n}: two divisors found at once. Sum ${sum}.`);
    }
    t.say(sum === n ? `The divisors add up to ${n}: perfect.` : `The divisors add up to ${sum}, not ${n}.`);
    return sum === n;
  }, [[{ n: 7 }, false], [{ n: 6 }, true]]),
  'check-for-prime-number': run('A prime has no divisor except 1 and itself. If n = a × b, one of the two is at most √n, so search only up to there.', ['O(√n)', 'O(1)'], { n: 53 }, true, (t, { n }) => {
    if (n < 2) { t.let({ n }).say('Numbers below 2 are not prime.'); return false; }
    t.let({ n }).say(`Try the divisors 2, 3, … as long as d × d ≤ ${n}.`);
    for (let d = 2; d * d <= n; d++) {
      t.let({ d, 'd × d': d * d, rest: n % d }).say(n % d ? `${n} ÷ ${d} leaves ${n % d}. Go on.` : `${d} divides ${n}. Not prime.`);
      if (n % d === 0) return false;
    }
    t.say('No divisor up to the square root, so there is none at all. Prime.');
    return true;
  }, [[{ n: 1 }, false], [{ n: 49 }, false]]),
  'count-of-prime-numbers-till-n': run('The sieve: instead of testing every number, take each prime and cross out its multiples. What is never crossed out is prime.', ['O(n log log n)', 'O(n)'], { n: 30 }, 10, (t, { n }) => {
    const a = t.arr<number>('numbers', Array.from({ length: Math.max(0, n) }, (_, i) => i));
    const out = Array(n).fill(false);
    a.keep('dim', 0, 1).off();
    t.say(`Count the primes below ${n}. 0 and 1 are out.`);
    for (let p = 2; p * p < n; p++) {
      if (out[p]) continue;
      a.keep('ok', p);
      const hit: number[] = [];
      for (let m = p * p; m < n; m += p) if (!out[m]) { out[m] = true; hit.push(m); }
      a.keep('dim', ...hit).no(...hit);
      t.let({ p }).say(`${p} is prime. Cross out its multiples from ${p} × ${p}; smaller ones were crossed out by smaller primes.`);
    }
    let count = 0;
    for (let i = 2; i < n; i++) if (!out[i]) { count++; a.keep('ok', i); }
    t.let({ count }).say(`${count} numbers survived. They are the primes.`);
    return count;
  }, [[{ n: 10 }, 4], [{ n: 0 }, 0]]),
  'gcd-of-two-numbers': run('Whatever divides a and b also divides the rest of a ÷ b. So replace the pair (a, b) by (b, a % b) until the rest is 0.', ['O(log min(a, b))', 'O(1)'], { a: 48, b: 36 }, 12, (t, { a, b }) => {
    t.let({ a, b }).say('Euclid: make the numbers smaller without changing their greatest common divisor.');
    while (b) { const r = a % b; const note = `${a} ÷ ${b} leaves ${r}. The pair is now (${b}, ${r}).`; a = b; b = r; t.let({ a, b }).say(note); }
    t.say(`The rest is 0, so ${a} divides both. That is the answer.`);
    return a;
  }, [[{ a: 17, b: 5 }, 1]]),
  'lcm-of-two-numbers': run('a × b contains the common part twice. Divide it out once: lcm = a ÷ gcd × b.', ['O(log min(a, b))', 'O(1)'], { a: 12, b: 18 }, 36, (t, { a, b }) => {
    let x = a, y = b;
    t.let({ a, b, x, y }).say('First find the greatest common divisor.');
    while (y) { [x, y] = [y, x % y]; t.let({ x, y }).say(`Euclid step: (${x}, ${y}).`); }
    const l = (a / x) * b;
    t.let({ gcd: x, lcm: l }).say(`${a} ÷ ${x} × ${b} = ${l}. Dividing first keeps the numbers small.`);
    return l;
  }),
  'divisors-of-a-number': run('Divisors come in pairs: if d divides n, so does n / d. Walk only up to √n and collect both.', ['O(√n)', 'O(1)'], { n: 36 }, [1, 2, 3, 4, 6, 9, 12, 18, 36], (t, { n }) => {
    const small = t.arr<number>('small ones', []), big = t.arr<number>('their partners', []);
    t.let({ n }).say(`Try d while d × d ≤ ${n}.`);
    for (let d = 1; d * d <= n; d++) {
      if (n % d) { t.let({ d }).say(`${d} does not divide ${n}.`); continue; }
      small.push(d);
      if (d * d !== n) big.push(n / d);
      t.let({ d }).say(d * d === n ? `${d} × ${d}: its own partner, taken once.` : `${d} × ${n / d} = ${n}: take both.`);
    }
    return [...small.v, ...[...big.v].reverse()];
  }),
};

/* ---- first steps with arrays and hashing ---- */
const arrays: Runs = {
  'sum-of-array-elements': run('One variable that remembers the sum so far. Visit each element once.', ['O(n)', 'O(1)'], { nums: [4, 7, 1, 9, 2] }, 23, (t, { nums }) => {
    const a = t.arr('nums', nums);
    let sum = 0;
    t.let({ sum }).say('Nothing added yet: the sum is 0.');
    nums.forEach((x, i) => { sum += x; a.at({ i }).hot(i); t.let({ sum }).say(`Add ${x}. The sum is ${sum}.`); });
    return sum;
  }),
  'count-of-odd-numbers-in-array': run('A number is odd when `x % 2` is not 0. Ask every element.', ['O(n)', 'O(1)'], { nums: [3, 8, 5, 6, 11] }, 3, (t, { nums }) => {
    const a = t.arr('nums', nums);
    let odd = 0;
    t.let({ odd }).say('Ask every number: does 2 leave a rest?');
    nums.forEach((x, i) => {
      a.at({ i });
      if (x % 2) { odd++; a.ok(i).keep('ok', i); } else a.hot(i);
      t.let({ odd }).say(x % 2 ? `${x} is odd. That makes ${odd}.` : `${x} is even.`);
    });
    return odd;
  }),
  'check-if-the-array-is-sorted-i': run('An array is sorted when no element is smaller than the one before it. One bad pair is enough to say no.', ['O(n)', 'O(1)'], { nums: [1, 3, 3, 7, 6, 9] }, false, (t, { nums }) => {
    const a = t.arr('nums', nums);
    t.say('Compare each element with its left neighbour.');
    for (let i = 1; i < nums.length; i++) {
      a.at({ i });
      if (nums[i] < nums[i - 1]) { a.no(i - 1, i); t.say(`${nums[i]} is smaller than ${nums[i - 1]}. Not sorted, stop here.`); return false; }
      a.ok(i - 1, i);
      t.say(`${nums[i - 1]} ≤ ${nums[i]}: fine.`);
    }
    t.say('Every pair was fine. Sorted.');
    return true;
  }, [[{ nums: [1, 2, 3] }, true]]),
  'reverse-an-array': run('Swap the first with the last, the second with the second last, and stop when the two hands meet.', ['O(n)', 'O(1)'], { nums: [1, 2, 3, 4, 5] }, [5, 4, 3, 2, 1], (t, { nums }) => {
    const a = t.arr('nums', nums);
    let l = 0, r = nums.length - 1;
    a.at({ l, r });
    t.say('One hand at each end.');
    while (l < r) {
      a.swap(l, r).keep('ok', l, r);
      t.say(`Swap ${a.v[r]} and ${a.v[l]}. These two places are final.`);
      l++; r--;
      a.at({ l, r });
    }
    if (l === r) { a.keep('ok', l); t.say('The one in the middle stays where it is.'); }
    return a.v;
  }, [[{ nums: [1, 2] }, [2, 1]]]),
  'highest-occurring-element-in-an-array': run('Count first, decide later: a hash map holds how often each value appeared.', ['O(n)', 'O(n)'], { nums: [1, 2, 2, 3, 3, 3] }, 3, (t, { nums }) => {
    const a = t.arr('nums', nums), m = t.map<number>('how often');
    t.say('Fill the map in one walk.');
    nums.forEach((x, i) => { m.set(x, (m.get(x) ?? 0) + 1); a.at({ i }).hot(i); t.say(`${x} seen ${m.get(x)} times.`); });
    let best = nums[0];
    for (const [x, c] of m.v) if (c > m.get(best)! || (c === m.get(best)! && x < best)) best = x;
    m.ok(best);
    t.say(`The highest count belongs to ${best}. (When two are equal, take the smaller value.)`);
    return best;
  }, [[{ nums: [4, 4, 5, 5, 6] }, 4]]),
  'second-highest-occurring-element': run('Count with a map, then keep the two best counts while you read the map once.', ['O(n)', 'O(n)'], { nums: [4, 4, 5, 5, 6, 7, 5] }, 4, (t, { nums }) => {
    const a = t.arr('nums', nums), m = t.map<number>('how often');
    nums.forEach((x, i) => { m.set(x, (m.get(x) ?? 0) + 1); a.at({ i }).hot(i); t.say(`${x} seen ${m.get(x)} times.`); });
    let top = 0, second = 0, value = -1;
    for (const c of m.v.values()) top = Math.max(top, c);
    t.let({ 'highest count': top }).say(`The highest count is ${top}. Now look for the best count below it.`);
    for (const [x, c] of m.v) {
      if (c < top && (c > second || (c === second && x < value))) { second = c; value = x; }
      m.hot(x);
      t.let({ 'second count': second, value }).say(c === top ? `${x} has the highest count, skip it.` : `${x} has count ${c}. Second place: ${value}.`);
    }
    return value;
  }, [[{ nums: [1, 1] }, -1]]),
  'sum-of-highest-and-lowest-frequency': run('Only the counts matter here. Fill the map, then take the largest and the smallest count.', ['O(n)', 'O(n)'], { nums: [1, 2, 2, 3, 3, 3] }, 4, (t, { nums }) => {
    const a = t.arr('nums', nums), m = t.map<number>('how often');
    nums.forEach((x, i) => { m.set(x, (m.get(x) ?? 0) + 1); a.at({ i }).hot(i); t.say(`${x} seen ${m.get(x)} times.`); });
    const hi = Math.max(...m.v.values()), lo = Math.min(...m.v.values());
    t.let({ highest: hi, lowest: lo, sum: hi + lo }).say(`${hi} + ${lo} = ${hi + lo}`);
    return hi + lo;
  }),
};

/* ---- strings ---- */
const isWord = (c: string) => /[a-z0-9]/i.test(c);
const strings: Runs = {
  'reverse-a-string-ii': run('The same as reversing an array: swap from both ends towards the middle, without a second string.', ['O(n)', 'O(1)'], { s: 'hello' }, 'olleh', (t, { s }) => {
    const a = t.chars('s', s);
    let l = 0, r = s.length - 1;
    a.at({ l, r });
    t.say('One hand at each end.');
    while (l < r) { a.swap(l, r).keep('ok', l, r); t.say(`Swap "${a.v[r]}" and "${a.v[l]}".`); l++; r--; a.at({ l, r }); }
    return a.v.join('');
  }),
  'palindrome-check': run('Read from both ends at once. Skip everything that is not a letter or a digit, and compare without caring about upper case.', ['O(n)', 'O(1)'], { s: 'Nurses, run!' }, true, (t, { s }) => {
    const a = t.chars('s', s);
    let l = 0, r = s.length - 1;
    a.at({ l, r });
    t.say('The two hands must always see the same letter.');
    while (l < r) {
      a.at({ l, r });
      if (!isWord(s[l])) { a.keep('dim', l); t.say(`"${s[l]}" does not count. Move the left hand.`); l++; continue; }
      if (!isWord(s[r])) { a.keep('dim', r); t.say(`"${s[r]}" does not count. Move the right hand.`); r--; continue; }
      if (s[l].toLowerCase() !== s[r].toLowerCase()) { a.no(l, r); t.say(`"${s[l]}" and "${s[r]}" differ. Not a palindrome.`); return false; }
      a.ok(l, r).keep('ok', l, r);
      t.say(`"${s[l]}" matches "${s[r]}".`);
      l++; r--;
    }
    t.say('The hands met without a difference. A palindrome.');
    return true;
  }, [[{ s: 'race a car' }, false], [{ s: ' ' }, true]]),
  'largest-odd-number-in-a-string': run('A number is odd when its last digit is odd. So cut from the right until an odd digit is at the end; everything before it can stay.', ['O(n)', 'O(1)'], { num: '35428' }, '35', (t, { num }) => {
    const a = t.chars('num', num);
    t.say('A longer number is a larger number, so cut as little as possible.');
    for (let i = num.length - 1; i >= 0; i--) {
      a.at({ i });
      if (Number(num[i]) % 2) { a.win(0, i, 'ok'); t.say(`${num[i]} is odd. Keep everything up to here.`); return num.slice(0, i + 1); }
      a.no(i).keep('dim', i);
      t.say(`${num[i]} is even, cut it off.`);
    }
    t.say('No odd digit at all: the answer is empty.');
    return '';
  }, [[{ num: '4206' }, '']]),
  'longest-common-prefix': run('Compare column by column. The first column where the words disagree, or where a word ends, is the end of the prefix.', ['O(total letters)', 'O(1)'], { strs: ['flower', 'flow', 'flight'] }, 'fl', (t, { strs }) => {
    const g = t.grid('words', strs.map((s) => [...s]));
    t.say('Look at one column of letters at a time.');
    for (let c = 0; ; c++) {
      const bad = strs.findIndex((s) => c >= s.length || s[c] !== strs[0][c]);
      if (bad >= 0) {
        if (strs[bad][c]) g.no([bad, c]);
        t.let({ prefix: strs[0].slice(0, c) }).say(c >= strs[bad].length ? `"${strs[bad]}" is over. The prefix ends here.` : `"${strs[bad]}" has "${strs[bad][c]}" here, the first word has "${strs[0][c] ?? 'nothing'}". Stop.`);
        return strs[0].slice(0, c);
      }
      g.keep('ok', ...strs.map((_, r) => [r, c]));
      t.let({ prefix: strs[0].slice(0, c + 1) }).say(`All words have "${strs[0][c]}" in column ${c + 1}.`);
    }
  }, [[{ strs: ['dog', 'racecar', 'car'] }, ''], [{ strs: ['a'] }, 'a']]),
  'isomorphic-string': run('Each letter of the first word must always turn into the same letter, and two letters may not turn into one. So keep two maps, one for each direction.', ['O(n)', 'O(1)'], { s: 'paper', t: 'title' }, true, (t, { s, t: w }) => {
    const a = t.chars('s', s), b = t.chars('t', w), go = t.map<string, string>('s → t'), back = t.map<string, string>('t → s');
    if (s.length !== w.length) { t.say('Different lengths can never match.'); return false; }
    t.say('Walk both words together and write down who turns into whom.');
    for (let i = 0; i < s.length; i++) {
      a.at({ i }).hot(i); b.at({ i }).hot(i);
      if ((go.get(s[i]) ?? w[i]) !== w[i] || (back.get(w[i]) ?? s[i]) !== s[i]) {
        a.no(i); b.no(i); go.hot(s[i]); back.hot(w[i]);
        t.say(`"${s[i]}" → "${w[i]}" breaks an earlier promise. Not isomorphic.`);
        return false;
      }
      const known = go.has(s[i]);
      go.set(s[i], w[i]); back.set(w[i], s[i]);
      t.say(known ? `"${s[i]}" → "${w[i]}": as promised before.` : `New promise: "${s[i]}" ↔ "${w[i]}".`);
    }
    return true;
  }, [[{ s: 'foo', t: 'bar' }, false], [{ s: 'badc', t: 'baba' }, false]]),
  'rotate-string': run('Write s twice in a row: "abcdeabcde" contains every rotation of "abcde". So just look for the goal inside it.', ['O(n²)', 'O(n)'], { s: 'abcde', goal: 'cdeab' }, true, (t, { s, goal }) => {
    if (s.length !== goal.length) { t.let({ s, goal }).say('Different lengths: impossible.'); return false; }
    const d = t.chars('s + s', s + s), g = t.chars('goal', goal);
    t.say(`Look for "${goal}" inside "${s + s}".`);
    for (let i = 0; i < Math.max(1, s.length); i++) {
      let k = 0;
      while (k < goal.length && d.v[i + k] === g.v[k]) k++;
      d.win(i, i + goal.length - 1).at({ start: i });
      if (k === goal.length) { d.win(i, i + k - 1, 'ok'); t.say(`Found at ${i}: rotating ${i} times gives the goal.`); return true; }
      d.no(i + k); g.no(k);
      t.say(`Start ${i}: ${k} letters fit, then "${d.v[i + k]}" is not "${g.v[k]}".`);
    }
    return false;
  }, [[{ s: 'abcde', goal: 'abced' }, false]]),
  'valid-anagram': run('Same letters, same amounts. Count up with the first word and down with the second; every count must end at 0.', ['O(n)', 'O(1)'], { s: 'listen', t: 'silent' }, true, (t, { s, t: w }) => {
    const a = t.chars('s', s), b = t.chars('t', w), m = t.map<string>('letters left');
    if (s.length !== w.length) { t.say('Different lengths: no.'); return false; }
    [...s].forEach((c, i) => { m.set(c, (m.get(c) ?? 0) + 1); a.at({ i }).hot(i); t.say(`"${c}": one more in stock.`); });
    for (let i = 0; i < w.length; i++) {
      b.at({ i });
      if (!m.get(w[i])) { b.no(i); t.say(`No "${w[i]}" left. Not an anagram.`); return false; }
      m.set(w[i], m.get(w[i])! - 1); b.ok(i);
      t.say(`"${w[i]}" uses one up.`);
    }
    t.say('Everything was used up exactly. An anagram.');
    return true;
  }, [[{ s: 'rat', t: 'car' }, false]]),
  'sort-characters-by-frequency': run('Count each letter, then let the letters with the highest count go first.', ['O(n log n)', 'O(n)'], { s: 'tree' }, 'eert', (t, { s }) => {
    const a = t.chars('s', s), m = t.map<string>('how often');
    [...s].forEach((c, i) => { m.set(c, (m.get(c) ?? 0) + 1); a.at({ i }).hot(i); t.say(`"${c}" seen ${m.get(c)} times.`); });
    const order = [...m.v].sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1));
    let out = '';
    for (const [c, k] of order) { out += c.repeat(k); m.ok(c); t.let({ answer: out }).say(`Next highest count: "${c}" × ${k}.`); }
    return out;
  }, [[{ s: 'cccaaa' }, 'aaaccc']]),
};

/* ---- recursion ---- */
const trust = 'Do one small piece yourself and trust the same function with the rest. The base case is where it stops.';
const recursion: Runs = {
  'sum-of-first-n-numbers': run(`${trust} Here: sum(n) = n + sum(n - 1).`, ['O(n)', 'O(n) for the calls'], { n: 5 }, 15, (t, { n }) => {
    const calls = t.stack('open calls');
    const f = (k: number): number => {
      calls.push(`sum(${k})`);
      if (k <= 0) { t.say('sum(0) is 0. The base case: now the calls can finish.'); calls.pop(); return 0; }
      t.say(`sum(${k}) needs sum(${k - 1}) first, so it waits.`);
      const r = k + f(k - 1);
      t.let({ returned: r }).say(`Back in sum(${k}): ${k} + ${r - k} = ${r}.`);
      calls.pop();
      return r;
    };
    return f(n);
  }),
  'factorial-of-a-given-number-ii': run(`${trust} Here: n! = n × (n - 1)!, and 0! is 1.`, ['O(n)', 'O(n) for the calls'], { n: 5 }, 120, (t, { n }) => {
    const calls = t.stack('open calls');
    const f = (k: number): number => {
      calls.push(`fact(${k})`);
      if (k <= 1) { t.say(`fact(${k}) is 1. The base case.`); calls.pop(); return 1; }
      t.say(`fact(${k}) waits for fact(${k - 1}).`);
      const r = k * f(k - 1);
      t.let({ returned: r }).say(`Back in fact(${k}): ${k} × ${r / k} = ${r}.`);
      calls.pop();
      return r;
    };
    return f(n);
  }),
  'sum-of-array-elements-ii': run(`${trust} Here: the sum from i on is nums[i] plus the sum from i + 1 on.`, ['O(n)', 'O(n) for the calls'], { nums: [3, 5, 8, 2] }, 18, (t, { nums }) => {
    const a = t.arr('nums', nums), calls = t.stack('open calls');
    const f = (i: number): number => {
      calls.push(`sum from ${i}`);
      a.at({ i });
      if (i === nums.length) { t.say('Past the end: nothing left to add, return 0.'); calls.pop(); return 0; }
      a.hot(i); t.say(`Keep ${nums[i]} and ask for the sum of the rest.`);
      const r = nums[i] + f(i + 1);
      a.at({ i }).ok(i); t.let({ returned: r }).say(`${nums[i]} + ${r - nums[i]} = ${r}`);
      calls.pop();
      return r;
    };
    return f(0);
  }),
  'reverse-a-string-i': run(`${trust} Here: swap the two outer letters and let the call reverse what is between them.`, ['O(n)', 'O(n) for the calls'], { s: 'planet' }, 'tenalp', (t, { s }) => {
    const a = t.chars('s', s), calls = t.stack('open calls');
    const f = (l: number, r: number) => {
      calls.push(`reverse(${l}, ${r})`);
      a.at({ l, r });
      if (l >= r) { t.say('Nothing left between the hands. Done.'); calls.pop(); return; }
      a.swap(l, r).keep('ok', l, r); t.say(`Swap the outer letters, then call reverse(${l + 1}, ${r - 1}).`);
      f(l + 1, r - 1);
      calls.pop();
    };
    f(0, s.length - 1);
    return a.v.join('');
  }),
  'check-if-string-is-palindrome-or-not': run(`${trust} Here: the outer letters must match and the inside must be a palindrome too.`, ['O(n)', 'O(n) for the calls'], { s: 'racecar' }, true, (t, { s }) => {
    const a = t.chars('s', s), calls = t.stack('open calls');
    const f = (l: number, r: number): boolean => {
      calls.push(`check(${l}, ${r})`);
      a.at({ l, r });
      if (l >= r) { t.say('Zero or one letter is always a palindrome.'); return true; }
      if (s[l] !== s[r]) { a.no(l, r); t.say(`"${s[l]}" is not "${s[r]}": the answer is no.`); return false; }
      a.ok(l, r).keep('ok', l, r); t.say(`"${s[l]}" fits "${s[r]}". Ask the same about the inside.`);
      return f(l + 1, r - 1);
    };
    return f(0, s.length - 1);
  }, [[{ s: 'hello' }, false]]),
  'check-if-a-number-is-prime-or-not': run(`${trust} Here: is there a divisor from d on? Test d, then ask the same question for d + 1.`, ['O(√n)', 'O(√n) for the calls'], { n: 37 }, true, (t, { n }) => {
    const calls = t.stack('open calls');
    const f = (d: number): boolean => {
      calls.push(`check(${d})`);
      if (d * d > n) { t.let({ d }).say(`${d} × ${d} is more than ${n}. No divisor can follow: prime.`); return true; }
      if (n % d === 0) { t.let({ d }).say(`${d} divides ${n}: not prime.`); return false; }
      t.let({ n, d }).say(`${d} does not divide ${n}. Ask check(${d + 1}).`);
      return f(d + 1);
    };
    if (n < 2) { t.let({ n }).say('Below 2 nothing is prime.'); return false; }
    return f(2);
  }, [[{ n: 21 }, false]]),
  'reverse-an-array-ii': run(`${trust} Here: swap the two ends, then reverse the inside.`, ['O(n)', 'O(n) for the calls'], { nums: [1, 2, 3, 4, 5] }, [5, 4, 3, 2, 1], (t, { nums }) => {
    const a = t.arr('nums', nums), calls = t.stack('open calls');
    const f = (l: number, r: number) => {
      calls.push(`reverse(${l}, ${r})`);
      a.at({ l, r });
      if (l >= r) { t.say('The hands met: nothing to swap.'); calls.pop(); return; }
      a.swap(l, r).keep('ok', l, r); t.say(`Swap the ends, then call reverse(${l + 1}, ${r - 1}).`);
      f(l + 1, r - 1);
      calls.pop();
    };
    f(0, nums.length - 1);
    return a.v;
  }),
  'check-if-the-array-is-sorted-ii': run(`${trust} Here: the first pair must be in order, and the rest must be sorted too.`, ['O(n)', 'O(n) for the calls'], { nums: [1, 2, 4, 7] }, true, (t, { nums }) => {
    const a = t.arr('nums', nums), calls = t.stack('open calls');
    const f = (i: number): boolean => {
      calls.push(`sorted from ${i}`);
      a.at({ i });
      if (i >= nums.length - 1) { t.say('One element alone is always sorted.'); return true; }
      if (nums[i] > nums[i + 1]) { a.no(i, i + 1); t.say(`${nums[i]} > ${nums[i + 1]}: not sorted.`); return false; }
      a.ok(i, i + 1); t.say(`${nums[i]} ≤ ${nums[i + 1]}. Ask about the rest.`);
      return f(i + 1);
    };
    return f(0);
  }, [[{ nums: [3, 1] }, false]]),
  'sum-of-digits-in-a-given-number': run(`${trust} Here: the last digit plus the digit sum of the rest. (Repeat until one digit is left and you have LeetCode 258.)`, ['O(log n)', 'O(log n) for the calls'], { n: 4925 }, 20, (t, { n }) => {
    const calls = t.stack('open calls');
    const f = (k: number): number => {
      calls.push(`digits(${k})`);
      if (k < 10) { t.say(`${k} is a single digit: return it.`); calls.pop(); return k; }
      t.say(`Keep the last digit ${k % 10}, ask for the digit sum of ${Math.floor(k / 10)}.`);
      const r = (k % 10) + f(Math.floor(k / 10));
      t.let({ returned: r }).say(`Back in digits(${k}): ${r}.`);
      calls.pop();
      return r;
    };
    return f(n);
  }),
  'fibonacci-number': run('fib(n) = fib(n - 1) + fib(n - 2). Watch the tree: the same calls appear again and again. That waste is the reason dynamic programming exists.', ['O(2ⁿ)', 'O(n) for the calls'], { n: 5 }, 5, (t, { n }) => {
    const tree = t.kids('calls', `f(${n})`);
    const f = (k: number, node: NonNullable<typeof tree.root>): number => {
      if (k <= 1) { tree.ok(node).keep('ok', node).tag(node, k); t.say(`f(${k}) is ${k}. A base case.`); return k; }
      tree.hot(node); t.say(`f(${k}) needs f(${k - 1}) and f(${k - 2}).`);
      const r = f(k - 1, tree.grow(node, `f(${k - 1})`)) + f(k - 2, tree.grow(node, `f(${k - 2})`));
      tree.hot(node).keep('ok', node).tag(node, r); t.say(`f(${k}) = ${r}`);
      return r;
    };
    return f(n, tree.root!);
  }, [[{ n: 0 }, 0], [{ n: 7 }, 13]]),
};

export default { ...patterns, ...maths, ...arrays, ...strings, ...recursion } satisfies Runs;
