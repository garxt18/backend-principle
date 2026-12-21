import { run, type Runs, type Trace } from '../engine';

/*
 * Every question here has the same four parts: what does one cell mean, which smaller cells does it need, what are
 * the cells you know without thinking, and in which order can they be filled.
 */
const I = Infinity;
const line = (n: number) => Array.from({ length: n }, (_, i) => i);
const show = (x: number) => (x === I ? '∞' : x === -I ? '-∞' : String(x));
const maxBy = (a: number[]) => a.reduce((b, x, i) => (x > a[b] ? i : b), 0);

/* ---- one line ---- */
const frog = (t: Trace, heights: number[], k: number) => {
  const h = t.bars('heights', heights), dp = t.arr<string | number>('dp: cheapest way to this stone', heights.map(() => ''));
  dp.set(0, 0); h.at({ i: 0 }); t.say('The frog stands on stone 0 and has paid nothing.');
  for (let i = 1; i < heights.length; i++) {
    const c = line(Math.min(k, i)).map((x) => i - x - 1), cost = c.map((j) => Number(dp.v[j]) + Math.abs(heights[i] - heights[j])), b = cost.indexOf(Math.min(...cost));
    dp.set(i, cost[b]).ok(c[b]); h.at({ i }).hot(i).ok(c[b]); t.say(`Stone ${i}: ${c.map((j, x) => `from ${j} costs ${dp.v[j]} + ${Math.abs(heights[i] - heights[j])} = ${cost[x]}`).join(', ')}. Best: ${cost[b]}.`);
  }
  return dp.v[heights.length - 1];
};
const rob = (t: Trace, nums: number[], name: string) => {
  const a = t.bars(name, nums), dp = t.arr<string | number>('dp: best up to here', nums.map(() => ''));
  t.say('For each house: skip it, or take it together with the best up to two houses before.');
  nums.forEach((x, i) => { const skip = Number(dp.v[i - 1] ?? 0), take = x + Number(dp.v[i - 2] ?? 0); dp.set(i, Math.max(skip, take)).ok(...(take > skip ? (i > 1 ? [i - 2] : []) : i ? [i - 1] : [])); a.at({ i }).hot(i); t.say(`Skip: ${skip}. Take: ${x} + ${take - x} = ${take}. Better: ${Math.max(skip, take)}.`); });
  t.hide(a).hide(dp);
  return Number(dp.v[nums.length - 1] ?? 0);
};
const oneD: Runs = {
  'climbing-stairs': run('The last step came from one or from two stairs below. So the number of ways is the sum of these two numbers.', ['O(n)', 'O(1) with two variables'], { n: 6 }, 13, (t, { n }) => {
    const dp = t.arr<string | number>('dp: ways to stand on stair i', line(n + 1).map(() => ''));
    dp.set(0, 1); t.say('Stair 0: one way, you are there already.');
    if (n) { dp.set(1, 1); t.say('Stair 1: one way.'); }
    for (let i = 2; i <= n; i++) { dp.set(i, Number(dp.v[i - 1]) + Number(dp.v[i - 2])).ok(i - 1, i - 2); t.say(`Stair ${i}: ${dp.v[i - 1]} ways from below + ${dp.v[i - 2]} ways from two below = ${dp.v[i]}.`); }
    return dp.v[n];
  }, [[{ n: 2 }, 2], [{ n: 1 }, 1]]),
  'frog-jump': run('The cheapest way to stone i is the cheapest way to the stone before it plus one jump. There are only two stones it could come from.', ['O(n)', 'O(1) with two variables'], { heights: [30, 10, 60, 10, 60, 50] }, 40, (t, { heights }) => frog(t, heights, 2), [[{ heights: [2, 1, 3, 5, 4] }, 2]]),
  'frog-jump-with-k-distances': run('The same as the frog jump, but the last jump could come from k different stones. Try all of them.', ['O(n × k)', 'O(n)'], { heights: [10, 30, 40, 50, 20], k: 3 }, 30, (t, { heights, k }) => frog(t, heights, k)),
  'maximum-sum-of-non-adjacent-elements': run('At each house there are two choices: skip it (best of the house before) or take it (its money + best of two houses before).', ['O(n)', 'O(1) with two variables'], { nums: [2, 7, 9, 3, 1] }, 12, (t, { nums }) => { const r = rob(t, nums, 'houses'); t.let({ answer: r }).say(`The best is ${r}.`); return r; }, [[{ nums: [1, 2, 3, 1] }, 4]]),
  'house-robber': run('The houses stand in a circle, so the first and the last are neighbours. Solve the straight street twice: once without the first, once without the last house.', ['O(n)', 'O(1) with two variables'], { nums: [2, 3, 2, 5] }, 8, (t, { nums }) => { if (nums.length === 1) { t.say('Only one house.'); return nums[0]; } const a = rob(t, nums.slice(1), 'without the first house'), b = rob(t, nums.slice(0, -1), 'without the last house'); t.let({ 'without first': a, 'without last': b }).say(`The better one is ${Math.max(a, b)}.`); return Math.max(a, b); }, [[{ nums: [2, 3, 2] }, 3], [{ nums: [1] }, 1]]),
  'decode-ways': run('The last letter used one digit (1 to 9) or two digits (10 to 26). Add the ways of the text before it.', ['O(n)', 'O(1) with two variables'], { s: '2263' }, 3, (t, { s }) => {
    t.chars('digits', s); const dp = t.arr<string | number>('dp: ways to read the first i digits', [1, ...[...s].map(() => '')], { index: line(s.length + 1) });
    t.say('Reading nothing: one way.');
    for (let i = 1; i <= s.length; i++) { const one = s[i - 1] !== '0' ? Number(dp.v[i - 1]) : 0, w = Number(s.slice(Math.max(0, i - 2), i)), two = i > 1 && w >= 10 && w <= 26 ? Number(dp.v[i - 2]) : 0; dp.set(i, one + two); if (one) dp.ok(i - 1); if (two) dp.ok(i - 2); t.say(`${s[i - 1] !== '0' ? `"${s[i - 1]}" alone: ${one}` : '"0" alone is no letter'}. ${i > 1 ? (two ? `"${s.slice(i - 2, i)}" together: ${two}` : `"${s.slice(i - 2, i)}" is no letter`) : 'Nothing before it'}. Sum ${one + two}.`); }
    return dp.v[s.length];
  }, [[{ s: '12' }, 2], [{ s: '06' }, 0], [{ s: '226' }, 3]]),
  'ninjas-training': run('The best plan up to today depends on what was done today. So keep one number for each activity; tomorrow it may be combined only with the other two.', ['O(days × 3 × 3)', 'O(3)'], { points: [[10, 40, 70], [20, 50, 80], [30, 60, 90]] }, 210, (t, { points }) => {
    const p = t.grid('points', points, { rows: points.map((_, i) => `day ${i + 1}`) }), g = t.table<string | number>('dp: best if today is this', points.length, points[0].length, '', { rows: points.map((_, i) => `day ${i + 1}`) });
    points.forEach((row, d) => row.forEach((x, c) => { const o = d ? line(row.length).filter((k) => k !== c) : [], b = o.length ? Math.max(...o.map((k) => Number(g.v[d - 1][k]))) : 0; g.set(d, c, x + b); if (o.length) g.ok(...o.map((k) => [d - 1, k])); p.hot([d, c]); t.say(d ? `${x} + the best of the other two yesterday (${b}) = ${x + b}.` : `Day 1: just ${x}.`); }));
    const r = Math.max(...g.v[g.v.length - 1].map(Number));
    t.let({ answer: r }).say(`The best of the last day: ${r}.`);
    return r;
  }, [[{ points: [[70, 40, 10], [180, 20, 5], [200, 60, 30]] }, 290]]),
};

/* ---- grids ---- */
/** Fills a table with the same shape as the input. each() returns the value, the cells it used and the reason. */
type Step = { value: number; from?: number[][]; why: string };
const fill = (t: Trace, name: string, R: number, C: number, each: (r: number, c: number, v: (string | number)[][]) => Step, o: { rows?: (string | number)[]; cols?: (string | number)[] } = {}) => {
  const g = t.table<string | number>(name, R, C, '', o);
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const s = each(r, c, g.v); g.set(r, c, s.value); if (s.from?.length) g.ok(...s.from); t.say(s.why); }
  return g;
};
const least = (cells: number[][], v: (string | number)[][]) => cells.reduce((b, c) => (Number(v[c[0]][c[1]]) < Number(v[b[0]][b[1]]) ? c : b));
const paths = (t: Trace, m: number, n: number, wall: (r: number, c: number) => boolean) => {
  t.say('You arrive in a cell from above or from the left. So add these two.');
  return fill(t, 'dp: ways to reach this cell', m, n, (r, c, v) => {
    if (wall(r, c)) return { value: 0, why: 'A stone: 0 ways.' };
    if (!r && !c) return { value: 1, why: 'The start: one way.' };
    const from = [[r - 1, c], [r, c - 1]].filter(([a, b]) => a >= 0 && b >= 0), x = from.map(([a, b]) => Number(v[a][b]));
    return { value: x.reduce((a, b) => a + b, 0), from, why: from.length === 1 ? `Only one direction to come from: ${x[0]}.` : `${x[0]} from above + ${x[1]} from the left = ${x[0] + x[1]}.` };
  }).v[m - 1][n - 1];
};
const grids: Runs = {
  'grid-unique-paths': run('The number of ways to a cell is the number of ways to the cell above plus the cell to the left.', ['O(m × n)', 'O(n) with one row'], { m: 3, n: 4 }, 10, (t, { m, n }) => paths(t, m, n, () => false), [[{ m: 3, n: 7 }, 28], [{ m: 1, n: 1 }, 1]]),
  'unique-paths-ii': run('The same sum as before; a cell with a stone simply has 0 ways.', ['O(m × n)', 'O(n) with one row'], { obstacleGrid: [[0, 0, 0], [0, 1, 0], [0, 0, 0]] }, 2, (t, { obstacleGrid: o }) => { t.grid('stones', o); return paths(t, o.length, o[0].length, (r, c) => o[r][c] === 1); }, [[{ obstacleGrid: [[1]] }, 0]]),
  'minimum-path-sum': run('Pay for this cell and come from the cheaper of the two cells before it.', ['O(m × n)', 'O(n) with one row'], { grid: [[1, 3, 1], [1, 5, 1], [4, 2, 1]] }, 7, (t, { grid }) => {
    const a = t.grid('cost', grid);
    return fill(t, 'dp: cheapest way to here', grid.length, grid[0].length, (r, c, v) => { const from = [[r - 1, c], [r, c - 1]].filter(([x, y]) => x >= 0 && y >= 0); a.hot([r, c]); if (!from.length) return { value: grid[0][0], why: `Start: ${grid[0][0]}.` }; const b = least(from, v), p = Number(v[b[0]][b[1]]); return { value: p + grid[r][c], from: [b], why: `${from.length > 1 ? 'The cheaper way before it' : 'The only way before it'} costs ${p}, plus ${grid[r][c]}: ${p + grid[r][c]}.` }; }).v[grid.length - 1][grid[0].length - 1];
  }),
  'minimum-falling-path-sum': run('Into each cell you can fall from three cells above. Take the cheapest. The answer is the smallest number in the last row.', ['O(n²)', 'O(n) with one row'], { matrix: [[2, 1, 3], [6, 5, 4], [7, 8, 9]] }, 13, (t, { matrix }) => {
    const a = t.grid('cost', matrix), n = matrix.length, g = fill(t, 'dp: cheapest fall to here', n, n, (r, c, v) => { a.hot([r, c]); if (!r) return { value: matrix[0][c], why: 'Row 0: start anywhere.' }; const b = least([[r - 1, c], [r - 1, c - 1], [r - 1, c + 1]].filter((k) => k[1] >= 0 && k[1] < n), v), p = Number(v[b[0]][b[1]]); return { value: p + matrix[r][c], from: [b], why: `The cheapest of the cells above is ${p}. ${p} + ${matrix[r][c]} = ${p + matrix[r][c]}.` }; });
    const r = Math.min(...g.v[n - 1].map(Number));
    t.let({ answer: r }).say(`The smallest in the last row: ${r}.`);
    return r;
  }, [[{ matrix: [[-19, 57], [-40, -5]] }, -59]]),
  'triangle': run('Go from the bottom to the top: a number only has to choose the cheaper of the two below it. At the top one number is left.', ['O(n²)', 'O(n)'], { triangle: [[2], [3, 4], [6, 5, 7], [4, 1, 8, 3]] }, 11, (t, { triangle }) => {
    const g = t.grid('triangle', triangle);
    g.keep('ok', ...triangle[triangle.length - 1].map((_, c) => [triangle.length - 1, c])); t.say('The last row is final: below it is nothing.');
    for (let r = triangle.length - 2; r >= 0; r--) for (let c = 0; c <= r; c++) { const x = g.v[r + 1][c], y = g.v[r + 1][c + 1], was = g.v[r][c]; g.set(r, c, was + Math.min(x, y)).keep('ok', [r, c]).ok([r + 1, x <= y ? c : c + 1]); t.say(`${was} + min(${x}, ${y}) = ${g.v[r][c]}`); }
    return g.v[0][0];
  }, [[{ triangle: [[-10]] }, -10]]),
  'cherry-pickup-ii': run('Both robots go down one row at the same time. So one state is: row, column of robot 1, column of robot 2. Each has 3 moves: 9 combinations. If they stand on the same cell, count it once.', ['O(rows × columns² × 9)', 'O(columns²)'], { grid: [[3, 1, 1], [2, 5, 1], [1, 5, 5], [2, 1, 1]] }, 24, (t, { grid }) => {
    const m = t.grid('cherries', grid), C = grid[0].length, g = t.table<string | number>('best with robot 1 in this row and robot 2 in this column', C, C, '', { rows: line(C).map((i) => `1 at ${i}`), cols: line(C).map((i) => `2 at ${i}`) });
    let cur = new Map([[`0,${C - 1}`, grid[0][0] + (C > 1 ? grid[0][C - 1] : 0)]]);
    g.set(0, C - 1, cur.get(`0,${C - 1}`)!); m.hot([0, 0], [0, C - 1]); t.say('Row 0: the robots start in the two corners.');
    for (let r = 1; r < grid.length; r++) {
      const next = new Map<string, number>();
      for (const [k, v] of cur) { const [a, b] = k.split(',').map(Number); for (const da of [-1, 0, 1]) for (const db of [-1, 0, 1]) { const x = a + da, y = b + db; if (x < 0 || y < 0 || x >= C || y >= C) continue; const s = v + grid[r][x] + (x === y ? 0 : grid[r][y]); if (s > (next.get(`${x},${y}`) ?? -1)) next.set(`${x},${y}`, s); } }
      g.v.forEach((row) => row.fill('')); next.forEach((v, k) => { const [a, b] = k.split(',').map(Number); g.v[a][b] = v; });
      const top = [...next].sort((p, q) => q[1] - p[1])[0], [a, b] = top[0].split(',').map(Number);
      m.hot([r, a], [r, b]); g.ok([a, b]); t.say(`Row ${r}: every pair of columns takes the best of the 9 pairs before it. The best pair so far has ${top[1]}.`); cur = next;
    }
    const r = Math.max(...cur.values());
    t.let({ answer: r }).say(`The best of the last row: ${r}.`);
    return r;
  }),
  'count-square-submatrices-with-all-one': run('Let a cell say how large the largest square is that ends here (bottom right). It can grow only if the cells above, left and diagonal all allow it: 1 + the smallest of the three. A cell with 3 is the corner of 3 squares.', ['O(m × n)', 'O(n) with one row'], { matrix: [[0, 1, 1, 1], [1, 1, 1, 1], [0, 1, 1, 1]] }, 15, (t, { matrix }) => {
    const a = t.grid('matrix', matrix);
    let sum = 0;
    fill(t, 'dp: largest square ending here', matrix.length, matrix[0].length, (r, c, v) => { a.hot([r, c]); if (!matrix[r][c]) return { value: 0, why: 'A 0: no square.' }; if (!r || !c) { t.let({ squares: ++sum }); return { value: 1, why: 'On the edge: only the 1 × 1 square.' }; } const f = [[r - 1, c], [r, c - 1], [r - 1, c - 1]], x = 1 + Math.min(...f.map(([p, q]) => Number(v[p][q]))); sum += x; t.let({ squares: sum }); return { value: x, from: f, why: `1 + min(${f.map(([p, q]) => v[p][q]).join(', ')}) = ${x}: ${x} square${x > 1 ? 's' : ''} end here.` }; });
    return sum;
  }, [[{ matrix: [[1, 0, 1], [1, 1, 0], [1, 1, 0]] }, 7]]),
};

/* ---- stocks ---- */
const P = [3, 2, 6, 5, 0, 3];
/** One row per state of your pocket, one column per day. */
const states = (t: Trace, prices: number[], names: string[], start: number[], next: (old: number[], p: number) => number[], tell: (v: number[], old: number[], p: number) => string) => {
  const a = t.bars('prices', prices), g = t.table<string | number>('money in your pocket', names.length, prices.length + 1, '', { rows: names, cols: ['start', ...prices.map((_, i) => `day ${i}`)] });
  let cur = start;
  cur.forEach((x, r) => { g.v[r][0] = x; }); t.say('A state you cannot be in yet is -∞.');
  prices.forEach((p, d) => { const n = next(cur, p); n.forEach((x, r) => { g.v[r][d + 1] = x; }); g.hot(...n.flatMap((x, r) => (x !== cur[r] ? [[r, d + 1]] : []))); a.at({ day: d }).hot(d); t.say(`Day ${d}, price ${p}: ${tell(n, cur, p)}`); cur = n; });
  return cur;
};
const tellBasic = (v: number[], o: number[], p: number) => `${v[1] > o[1] ? `buying makes "with a share" better (${show(v[1])}).` : 'keep the share you have.'} ${v[0] > o[0] ? `Selling for ${p} makes ${v[0]}.` : 'Selling is not better.'}`;
const upToK = (t: Trace, prices: number[], k: number) => {
  if (!k || !prices.length) { t.say('Nothing can be traded.'); return 0; }
  const names = line(k).flatMap((i) => [`bought ${i + 1}×`, `sold ${i + 1}×`]);
  const r = states(t, prices, names, names.map((_, i) => (i % 2 ? 0 : -I)), (o, p) => { const n = [...o]; for (let i = 0; i < k; i++) { n[2 * i] = Math.max(n[2 * i], (i ? n[2 * i - 1] : 0) - p); n[2 * i + 1] = Math.max(n[2 * i + 1], n[2 * i] + p); } return n; }, (v, o) => { const c = names.filter((_, i) => v[i] !== o[i]); return c.length ? `better now: ${c.join(', ')}.` : 'nothing gets better.'; });
  t.let({ answer: r[2 * k - 1] }).say(`The best after at most ${k} sale${k > 1 ? 's' : ''}: ${r[2 * k - 1]}.`);
  return r[2 * k - 1];
};
const stocks: Runs = {
  'best-time-to-buy-and-sell-stock': run('For every selling day the best buying day is the cheapest day before it. So remember the lowest price while you walk.', ['O(n)', 'O(1)'], { prices: [7, 1, 5, 3, 6, 4] }, 5, (t, { prices }) => {
    const a = t.bars('prices', prices);
    let low = I, best = 0;
    t.let({ 'lowest so far': low, 'best profit': 0 }).say('Buy once, sell once, later.');
    prices.forEach((p, i) => { const nl = p < low; if (nl) low = p; const nb = p - low > best; best = Math.max(best, p - low); a.at({ i }).hot(i); if (nb) a.ok(i, prices.indexOf(low)); t.let({ 'lowest so far': low, 'best profit': best }).say(nl ? `${p} is the lowest price so far.` : `Selling now gives ${p} - ${low} = ${p - low}.${nb ? ' New best!' : ''}`); });
    return best;
  }, [[{ prices: [7, 6, 4, 3, 1] }, 0]]),
  'best-time-to-buy-and-sell-stock-ii': run('You may trade as often as you like, so collect every rise. In terms of states: each day you either hold a share or you do not.', ['O(n)', 'O(1)'], { prices: [7, 1, 5, 3, 6, 4] }, 7, (t, { prices }) => {
    const a = t.bars('prices', prices);
    let sum = 0;
    t.let({ profit: 0 }).say('A long rise is the same as many small rises added up.');
    for (let i = 1; i < prices.length; i++) { const d = prices[i] - prices[i - 1]; if (d > 0) { sum += d; a.ok(i - 1, i); } else a.no(i - 1, i); a.at({ i }); t.let({ profit: sum }).say(d > 0 ? `From ${prices[i - 1]} to ${prices[i]}: take the ${d}.` : `From ${prices[i - 1]} to ${prices[i]}: do not hold a share here.`); }
    return sum;
  }, [[{ prices: [1, 2, 3, 4, 5] }, 4]]),
  'best-time-to-buy-and-sell-stock-iii': run('Write down the best money for each state: bought once, sold once, bought twice, sold twice. Each day every state may be improved by the state before it.', ['O(n)', 'O(1)'], { prices: [3, 3, 5, 0, 0, 3, 1, 4] }, 6, (t, { prices }) => upToK(t, prices, 2), [[{ prices: [1, 2, 3, 4, 5] }, 4]]),
  'best-time-to-buy-and-sell-stock-iv': run('The same as with two trades: two states (bought, sold) for each of the k trades.', ['O(n × k)', 'O(k)'], { k: 2, prices: P }, 7, (t, { k, prices }) => upToK(t, prices, k), [[{ k: 2, prices: [2, 4, 1] }, 2]]),
  'best-time-to-buy-and-sell-stock-with-cooldown-and-transaction-fees': run('Two states: without a share and with one. The fee is simply paid when you sell.', ['O(n)', 'O(1)'], { prices: [1, 3, 2, 8, 4, 9], fee: 2 }, 8, (t, { prices, fee }) => { t.let({ fee }); const r = states(t, prices, ['without a share', 'with a share'], [0, -I], ([o, w], p) => [Math.max(o, w + p - fee), Math.max(w, o - p)], tellBasic); return r[0]; }, [[{ prices: [1, 3, 7, 5, 10, 3], fee: 3 }, 6]]),
  'best-time-to-buy-and-sell-stock-with-cooldown': run('Three states: with a share, sold today, and free. From "sold today" you cannot buy, you must first become free: that is the cooldown.', ['O(n)', 'O(1)'], { prices: [1, 2, 3, 0, 2] }, 3, (t, { prices }) => { const r = states(t, prices, ['free', 'with a share', 'sold today'], [0, -I, -I], ([f, w, s], p) => [Math.max(f, s), Math.max(w, f - p), w + p], (v, o) => `${v[1] > o[1] ? 'buy. ' : 'do not buy. '}Selling today would give ${show(v[2])}.`); const x = Math.max(r[0], r[2]); t.let({ answer: x }).say(`At the end you own no share: ${x}.`); return x; }, [[{ prices: [1] }, 0]]),
};

/* ---- subsets and knapsack ---- */
const pick = 'Row by row, one more element may be used. For each cell: leave the element out (the cell above), or take it (one row above, further left by its size).';
/** The table of a knapsack: rows are items, columns are sums. */
const table = (t: Trace, name: string, sizes: number[], cap: number, start: number, join: (skip: number, take: number | null, i: number) => number, again: boolean, words: (skip: number, take: number | null, value: number) => string, zero = 0) => {
  const g = t.table<string | number>(name, sizes.length + 1, cap + 1, '', { rows: ['nothing', ...sizes.map((s) => `+ ${s}`)], cols: line(cap + 1) });
  line(cap + 1).forEach((c) => { g.v[0][c] = c ? zero : start; }); g.hot(...line(cap + 1).map((c) => [0, c])); t.say('Row 0: no elements at all.');
  const quiet = sizes.length * (cap + 1) > 90;
  sizes.forEach((s, i) => { for (let c = 0; c <= cap; c++) { const skip = Number(g.v[i][c]), r = again ? i + 1 : i, take = c >= s ? Number(g.v[r][c - s]) : null, v = join(skip, take, i); g.set(i + 1, c, v).ok([i, c], ...(take === null ? [] : [[r, c - s]])); if (!quiet) t.say(words(skip, take, v)); } if (quiet) { g.keep('win', ...line(cap + 1).map((c) => [i + 1, c])); t.say(`Row "+ ${s}" is filled: each cell looks at the cell above and at the one ${s} to the left ${again ? 'in the same row' : 'in the row above'}.`); g.wipe(); } });
  g.ok([sizes.length, cap]);
  return g.v;
};
const yes = (t: Trace, nums: number[], target: number) => table(t, 'dp: 1 = this sum is possible', nums, target, 1, (s, k) => (s || k ? 1 : 0), false, (s, k, v) => (v ? (s ? 'Possible without this element already.' : 'Possible when you take this element.') : k === null ? 'The element is too large: as above.' : 'Neither without nor with it.'));
const ways = (t: Trace, nums: number[], target: number) => table(t, 'dp: number of ways', nums, target, 1, (s, k) => s + (k ?? 0), false, (s, k, v) => (k === null ? `Too large: ${s} as above.` : `${s} ways without + ${k} ways with it = ${v}.`));
const subsets: Runs = {
  'subset-sum-equals-to-target': run(pick, ['O(n × target)', 'O(target) with one row'], { nums: [1, 2, 7, 3], target: 6 }, true, (t, { nums, target }) => { const r = yes(t, nums, target)[nums.length][target] === 1; t.say(r ? 'The last cell is 1: yes.' : 'The last cell is 0: no.'); return r; }, [[{ nums: [2, 4], target: 5 }, false]]),
  'partition-equal-subset-sum': run(`Two equal halves mean: one subset has half of the total. An odd total is impossible. ${pick}`, ['O(n × sum)', 'O(sum) with one row'], { nums: [1, 5, 3, 3] }, true, (t, { nums }) => { const s = nums.reduce((x, y) => x + y, 0); t.let({ total: s }).say(s % 2 ? `${s} is odd: impossible.` : `Look for a subset with sum ${s / 2}.`); if (s % 2) return false; const r = yes(t, nums, s / 2)[nums.length][s / 2] === 1; t.say(r ? 'Possible: the rest is the other half.' : 'Not possible.'); return r; }, [[{ nums: [1, 2, 3, 5] }, false]]),
  'partition-a-set-into-two-subsets-with-minimum-absolute-sum-difference': run(`If one part has sum s, the other has total - s. So find out which sums are possible, and take the one closest to half. ${pick}`, ['O(n × sum)', 'O(sum) with one row'], { nums: [1, 7, 4, 2] }, 0, (t, { nums }) => { const s = nums.reduce((x, y) => x + y, 0), h = s >> 1, g = yes(t, nums, h); let b = h; while (!g[nums.length][b]) b--; t.let({ total: s, 'closest sum': b, answer: s - 2 * b }).say(`The largest possible sum up to ${h} is ${b}. Difference: ${s} - 2 × ${b} = ${s - 2 * b}.`); return s - 2 * b; }, [[{ nums: [1, 6, 11, 5] }, 1]]),
  'count-subsets-with-sum-k': run(`${pick} Here the two numbers are added, because both are different ways.`, ['O(n × k)', 'O(k) with one row'], { nums: [2, 3, 5, 5], k: 5 }, 3, (t, { nums, k }) => Number(ways(t, nums, k)[nums.length][k]), [[{ nums: [0, 1], k: 1 }, 2]]),
  'count-partitions-with-given-difference': run('S1 - S2 = d and S1 + S2 = total. Together: S2 = (total - d) ÷ 2. So count the subsets with this sum.', ['O(n × sum)', 'O(sum) with one row'], { nums: [1, 1, 2, 3], diff: 1 }, 3, (t, { nums, diff }) => { const s = nums.reduce((x, y) => x + y, 0), k = (s - diff) / 2; t.let({ total: s, difference: diff }).say(k < 0 || k % 1 ? `(${s} - ${diff}) ÷ 2 is no possible sum: 0.` : `The smaller part must have (${s} - ${diff}) ÷ 2 = ${k}.`); return k < 0 || k % 1 ? 0 : Number(ways(t, nums, k)[nums.length][k]); }),
  'target-sum': run('The numbers with plus and the numbers with minus are two groups with a given difference: the same question as before.', ['O(n × sum)', 'O(sum) with one row'], { nums: [1, 1, 1, 1, 1], target: 3 }, 5, (t, { nums, target }) => { const s = nums.reduce((x, y) => x + y, 0), k = (s - target) / 2; t.let({ total: s, target }).say(k < 0 || k % 1 || target < -s ? 'No choice of signs can do this: 0.' : `The minus group must have sum (${s} - ${target}) ÷ 2 = ${k}.`); return k < 0 || k % 1 || target < -s ? 0 : Number(ways(t, nums, k)[nums.length][k]); }, [[{ nums: [1], target: 1 }, 1], [{ nums: [1], target: 2 }, 0]]),
  '0-and-1-knapsack': run(`${pick} Take the better of the two values.`, ['O(n × capacity)', 'O(capacity) with one row'], { weights: [1, 3, 4, 5], values: [10, 40, 50, 70], capacity: 8 }, 110, (t, { weights, values, capacity }) => { t.arr('values', values); return Number(table(t, 'dp: best value with this capacity', weights, capacity, 0, (s, k, i) => Math.max(s, k === null ? 0 : k + values[i]), false, (s, k, v) => (k === null ? `Too heavy: ${s} as above.` : v > s ? `Take it: ${k} for the rest of the room + ${v - k} = ${v}.` : `Leave it: ${s} is better.`))[weights.length][capacity]); }),
  'unbounded-knapsack': run('Every item may be used again. So after taking it, stay in the same row instead of going one row up.', ['O(n × capacity)', 'O(capacity) with one row'], { weights: [2, 4, 6], values: [5, 11, 13], capacity: 8 }, 22, (t, { weights, values, capacity }) => { t.arr('values', values); return Number(table(t, 'dp: best value with this capacity', weights, capacity, 0, (s, k, i) => Math.max(s, k === null ? 0 : k + values[i]), true, (s, k, v) => (k === null ? `Too heavy: ${s} as above.` : v > s ? `Take it (again): ${k} + ${v - k} = ${v}.` : `Leave it: ${s} is not worse.`))[weights.length][capacity]); }),
  'rod-cutting-problem': run('A piece of length i is an item with weight i and its price as value. Pieces may be used again: the unbounded knapsack.', ['O(n²)', 'O(n) with one row'], { price: [1, 6, 8, 9, 10, 19] }, 19, (t, { price }) => { const n = price.length; t.arr('price of length 1, 2, …', price, { index: line(n).map((i) => i + 1) }); return Number(table(t, 'dp: best price for this length', line(n).map((i) => i + 1), n, 0, (s, k, i) => Math.max(s, k === null ? 0 : k + price[i]), true, (s, k, v) => (k === null ? `Longer than the rod: ${s} as above.` : v > s ? `Cut this piece: ${k} for the rest + ${v - k} = ${v}.` : `No better with this piece: ${s}.`))[n][n]); }, [[{ price: [2, 5, 7, 8, 10] }, 12]]),
  'minimum-coins': run('For each amount: which coin was the last one? It leaves a smaller amount whose answer you know. Take the best, plus one coin.', ['O(coins × amount)', 'O(amount)'], { coins: [1, 2, 5], amount: 11 }, 3, (t, { coins, amount }) => {
    const c = t.arr('coins', coins), dp = t.arr<number>('dp: fewest coins for this amount', [0, ...line(amount).map(() => I)]);
    t.say('Amount 0 needs no coins. All others are unknown.');
    for (let a = 1; a <= amount; a++) { const o = coins.map((x) => (a >= x ? dp.v[a - x] + 1 : I)), b = o.indexOf(Math.min(...o)); dp.set(a, o[b]); if (o[b] < I) { dp.ok(a - coins[b]); c.ok(b); } t.say(o[b] < I ? `Amount ${a}: last coin ${coins[b]}, then ${a - coins[b]} is left with ${dp.v[a - coins[b]]} coins. Together ${o[b]}.` : `Amount ${a} is not possible.`); }
    return dp.v[amount] === I ? -1 : dp.v[amount];
  }, [[{ coins: [2], amount: 3 }, -1], [{ coins: [1], amount: 0 }, 0]]),
  'coin-change-ii': run(`Count the ways, coin by coin, so 1 + 2 and 2 + 1 are not counted twice. A coin may be used again: stay in the same row.`, ['O(coins × amount)', 'O(amount) with one row'], { amount: 5, coins: [1, 2, 5] }, 4, (t, { amount, coins }) => Number(table(t, 'dp: number of ways', coins, amount, 1, (s, k) => s + (k ?? 0), true, (s, k, v) => (k === null ? `The coin is too large: ${s} as above.` : `${s} ways without this coin + ${k} ways that use it (again) = ${v}.`))[coins.length][amount]), [[{ amount: 3, coins: [2] }, 0]]),
};

/* ---- longest increasing subsequence ---- */
const lisIdea = 'Let dp[i] be the best sequence that ends exactly with element i. Look back at all smaller elements and extend the best of them.';
const chain = <T extends string | number>(t: Trace, list: T[], fits: (a: T, b: T) => boolean, word: string) => {
  const a = t.arr<T>('elements', list), dp = t.arr<number>('dp: best length ending here', list.map(() => 1)), from = list.map(() => -1);
  t.say('Alone, every element is a sequence of length 1.');
  for (let i = 1; i < list.length; i++) {
    const c = line(i).filter((j) => fits(list[j], list[i]));
    for (const j of c) if (dp.v[j] + 1 > dp.v[i]) { dp.v[i] = dp.v[j] + 1; from[i] = j; }
    a.at({ i }).hot(i).ok(...c); dp.hot(i); if (from[i] >= 0) dp.ok(from[i]);
    t.say(from[i] >= 0 ? `${list[i]} can follow ${c.map((j) => list[j]).join(', ')}. The best is ${list[from[i]]} with ${dp.v[from[i]]}: now ${dp.v[i]}.` : `${list[i]} can follow nobody: ${word}.`);
  }
  const way: number[] = [];
  for (let i = list.length ? maxBy(dp.v) : -1; i >= 0; i = from[i]) way.unshift(i);
  a.off().win(0, -1).keep('ok', ...way); dp.keep('ok', ...way);
  return { dp: dp.v, way: way.map((i) => list[i]) };
};
const lis: Runs = {
  'longest-increasing-subsequence': run('Keep the smallest possible last number for each length. A new number extends the list, or it replaces the first number that is not smaller: that never hurts, it only makes later extensions easier.', ['O(n log n)', 'O(n)'], { nums: [10, 9, 2, 5, 3, 7, 101, 18] }, 4, (t, { nums }) => {
    const a = t.arr('nums', nums), s = t.arr<number>('smallest end for length 1, 2, …', [], {});
    t.say('The second row is always sorted, so the place can be found by binary search.');
    nums.forEach((x, i) => { const k = s.v.findIndex((y) => y >= x); a.at({ i }).hot(i); if (k < 0) { s.push(x); t.say(`${x} is larger than all ends: a sequence of length ${s.v.length} exists now.`); } else { const y = s.v[k]; s.set(k, x); t.say(y === x ? `${x} is there already.` : `${x} replaces ${y}: a sequence of length ${k + 1} can now end with a smaller number.`); } });
    t.say(`The length is ${s.v.length}. (The row itself is not always a real sequence.)`);
    return s.v.length;
  }, [[{ nums: [7, 7, 7] }, 1], [{ nums: [0, 1, 0, 3, 2, 3] }, 4]]),
  'print-longest-increasing-subsequence': run(`${lisIdea} Remember which element you extended; follow these notes backwards.`, ['O(n²)', 'O(n)'], { nums: [10, 22, 9, 33, 21, 50, 41, 60] }, [10, 22, 33, 50, 60], (t, { nums }) => { const { way } = chain(t, nums, (x, y) => x < y, 'it starts a new one'); t.say(`Backwards along the notes: ${way.join(' < ')}.`); return way; }),
  'largest-divisible-subset': run(`Sort first. Then it is enough that each number is divisible by the one before it, the rest follows by itself. ${lisIdea}`, ['O(n²)', 'O(n)'], { nums: [1, 2, 4, 8, 3, 6] }, [1, 2, 4, 8], (t, { nums }) => { const { way } = chain(t, [...nums].sort((x, y) => x - y), (x, y) => y % x === 0, 'it stands alone'); t.say(`The largest set: ${way.join(', ')}.`); return way; }, [[{ nums: [1, 2, 3] }, [1, 2]]]),
  'longest-string-chain': run(`Sort by length. A word can follow another when removing one letter gives that word. ${lisIdea}`, ['O(n × length²)', 'O(n)'], { words: ['a', 'b', 'ba', 'bca', 'bda', 'bdca'] }, 4, (t, { words }) => { const { way } = chain(t, [...words].sort((x, y) => x.length - y.length), (x, y) => y.length === x.length + 1 && [...y].some((_, i) => y.slice(0, i) + y.slice(i + 1) === x), 'it starts a chain'); t.say(way.join(' → ')); return way.length; }, [[{ words: ['abcd', 'dbqca'] }, 1]]),
  'longest-bitonic-subsequence': run('Up and then down. For every element: the longest rising sequence that ends here, and the longest falling one that starts here. Add them, the peak counts once.', ['O(n²)', 'O(n)'], { nums: [5, 1, 4, 2, 3, 6, 8, 7] }, 6, (t, { nums }) => {
    const n = nums.length, a = t.bars('nums', nums), up = t.arr<number>('rising, ending here', nums.map(() => 1)), dn = t.arr<number>('falling, starting here', nums.map(() => 1));
    t.say('Two tables, one from each side.');
    for (let i = 1; i < n; i++) { for (let j = 0; j < i; j++) if (nums[j] < nums[i]) up.v[i] = Math.max(up.v[i], up.v[j] + 1); up.hot(i); a.at({ i }).hot(i); t.say(`Rising to ${nums[i]}: ${up.v[i]}.`); }
    for (let i = n - 2; i >= 0; i--) { for (let j = n - 1; j > i; j--) if (nums[j] < nums[i]) dn.v[i] = Math.max(dn.v[i], dn.v[j] + 1); dn.hot(i); a.at({ i }).hot(i); t.say(`Falling from ${nums[i]}: ${dn.v[i]}.`); }
    const s = nums.map((_, i) => up.v[i] + dn.v[i] - 1), b = maxBy(s);
    a.off().ok(b); up.ok(b); dn.ok(b); t.let({ answer: s[b] }).say(`Best peak ${nums[b]}: ${up.v[b]} + ${dn.v[b]} - 1 = ${s[b]}.`);
    return s[b];
  }, [[{ nums: [10, 20, 30, 40, 50, 40, 30, 20] }, 8]]),
  'number-of-longest-increasing-subsequences': run(`${lisIdea} Next to the length keep a count: a longer way replaces it, an equally long way adds to it.`, ['O(n²)', 'O(n)'], { nums: [1, 3, 5, 4, 7] }, 2, (t, { nums }) => {
    const a = t.arr('nums', nums), L = t.arr<number>('length', nums.map(() => 1)), C = t.arr<number>('how many', nums.map(() => 1));
    t.say('Alone: length 1, one way.');
    for (let i = 1; i < nums.length; i++) { for (let j = 0; j < i; j++) if (nums[j] < nums[i]) { if (L.v[j] + 1 > L.v[i]) { L.v[i] = L.v[j] + 1; C.v[i] = C.v[j]; } else if (L.v[j] + 1 === L.v[i]) C.v[i] += C.v[j]; } const u = line(i).filter((j) => nums[j] < nums[i] && L.v[j] + 1 === L.v[i]); a.at({ i }).hot(i).ok(...u); L.hot(i).ok(...u); C.hot(i).ok(...u); t.say(u.length ? `${nums[i]}: length ${L.v[i]}, coming from ${u.map((j) => nums[j]).join(' or ')}. ${C.v[i]} way${C.v[i] > 1 ? 's' : ''}.` : `${nums[i]} starts a new one.`); }
    const m = Math.max(...L.v), e = line(nums.length).filter((i) => L.v[i] === m), r = e.reduce((s, i) => s + C.v[i], 0);
    C.ok(...e); t.let({ longest: m, answer: r }).say(`Length ${m} is reached ${r} time${r > 1 ? 's' : ''}.`);
    return r;
  }, [[{ nums: [2, 2, 2, 2, 2] }, 5]]),
};

/* ---- two strings ---- */
const two = 'Put one word at the side and the other one on top. A cell answers the question for the beginnings of the two words up to here.';
const pair = (t: Trace, a: string, b: string, name: string, edge: (r: number, c: number) => number, each: (r: number, c: number, v: number[][]) => Step) => {
  const g = t.table<string | number>(name, a.length + 1, b.length + 1, '', { rows: ['–', ...a], cols: ['–', ...b] });
  for (let r = 0; r <= a.length; r++) g.v[r][0] = edge(r, 0);
  for (let c = 0; c <= b.length; c++) g.v[0][c] = edge(0, c);
  g.hot(...line(a.length + 1).map((r) => [r, 0]), ...line(b.length + 1).map((c) => [0, c])); t.say('The first row and the first column: one of the two words is empty. That is easy.');
  const quiet = a.length * b.length > 120;
  for (let r = 1; r <= a.length; r++) { for (let c = 1; c <= b.length; c++) { const s = each(r, c, g.v as number[][]); g.set(r, c, s.value); if (s.from) g.ok(...s.from); if (!quiet) t.say(s.why); } if (quiet) t.say(`Row "${a[r - 1]}" is filled.`); }
  return g;
};
const lcs = (t: Trace, a: string, b: string) => pair(t, a, b, 'dp: longest common subsequence', () => 0, (r, c, v) => (a[r - 1] === b[c - 1] ? { value: v[r - 1][c - 1] + 1, from: [[r - 1, c - 1]], why: `"${a[r - 1]}" = "${b[c - 1]}": both words use it. Diagonal ${v[r - 1][c - 1]} + 1 = ${v[r - 1][c - 1] + 1}.` } : { value: Math.max(v[r - 1][c], v[r][c - 1]), from: [v[r - 1][c] >= v[r][c - 1] ? [r - 1, c] : [r, c - 1]], why: `"${a[r - 1]}" and "${b[c - 1]}" differ: drop one of them. The better one is ${Math.max(v[r - 1][c], v[r][c - 1])}.` }));
const back = (s: string) => [...s].reverse().join('');
const strings: Runs = {
  'longest-common-subsequence': run(`${two} Equal letters: one more than the diagonal. Different letters: drop one of the two and take the better result.`, ['O(n × m)', 'O(m) with one row'], { text1: 'abcde', text2: 'ace' }, 3, (t, { text1, text2 }) => Number(lcs(t, text1, text2).v[text1.length][text2.length]), [[{ text1: 'abc', text2: 'def' }, 0]]),
  'longest-common-substring': run(`${two} Here the letters must stand together. So a difference sets the cell back to 0, and the answer is the largest cell anywhere.`, ['O(n × m)', 'O(m) with one row'], { str1: 'abcde', str2: 'abfce' }, 2, (t, { str1: a, str2: b }) => { const g = pair(t, a, b, 'dp: common ending of both beginnings', () => 0, (r, c, v) => (a[r - 1] === b[c - 1] ? { value: v[r - 1][c - 1] + 1, from: [[r - 1, c - 1]], why: `"${a[r - 1]}" is equal: the common part grows to ${v[r - 1][c - 1] + 1}.` } : { value: 0, why: 'Different: the common part is broken, 0.' })), x = Math.max(...g.v.flat().map(Number)); t.let({ answer: x }).say(`The largest cell is ${x}.`); return x; }),
  'longest-palindromic-subsequence': run('A palindrome reads the same backwards. So it is the longest common subsequence of the word and the reversed word.', ['O(n²)', 'O(n) with one row'], { s: 'bbbab' }, 4, (t, { s }) => Number(lcs(t, s, back(s)).v[s.length][s.length]), [[{ s: 'cbbd' }, 2]]),
  'minimum-insertions-to-make-string-palindrome': run('The longest palindrome inside may stay. Every other letter needs a partner: insert one for each.', ['O(n²)', 'O(n) with one row'], { s: 'mbadm' }, 2, (t, { s }) => { const k = Number(lcs(t, s, back(s)).v[s.length][s.length]); t.let({ 'longest palindrome': k, answer: s.length - k }).say(`${s.length} letters - ${k} = ${s.length - k} insertions.`); return s.length - k; }, [[{ s: 'zzazz' }, 0]]),
  'minimum-insertions-or-deletions-to-convert-string-a-to-b': run('The longest common subsequence can stay. Delete the other letters of a, insert the other letters of b.', ['O(n × m)', 'O(m) with one row'], { word1: 'sea', word2: 'eat' }, 2, (t, { word1, word2 }) => { const k = Number(lcs(t, word1, word2).v[word1.length][word2.length]), r = word1.length + word2.length - 2 * k; t.let({ common: k, answer: r }).say(`Delete ${word1.length - k}, insert ${word2.length - k}: ${r}.`); return r; }, [[{ word1: 'leetcode', word2: 'etco' }, 4]]),
  'shortest-common-supersequence': run('Write both words into one, and the common letters only once. Walk back through the table of the longest common subsequence to build it.', ['O(n × m)', 'O(n × m)'], { str1: 'abac', str2: 'cab' }, 'cabac', (t, { str1: a, str2: b }) => {
    const g = lcs(t, a, b);
    let r = a.length, c = b.length, out = '';
    t.let({ answer: '' }).say('Now walk back from the last cell.');
    while (r && c) { let n; g.keep('gold', [r, c]).hot([r, c]); if (a[r - 1] === b[c - 1]) { out = a[r - 1] + out; n = `Both have "${a[r - 1]}": write it once, go diagonally.`; r--; c--; } else if (Number(g.v[r - 1][c]) >= Number(g.v[r][c - 1])) { out = a[r - 1] + out; n = `Write "${a[r - 1]}" of the first word, go up.`; r--; } else { out = b[c - 1] + out; n = `Write "${b[c - 1]}" of the second word, go left.`; c--; } t.let({ answer: out }).say(n); }
    out = a.slice(0, r) + b.slice(0, c) + out; t.let({ answer: out }).say('Put the rest in front.');
    return out;
  }),
  'distinct-subsequences': run(`${two} The last letter of s can be skipped, and if it equals the last letter of t it can also be used. Both are different ways: add them.`, ['O(n × m)', 'O(m) with one row'], { s: 'babgbag', t: 'bag' }, 5, (t, { s, t: w }) => Number(pair(t, s, w, 'dp: number of ways', (_, c) => (c ? 0 : 1), (r, c, v) => (s[r - 1] === w[c - 1] ? { value: v[r - 1][c] + v[r - 1][c - 1], from: [[r - 1, c], [r - 1, c - 1]], why: `"${s[r - 1]}" fits: ${v[r - 1][c]} ways without it + ${v[r - 1][c - 1]} ways with it.` } : { value: v[r - 1][c], from: [[r - 1, c]], why: `"${s[r - 1]}" is not "${w[c - 1]}": skip it, ${v[r - 1][c]}.` })).v[s.length][w.length]), [[{ s: 'rabbbit', t: 'rabbit' }, 3]]),
  'edit-distance': run(`${two} Equal letters cost nothing. Otherwise 1 plus the cheapest of: delete (from above), insert (from the left), replace (diagonal).`, ['O(n × m)', 'O(m) with one row'], { word1: 'horse', word2: 'ros' }, 3, (t, { word1: a, word2: b }) => Number(pair(t, a, b, 'dp: changes needed', (r, c) => r + c, (r, c, v) => { if (a[r - 1] === b[c - 1]) return { value: v[r - 1][c - 1], from: [[r - 1, c - 1]], why: `"${a[r - 1]}" is equal: nothing to do, ${v[r - 1][c - 1]}.` }; const o = [['replace', v[r - 1][c - 1], [r - 1, c - 1]], ['delete', v[r - 1][c], [r - 1, c]], ['insert', v[r][c - 1], [r, c - 1]]] as [string, number, number[]][], m = o.reduce((p, q) => (q[1] < p[1] ? q : p)); return { value: m[1] + 1, from: [m[2]], why: `"${a[r - 1]}" → "${b[c - 1]}": the cheapest is to ${m[0]}: ${m[1]} + 1 = ${m[1] + 1}.` }; }).v[a.length][b.length]), [[{ word1: '', word2: 'ab' }, 2]]),
  'wildcard-matching': run(`${two} "?" matches one letter: diagonal. "*" matches nothing (from the left) or one more letter (from above).`, ['O(n × m)', 'O(m) with one row'], { s: 'adceb', p: '*a*b' }, true, (t, { s, p }) => Number(pair(t, s, p, 'dp: 1 = matches', (r, c) => (r ? 0 : /^\**$/.test(p.slice(0, c)) ? 1 : 0), (r, c, v) => { const q = p[c - 1]; if (q === '*') { const x = v[r][c - 1] || v[r - 1][c]; return { value: x ? 1 : 0, from: [[r, c - 1], [r - 1, c]], why: x ? '"*" as nothing or as one more letter: it matches.' : '"*" does not help here.' }; } const ok = (q === '?' || q === s[r - 1]) && v[r - 1][c - 1]; return { value: ok ? 1 : 0, from: [[r - 1, c - 1]], why: q === '?' || q === s[r - 1] ? `"${q}" fits "${s[r - 1]}": the same as the diagonal, ${ok ? 1 : 0}.` : `"${q}" does not fit "${s[r - 1]}": 0.` }; }).v[s.length][p.length]) === 1, [[{ s: 'aa', p: 'a' }, false], [{ s: '', p: '**' }, true], [{ s: 'cb', p: '?a' }, false]]),
  'word-break': run('dp[i] says: the first i letters can be cut into words. It is true when some earlier true place and the word between them fit together.', ['O(n² × length)', 'O(n)'], { s: 'applepenapple', wordDict: ['apple', 'pen'] }, true, (t, { s, wordDict }) => {
    const a = t.chars('s', s), dp = t.arr<number>('dp: 1 = can be cut up to here', [1, ...[...s].map(() => 0)], { index: line(s.length + 1) });
    t.let({ words: wordDict.join(', ') }).say('Nothing is always fine: dp[0] = 1.');
    for (let i = 1; i <= s.length; i++) { const w = wordDict.find((x) => x.length <= i && dp.v[i - x.length] && s.endsWith(x, i)); if (w) { a.win(i - w.length, i - 1, 'ok'); dp.set(i, 1).ok(i - w.length); t.say(`"${w}" ends here, and place ${i - w.length} is fine: place ${i} is fine.`); } else { a.win(0, -1).hot(i - 1); dp.hot(i); t.say(`No word ends at place ${i} after a fine place.`); } }
    return dp.v[s.length] === 1;
  }, [[{ s: 'catsandog', wordDict: ['cats', 'dog', 'sand', 'and', 'cat'] }, false]]),
  'count-palindromic-subsequences': run('dp[i][j] counts the different palindromes inside i..j. If the two ends are equal, each inner palindrome can stand alone or be wrapped: twice as many. Then add the new short ones, or take away what was counted twice.', ['O(n²)', 'O(n²)'], { s: 'bccb' }, 6, (t, { s }) => {
    const M = 1_000_000_007, n = s.length; t.chars('s', s); const g = t.table<string | number>('dp: from row to column', n, n, '', { rows: [...s], cols: [...s] }), v = (i: number, j: number) => (i > j ? 0 : Number(g.v[i][j]));
    for (let i = 0; i < n; i++) { g.set(i, i, 1); } t.say('One letter alone: one palindrome.');
    for (let len = 2; len <= n; len++) for (let i = 0; i + len <= n; i++) {
      const j = i + len - 1; let x, why;
      if (s[i] !== s[j]) { x = v(i + 1, j) + v(i, j - 1) - v(i + 1, j - 1); why = `"${s[i]}" and "${s[j]}" differ: ${v(i + 1, j)} + ${v(i, j - 1)} - ${v(i + 1, j - 1)} (counted twice).`; } else {
        let l = i + 1, r = j - 1; while (l <= r && s[l] !== s[i]) l++; while (l <= r && s[r] !== s[i]) r--;
        const d = l > r ? 2 : l === r ? 1 : -v(l + 1, r - 1); x = 2 * v(i + 1, j - 1) + d; why = `Both ends are "${s[i]}": 2 × ${v(i + 1, j - 1)} ${d < 0 ? `- ${-d} already counted` : `+ ${d} new: ${d === 2 ? `"${s[i]}" and "${s[i]}${s[i]}"` : `"${s[i]}${s[i]}"`}`}.`;
      }
      g.set(i, j, ((x % M) + M) % M).ok(...(i + 1 <= j - 1 ? [[i + 1, j - 1]] : [])); t.say(`"${s.slice(i, j + 1)}": ${why} That is ${g.v[i][j]}.`);
    }
    return g.v[0][n - 1];
  }, [[{ s: 'a' }, 1], [{ s: 'aaa' }, 3], [{ s: 'abcdabcd' }, 20]]),
};

/* ---- cut somewhere in the middle ---- */
const cutIdea = 'Ask: where is the last cut? It leaves two smaller parts that are already solved. So solve all short parts first, then longer ones.';
const interval = (t: Trace, name: string, n: number, labels: (string | number)[], gap: number, each: (i: number, j: number, v: (i: number, j: number) => number) => { value: number; k: number; why: string }) => {
  const g = t.table<string | number>(name, n, n, '', { rows: labels, cols: labels }), v = (i: number, j: number) => Number(g.v[i][j] || 0);
  for (let i = 0; i + gap - 1 < n; i++) for (let j = i; j < Math.min(n, i + gap); j++) g.v[i][j] = 0;
  t.say('Row = where the part begins, column = where it ends. The shortest parts cost 0.');
  for (let d = gap; d < n; d++) for (let i = 0; i + d < n; i++) { const { value, k, why } = each(i, i + d, v); g.set(i, i + d, value).ok([i, k], [k, i + d]); t.say(why); }
  return v(0, n - 1);
};
const mcm: Runs = {
  'matrix-chain-multiplication': run(cutIdea, ['O(n³)', 'O(n²)'], { dims: [10, 15, 5, 20, 25] }, 4500, (t, { dims }) => {
    t.arr('sizes: matrix i is dims[i] × dims[i + 1]', dims);
    return interval(t, 'dp: cheapest way from border to border', dims.length, dims, 2, (i, j, v) => { let b = I, k = i + 1; for (let x = i + 1; x < j; x++) { const c = v(i, x) + v(x, j) + dims[i] * dims[x] * dims[j]; if (c < b) { b = c; k = x; } } return { value: b, k, why: `Matrices ${i + 1} to ${j}: the best last cut is at ${dims[k]}: ${v(i, k)} + ${v(k, j)} + ${dims[i]} × ${dims[k]} × ${dims[j]} = ${b}.` }; });
  }, [[{ dims: [10, 20, 30, 40, 50] }, 38000]]),
  'burst-balloons': run('Do not ask which balloon bursts first, ask which one bursts last. Then its neighbours are the borders of the part, and the two sides do not touch each other any more.', ['O(n³)', 'O(n²)'], { nums: [3, 1, 5, 8] }, 167, (t, { nums }) => {
    const a = [1, ...nums, 1]; t.arr('balloons with a 1 at each end', a);
    return interval(t, 'dp: most coins between the borders', a.length, a, 2, (i, j, v) => { let b = -1, k = i + 1; for (let x = i + 1; x < j; x++) { const c = v(i, x) + v(x, j) + a[i] * a[x] * a[j]; if (c > b) { b = c; k = x; } } return { value: b, k, why: `Between ${a[i]} and ${a[j]}: burst ${a[k]} last. ${v(i, k)} + ${a[i]} × ${a[k]} × ${a[j]} + ${v(k, j)} = ${b}.` }; });
  }, [[{ nums: [1, 5] }, 10]]),
  'minimum-cost-to-cut-the-stick': run(`${cutIdea} Add the two ends to the sorted cuts; a part costs its own length.`, ['O(cuts³)', 'O(cuts²)'], { n: 7, cuts: [1, 3, 4, 5] }, 16, (t, { n, cuts }) => {
    const a = [0, ...[...cuts].sort((x, y) => x - y), n]; t.arr('places', a);
    return interval(t, 'dp: cheapest way to make all cuts between', a.length, a, 2, (i, j, v) => { let b = I, k = i + 1; for (let x = i + 1; x < j; x++) { const c = v(i, x) + v(x, j) + a[j] - a[i]; if (c < b) { b = c; k = x; } } return { value: b, k, why: `From ${a[i]} to ${a[j]} (length ${a[j] - a[i]}): cut at ${a[k]} first. ${a[j] - a[i]} + ${v(i, k)} + ${v(k, j)} = ${b}.` }; });
  }, [[{ n: 9, cuts: [5, 6, 1, 4, 2] }, 22]]),
  'palindrome-partitioning-ii': run('Look at the last piece: it must be a palindrome. Before it, the fewest cuts are already known. Take the best of all possible last pieces.', ['O(n²)', 'O(n²)'], { s: 'aabcbd' }, 2, (t, { s }) => {
    const a = t.chars('s', s), dp = t.arr<number>('dp: fewest pieces up to here', [0, ...[...s].map(() => I)], { index: line(s.length + 1) });
    t.say('Count pieces; there is one cut fewer than pieces.');
    for (let i = 1; i <= s.length; i++) { let b = i - 1; for (let j = 0; j < i; j++) { const p = s.slice(j, i); if (p === back(p) && dp.v[j] + 1 < dp.v[i]) { dp.v[i] = dp.v[j] + 1; b = j; } } a.win(b, i - 1, 'ok'); dp.hot(i).ok(b); t.say(`Best last piece: "${s.slice(b, i)}". ${dp.v[b]} + 1 = ${dp.v[i]} piece${dp.v[i] > 1 ? 's' : ''}.`); }
    t.let({ cuts: dp.v[s.length] - 1 }).say(`${dp.v[s.length]} pieces need ${dp.v[s.length] - 1} cuts.`);
    return dp.v[s.length] - 1;
  }, [[{ s: 'aab' }, 1], [{ s: 'a' }, 0]]),
  'partition-array-for-maximum-sum': run('The last block has length 1 to k and becomes (its largest number) × length. Before it, the best is known. Try all lengths.', ['O(n × k)', 'O(n)'], { arr: [1, 15, 7, 9, 2, 5, 10], k: 3 }, 84, (t, { arr, k }) => {
    const a = t.bars('arr', arr), dp = t.arr<number>('dp: best sum of the first i', [0, ...arr.map(() => 0)], { index: line(arr.length + 1) });
    t.let({ k }).say('dp[0] = 0.');
    for (let i = 1; i <= arr.length; i++) { let m = 0, b = 1; for (let l = 1; l <= Math.min(k, i); l++) { m = Math.max(m, arr[i - l]); if (dp.v[i - l] + m * l > dp.v[i]) { dp.v[i] = dp.v[i - l] + m * l; b = l; } } a.win(i - b, i - 1, 'ok'); dp.hot(i).ok(i - b); t.say(`Best last block: ${b} number${b > 1 ? 's' : ''}, largest ${Math.max(...arr.slice(i - b, i))}. ${dp.v[i - b]} + ${dp.v[i] - dp.v[i - b]} = ${dp.v[i]}.`); }
    return dp.v[arr.length];
  }, [[{ arr: [1, 4, 1, 5, 7, 3, 6, 1, 9, 9, 3], k: 4 }, 83]]),
  'different-ways-to-evaluate-a-boolean-expression': run(`${cutIdea} For each part count two things: the ways to get true and the ways to get false. The operator in the middle says how they combine.`, ['O(n³)', 'O(n²)'], { s: 'T|T&F^T' }, 4, (t, { s }) => {
    const v = [...s].filter((_, i) => i % 2 === 0), o = [...s].filter((_, i) => i % 2), n = v.length;
    t.chars('expression', s); const g = t.table<string>('ways for true / false', n, n, '', { rows: v, cols: v }), T = v.map(() => Array(n).fill(0)), F = v.map(() => Array(n).fill(0));
    v.forEach((x, i) => { T[i][i] = x === 'T' ? 1 : 0; F[i][i] = 1 - T[i][i]; g.set(i, i, `${T[i][i]} / ${F[i][i]}`); }); t.say('A single letter: one way.');
    for (let d = 1; d < n; d++) for (let i = 0; i + d < n; i++) { const j = i + d; for (let k = i; k < j; k++) { const [a, b, c, e] = [T[i][k], F[i][k], T[k + 1][j], F[k + 1][j]], all = (a + b) * (c + e), y = o[k] === '&' ? a * c : o[k] === '|' ? all - b * e : a * e + b * c; T[i][j] += y; F[i][j] += all - y; } g.set(i, j, `${T[i][j]} / ${F[i][j]}`); t.say(`"${s.slice(2 * i, 2 * j + 1)}": try every operator as the last one. ${T[i][j]} way${T[i][j] === 1 ? '' : 's'} for true, ${F[i][j]} for false.`); }
    g.ok([0, n - 1]); t.say(`${T[0][n - 1]} ways give true.`);
    return T[0][n - 1];
  }, [[{ s: 'F|T^F' }, 2]]),
};

export default { ...oneD, ...grids, ...stocks, ...subsets, ...lis, ...strings, ...mcm } satisfies Runs;
