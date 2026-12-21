import { run, type Runs, type TNode, type Trace } from '../engine';

const undo = 'Choose, go deeper, and take the choice back. The tree shows every choice; a red leaf is a dead end.';
type Calls = ReturnType<Trace['kids']>;

const basics: Runs = {
  'pow-x-n': run('x^10 = (x × x)^5. Halving the exponent and squaring the base needs only about log n steps. An odd exponent puts one x aside first.', ['O(log n)', 'O(1)'], { x: 2, n: 10 }, 1024, (t, { x, n }) => {
    let base = n < 0 ? 1 / x : x, e = Math.abs(n), r = 1;
    t.let({ base, exponent: e, result: r }).say(n < 0 ? `A negative exponent: use 1 ÷ ${x} and the positive exponent.` : 'result × base^exponent never changes.');
    while (e) {
      if (e % 2) { r *= base; e--; t.let({ exponent: e, result: r }).say('Odd: multiply the result by the base once.'); } else { const b = base; base *= base; e /= 2; t.let({ base, exponent: e }).say(`Even: square the base (${b} × ${b}) and halve the exponent.`); }
    }
    return r;
  }, [[{ x: 2, n: -2 }, 0.25], [{ x: 3, n: 5 }, 243]]),
  'count-good-numbers': run('Even places have 5 choices (0 2 4 6 8), odd places have 4 (2 3 5 7). Multiply: 5^(even places) × 4^(odd places), with fast power.', ['O(log n)', 'O(1)'], { n: 5 }, 2000, (t, { n }) => {
    const M = 1_000_000_007n;
    const pow = (b: bigint, e: number, name: string) => {
      let r = 1n;
      t.let({ [`${name} base`]: b, [`${name} exponent`]: e, [name]: r }).say(`Compute ${b}^${e} by halving the exponent.`);
      while (e) { if (e % 2) { r = (r * b) % M; e--; } else { b = (b * b) % M; e /= 2; } t.let({ [`${name} base`]: b, [`${name} exponent`]: e, [name]: r }).say(`${name}: exponent ${e} left.`); }
      return r;
    };
    const a = pow(5n, Math.ceil(n / 2), 'even places'), b = pow(4n, Math.floor(n / 2), 'odd places');
    const r = Number((a * b) % M);
    t.let({ answer: r }).say(`${a} × ${b}, modulo 1 000 000 007.`);
    return r;
  }, [[{ n: 1 }, 5], [{ n: 50 }, 564908303]]),
  'reverse-a-stack': run('Take the top off, reverse the rest, and push the top under everything. "Push under everything" is itself a small recursion.', ['O(n²)', 'O(n) for the calls'], { stack: [1, 2, 3, 4] }, [4, 3, 2, 1], (t, { stack }) => {
    const st = t.stack<number>('stack'), held = t.stack<string>('held by open calls');
    st.v = [...stack]; t.say('The right end is the top. Only push and pop are allowed.');
    const bottom = (x: number) => {
      if (!st.size) { st.push(x); t.say(`Empty: put ${x} at the bottom.`); return; }
      const y = st.pop(); held.push(`${y} (waits)`); t.say(`Hold ${y}, so ${x} can go under it.`);
      bottom(x);
      held.pop(); st.push(y); t.say(`Put ${y} back on top.`);
    };
    const rev = () => {
      if (!st.size) { t.say('Empty: now put everything back, each one at the bottom.'); return; }
      const x = st.pop(); held.push(`${x} (goes to the bottom)`); t.say(`Take ${x} off and reverse the rest.`);
      rev();
      held.pop(); bottom(x);
    };
    rev();
    return st.v;
  }),
  'generate-parentheses': run(`${undo} Two rules avoid all wrong strings: open only while some are left, close only when more are open than closed.`, ['O(4ⁿ ÷ √n)', 'O(n)'], { n: 3 }, ['((()))', '(()())', '(())()', '()(())', '()()()'], (t, { n }) => {
    const tr = t.kids('choices', '·'), out = t.text('answers');
    t.say(`${n} pairs. At each step add "(" or ")".`);
    const go = (s: string, open: number, close: number, node: TNode) => {
      if (s.length === 2 * n) { out.push(s); tr.ok(node).keep('ok', node); t.say(`${s} is complete.`); return; }
      if (open < n) { const k = tr.grow(node, `${s}(`); tr.hot(k); t.say('An opening bracket is still allowed.'); go(`${s}(`, open + 1, close, k); }
      if (close < open) { const k = tr.grow(node, `${s})`); tr.hot(k); t.say('Something is open, so closing is allowed.'); go(`${s})`, open, close + 1, k); }
    };
    go('', 0, 0, tr.root!);
    return out.v;
  }, [[{ n: 1 }, ['()']]]),
};

/* ---- take it or leave it ---- */
const setText = (a: number[]) => (a.length ? a.join(' ') : '∅');
const takeLeave = (t: Trace, nums: number[], leaf: (cur: number[], tr: Calls, n: TNode) => string) => {
  const a = t.arr('nums', nums), tr = t.kids('take or leave', '∅');
  t.say('For each element there are two ways: with it or without it.');
  const go = (i: number, cur: number[], node: TNode) => {
    a.at({ i });
    if (i === nums.length) { t.say(leaf(cur, tr, node)); return; }
    const y = tr.grow(node, setText([...cur, nums[i]]), `+${nums[i]}`); a.hot(i); tr.hot(y); t.say(`Take ${nums[i]}.`); go(i + 1, [...cur, nums[i]], y);
    const n = tr.grow(node, setText(cur), 'skip'); a.at({ i }).hot(i); tr.hot(n); t.say(`Leave ${nums[i]} out.`); go(i + 1, cur, n);
  };
  go(0, [], tr.root!);
};
const subsets = (t: Trace, nums: number[]) => {
  const out: number[][] = [];
  const text = t.text('subsets');
  takeLeave(t, nums, (cur, tr, n) => { out.push(cur); text.push(`{ ${cur.join(', ')} }`); tr.ok(n).keep('ok', n); return `All elements decided: { ${cur.join(', ')} }.`; });
  return out;
};
/** Combinations: loop over the next element, so the same choice is never made in two ways. */
const combos = (t: Trace, nums: number[], target: number, o: { again: boolean; size?: number }) => {
  const a = t.arr('candidates', nums), tr = t.kids('choices', `left ${target}`), text = t.text('answers'), out: number[][] = [];
  t.say('Each number in the tree is what is still missing.');
  const go = (from: number, left: number, cur: number[], node: TNode) => {
    if (left === 0 && (!o.size || cur.length === o.size)) { out.push(cur); text.push(cur.join(' + ')); tr.ok(node).keep('ok', node); t.say(`Nothing is missing: ${cur.join(' + ')} works.`); return; }
    if (o.size && cur.length === o.size) { tr.no(node).keep('no', node); t.say(`${o.size} numbers used, but ${left} is missing.`); return; }
    for (let i = from; i < nums.length; i++) {
      if (!o.again && i > from && nums[i] === nums[i - 1]) { a.at({ i }).keep('dim', i); t.say(`${nums[i]} was already tried at this step: skip the twin.`); a.keep(null, i); continue; }
      if (nums[i] > left) { if (i === from) { tr.no(node).keep('no', node); a.at({ i }).no(i); t.say(`${nums[i]} is more than the missing ${left}, and all later ones are larger too: go back.`); } break; }
      const k = tr.grow(node, left - nums[i], `+${nums[i]}`); a.at({ i }).hot(i); tr.hot(k); t.say(`Take ${nums[i]}: ${left - nums[i]} is missing.`);
      go(o.again ? i : i + 1, left - nums[i], [...cur, nums[i]], k);
    }
  };
  go(0, target, [], tr.root!);
  return out;
};
const choices: Runs = {
  'power-set': run('Every element is either in or out. That gives a tree with two branches per element and 2ⁿ leaves.', ['O(n × 2ⁿ)', 'O(n)'], { nums: [1, 2, 3] }, [[1, 2, 3], [1, 2], [1, 3], [1], [2, 3], [2], [3], []], (t, { nums }) => subsets(t, nums)),
  'subsets-i': run('Two calls per element: one adds it to the sum, one does not. Collect the sums at the leaves.', ['O(2ⁿ)', 'O(n)'], { nums: [2, 3, 1] }, [0, 1, 2, 3, 3, 4, 5, 6], (t, { nums }) => {
    const out: number[] = [];
    takeLeave(t, nums, (cur, tr, n) => { const s = cur.reduce((x, y) => x + y, 0); out.push(s); tr.ok(n).keep('ok', n).tag(n, `sum ${s}`); return `The sum is ${s}.`; });
    return out.sort((x, y) => x - y);
  }),
  'subsets-ii': run('Sort first. At each step, take a value only the first time it appears; a twin at the same step would give the same subsets again.', ['O(n × 2ⁿ)', 'O(n)'], { nums: [1, 2, 2] }, [[], [1], [1, 2], [1, 2, 2], [2], [2, 2]], (t, { nums }) => {
    const s = [...nums].sort((x, y) => x - y), a = t.arr('sorted', s), tr = t.kids('subsets', '∅'), out: number[][] = [];
    const go = (from: number, cur: number[], node: TNode) => {
      out.push(cur); tr.ok(node).keep('ok', node); t.say(`{ ${cur.join(', ')} } is a subset.`);
      for (let i = from; i < s.length; i++) {
        a.at({ i });
        if (i > from && s[i] === s[i - 1]) { a.no(i); t.say(`This ${s[i]} is a twin at the same step: skip it.`); continue; }
        const k = tr.grow(node, setText([...cur, s[i]]), `+${s[i]}`); a.hot(i); tr.hot(k); go(i + 1, [...cur, s[i]], k);
      }
    };
    go(0, [], tr.root!);
    return out;
  }, [[{ nums: [0] }, [[], [0]]]]),
  'check-if-there-exists-a-subsequence-with-sum-k': run('Take or leave each element. As soon as one path reaches the sum, answer yes and stop all other paths.', ['O(2ⁿ)', 'O(n)'], { nums: [4, 9, 2, 5, 1], k: 10 }, true, (t, { nums, k }) => {
    const a = t.arr('nums', nums), tr = t.kids('missing', k);
    t.say('Each number in the tree is what is still missing.');
    const go = (i: number, left: number, node: TNode): boolean => {
      if (left === 0) { tr.ok(node).keep('ok', node); t.say('Nothing is missing: yes!'); return true; }
      if (i === nums.length || left < 0) { tr.no(node).keep('no', node); t.say(left < 0 ? 'Too much: go back.' : 'No elements left: go back.'); return false; }
      const y = tr.grow(node, left - nums[i], `+${nums[i]}`); a.at({ i }).hot(i); tr.hot(y); t.say(`Take ${nums[i]}.`);
      if (go(i + 1, left - nums[i], y)) return true;
      const n = tr.grow(node, left, 'skip'); a.at({ i }).hot(i); tr.hot(n); t.say(`Leave ${nums[i]} out.`);
      return go(i + 1, left, n);
    };
    return go(0, k, tr.root!);
  }, [[{ nums: [4, 2], k: 5 }, false]]),
  'count-all-subsequences-with-sum-k': run('Each call returns how many ways it found. The parent simply adds the two results.', ['O(2ⁿ)', 'O(n)'], { nums: [4, 9, 2, 5], k: 9 }, 2, (t, { nums, k }) => {
    const a = t.arr('nums', nums), tr = t.kids('missing', k);
    t.say('Count the leaves where nothing is missing.');
    const go = (i: number, left: number, node: TNode): number => {
      if (i === nums.length) { const r = left === 0 ? 1 : 0; tr.keep(r ? 'ok' : 'no', node).tag(node, r); t.say(r ? 'Nothing is missing: this is one way.' : `${left} is missing: 0 ways.`); return r; }
      const y = tr.grow(node, left - nums[i], `+${nums[i]}`); a.at({ i }).hot(i); tr.hot(y);
      const p = go(i + 1, left - nums[i], y);
      const n = tr.grow(node, left, 'skip'); a.at({ i }).hot(i); tr.hot(n);
      const q = go(i + 1, left, n);
      a.at({ i }); tr.hot(node).tag(node, p + q); t.say(`${p} way${p === 1 ? '' : 's'} with ${nums[i]}, ${q} without: ${p + q}.`);
      return p + q;
    };
    return go(0, k, tr.root!);
  }, [[{ nums: [4, 2, 10, 5, 1, 3], k: 5 }, 3]]),
  'generate-binary-strings-without-consecutive-1s': run('Add 0 always, add 1 only if the last digit is not 1. The rule cuts bad branches before they grow.', ['O(2ⁿ)', 'O(n)'], { n: 3 }, ['000', '001', '010', '100', '101'], (t, { n }) => {
    const tr = t.kids('strings', '·'), out = t.text('answers');
    const go = (s: string, node: TNode) => {
      if (s.length === n) { out.push(s); tr.ok(node).keep('ok', node); t.say(`${s} is complete.`); return; }
      const z = tr.grow(node, `${s}0`); tr.hot(z); t.say('A 0 is always allowed.'); go(`${s}0`, z);
      if (s.endsWith('1')) { tr.hot(node); t.say(`"${s}" ends with 1: another 1 is forbidden.`); return; }
      const o = tr.grow(node, `${s}1`); tr.hot(o); t.say('The last digit is not 1, so a 1 is allowed.'); go(`${s}1`, o);
    };
    go('', tr.root!);
    return out.v;
  }),
  'combination-sum': run(`${undo} A number may be used again, so stay at the same place after taking it. Only look forward, so 2 + 3 and 3 + 2 are not both found.`, ['O(2^(target ÷ smallest))', 'O(target ÷ smallest)'], { candidates: [2, 3, 6, 7], target: 7 }, [[2, 2, 3], [7]], (t, { candidates, target }) => combos(t, [...candidates].sort((x, y) => x - y), target, { again: true }), [[{ candidates: [2], target: 1 }, []]]),
  'combination-sum-ii': run(`${undo} Each number only once, so move on after taking it. Sort, and skip a twin at the same step.`, ['O(2ⁿ)', 'O(n)'], { candidates: [2, 5, 2, 1, 2], target: 5 }, [[1, 2, 2], [5]], (t, { candidates, target }) => combos(t, [...candidates].sort((x, y) => x - y), target, { again: false }), [[{ candidates: [10, 1, 2, 7, 6, 1, 5], target: 8 }, [[1, 1, 6], [1, 2, 5], [1, 7], [2, 6]]]]),
  'combination-sum-iii': run(`${undo} The numbers are 1 to 9, each once, and exactly k of them.`, ['O(2⁹)', 'O(k)'], { k: 3, n: 7 }, [[1, 2, 4]], (t, { k, n }) => combos(t, [1, 2, 3, 4, 5, 6, 7, 8, 9], n, { again: false, size: k }), [[{ k: 3, n: 9 }, [[1, 2, 6], [1, 3, 5], [2, 3, 4]]]]),
  'letter-combinations-of-a-phone-number': run(`${undo} One level per digit, one branch per letter on that key.`, ['O(4ⁿ × n)', 'O(n)'], { digits: '23' }, ['ad', 'ae', 'af', 'bd', 'be', 'bf', 'cd', 'ce', 'cf'], (t, { digits }) => {
    if (!digits) { t.say('No digits, no words.'); return []; }
    const keys = ['', '', 'abc', 'def', 'ghi', 'jkl', 'mno', 'pqrs', 'tuv', 'wxyz'], a = t.chars('digits', digits), tr = t.kids('words', '·'), out = t.text('answers');
    t.say('Every digit stands for three or four letters.');
    const go = (i: number, s: string, node: TNode) => {
      if (i === digits.length) { out.push(s); tr.ok(node).keep('ok', node); t.say(`"${s}" is complete.`); return; }
      for (const c of keys[Number(digits[i])] ?? '') { const k = tr.grow(node, s + c); a.at({ i }).hot(i); tr.hot(k); t.say(`Key ${digits[i]}: try "${c}".`); go(i + 1, s + c, k); }
    };
    go(0, '', tr.root!);
    return out.v;
  }, [[{ digits: '' }, []]]),
  'permutations': run(`${undo} At each step any number that is not used yet may come next.`, ['O(n × n!)', 'O(n)'], { nums: [1, 2, 3] }, [[1, 2, 3], [1, 3, 2], [2, 1, 3], [2, 3, 1], [3, 1, 2], [3, 2, 1]], (t, { nums }) => {
    const a = t.arr('nums', nums), tr = t.kids('order', '·'), out: number[][] = [], used = nums.map(() => false);
    t.say('Marked numbers are already used.');
    const go = (cur: number[], node: TNode) => {
      if (cur.length === nums.length) { out.push(cur); tr.ok(node).keep('ok', node); t.say(`${cur.join(', ')} is complete.`); return; }
      nums.forEach((x, i) => {
        if (used[i]) return;
        used[i] = true; a.keep('dim', i);
        const k = tr.grow(node, [...cur, x].join(' ')); a.hot(i); tr.hot(k); t.say(`${x} is free: put it at place ${cur.length + 1}.`);
        go([...cur, x], k);
        used[i] = false; a.keep(null, i);
      });
    };
    go([], tr.root!);
    return out;
  }),
  'palindrome-partitioning': run(`${undo} Cut off a first piece, but only if it is a palindrome. Then do the same with the rest.`, ['O(n × 2ⁿ)', 'O(n)'], { s: 'aabb' }, [['a', 'a', 'b', 'b'], ['a', 'a', 'bb'], ['aa', 'b', 'b'], ['aa', 'bb']], (t, { s }) => {
    const a = t.chars('s', s), tr = t.kids('first piece', '·'), out: string[][] = [], text = t.text('answers');
    t.say('Which first pieces are palindromes?');
    const go = (from: number, cur: string[], node: TNode) => {
      if (from === s.length) { out.push(cur); text.push(cur.join(' | ')); tr.ok(node).keep('ok', node); t.say(`Everything is cut: ${cur.join(' | ')}.`); return; }
      for (let e = from + 1; e <= s.length; e++) {
        const p = s.slice(from, e), good = p === [...p].reverse().join('');
        a.win(from, e - 1, good ? 'ok' : 'no');
        if (!good) { t.say(`"${p}" is not a palindrome.`); continue; }
        const k = tr.grow(node, p); tr.hot(k); t.say(`"${p}" is a palindrome: cut here.`); go(e, [...cur, p], k);
      }
    };
    go(0, [], tr.root!);
    return out;
  }, [[{ s: 'a' }, [['a']]]]),
};

/* ---- on a board ---- */
const near = [[1, 0, 'D'], [0, -1, 'L'], [0, 1, 'R'], [-1, 0, 'U']] as const;
const boards: Runs = {
  'word-search': run('Start at every cell with the first letter and follow the word step by step. Mark cells you are standing on, and clean them when you go back.', ['O(cells × 3^length)', 'O(length)'], { board: ['ABCE', 'SFCS', 'ADEE'], word: 'ABCCED' }, true, (t, { board, word }) => {
    const g = t.grid('board', board.map((r) => [...r])), w = t.chars('word', word);
    const on = board.map((r) => [...r].map(() => false));
    const go = (r: number, c: number, i: number): boolean => {
      if (board[r]?.[c] !== word[i] || on[r][c]) { if (board[r]?.[c] && !on[r][c]) { g.no([r, c]); w.at({ i }); t.say(`"${board[r][c]}" is not "${word[i]}".`); } return false; }
      on[r][c] = true; g.keep('ok', [r, c]).hot([r, c]); w.win(0, i, 'ok').at({ i }); t.say(`"${word[i]}" fits.`);
      if (i === word.length - 1) return true;
      for (const [dr, dc] of near) if (go(r + dr, c + dc, i + 1)) return true;
      on[r][c] = false; g.keep(null, [r, c]); w.win(0, i - 1, 'ok'); t.say(`No way on from here: step back from (${r}, ${c}).`);
      return false;
    };
    t.say(`Look for a "${word[0]}" to start.`);
    for (let r = 0; r < board.length; r++) for (let c = 0; c < board[0].length; c++) if (board[r][c] === word[0] && go(r, c, 0)) { t.say('The whole word is found.'); return true; }
    t.say('No start works.');
    return false;
  }, [[{ board: ['ABCE', 'SFCS', 'ADEE'], word: 'ABCB' }, false]]),
  'n-queen': run('Put one queen in each column. Three notes say at once whether a cell is attacked: the row, and the two diagonals (row + column, row - column).', ['O(n!)', 'O(n)'], { n: 4 }, [['.Q..', '...Q', 'Q...', '..Q.'], ['..Q.', 'Q...', '...Q', '.Q..']], (t, { n }) => {
    const g = t.table<string>('board', n, n, ''), out: string[][] = [], at: number[] = [];
    t.say('One row after the other, one queen in each.');
    const go = (r: number) => {
      if (r === n) { out.push(at.map((c) => '.'.repeat(c) + 'Q' + '.'.repeat(n - c - 1))); g.ok(...at.map((c, i) => [i, c])); t.let({ solutions: out.length }).say(`All ${n} queens are safe: solution ${out.length}.`); return; }
      for (let c = 0; c < n; c++) {
        const foe = at.findIndex((q, i) => q === c || Math.abs(q - c) === r - i);
        if (foe >= 0) { if (n <= 5) { g.no([r, c], [foe, at[foe]]); t.say(`(${r}, ${c}) is attacked by the queen in row ${foe}.`); } continue; }
        at.push(c); g.set(r, c, '♛').keep('gold', [r, c]); t.say(`(${r}, ${c}) is safe: put a queen there.`);
        go(r + 1);
        at.pop(); g.set(r, c, '').keep(null, [r, c]); if (n <= 5) t.say(`Take the queen from row ${r} away and try the next column.`);
      }
    };
    go(0);
    return out;
  }, [[{ n: 1 }, [['Q']]], [{ n: 3 }, []]]),
  'rat-in-a-maze': run('Try down, left, right, up. Mark the way you came, or you would walk in circles. At a dead end clean the mark and go back.', ['O(4^cells)', 'O(cells)'], { maze: [[1, 0, 0, 0], [1, 1, 0, 1], [1, 1, 0, 0], [0, 1, 1, 1]] }, ['DDRDRR', 'DRDDRR'], (t, { maze }) => {
    const n = maze.length, g = t.grid('maze', maze.map((r) => r.map((x) => (x ? '' : '▓')))), out = t.text('paths'), on = maze.map((r) => r.map(() => false));
    maze.forEach((r, i) => r.forEach((x, k) => x || g.keep('dim', [i, k])));
    t.say('From the top left to the bottom right. Dark cells are walls.');
    const go = (r: number, c: number, path: string) => {
      on[r][c] = true; g.keep('win', [r, c]).at({ rat: [r, c] }).hot([r, c]); t.let({ path });
      if (r === n - 1 && c === n - 1) { out.push(path); g.ok([r, c]); t.say(`Arrived: ${path}.`); } else {
        t.say(path ? `Step ${path[path.length - 1]}.` : 'Start.');
        for (const [dr, dc, d] of near) if (maze[r + dr]?.[c + dc] === 1 && !on[r + dr][c + dc]) { go(r + dr, c + dc, path + d); g.at({ rat: [r, c] }); t.let({ path }).say(`Back at (${r}, ${c}): try the next direction.`); }
      }
      on[r][c] = false; g.keep(null, [r, c]);
    };
    if (maze[0][0]) go(0, 0, '');
    return out.v;
  }, [[{ maze: [[1, 0], [1, 0]] }, []]]),
  'm-coloring-problem': run('Give the nodes a colour one after the other. A colour is allowed when no neighbour has it. If none is allowed, go back and change an earlier one.', ['O(mⁿ)', 'O(n)'], { n: 4, edges: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2]], m: 3 }, true, (t, { n, edges, m }) => {
    const G = t.graph('graph', n, edges), tone = ['gold', 'ok', 'win', 'no'] as const, col = Array(n).fill(0), adj = Array.from({ length: n }, (_, u) => edges.flatMap(([a, b]) => (a === u ? [b] : b === u ? [a] : [])));
    t.let({ colours: m }).say('Neighbours must have different colours.');
    const go = (u: number): boolean => {
      if (u === n) { t.say('Every node has a colour: possible.'); return true; }
      for (let c = 1; c <= m; c++) {
        const bad = adj[u].find((v) => col[v] === c);
        if (bad !== undefined) { G.hot(u).edge('no', u, bad); t.say(`Node ${u}: colour ${c} is taken by neighbour ${bad}.`); continue; }
        col[u] = c; G.keep(tone[(c - 1) % 4], u).tag(u, `colour ${c}`); t.say(`Node ${u} gets colour ${c}.`);
        if (go(u + 1)) return true;
        col[u] = 0; G.keep(null, u).tag(u, ''); t.say(`That did not work out: take the colour of node ${u} back.`);
      }
      return false;
    };
    const r = go(0);
    if (!r) t.say('No choice works: impossible.');
    return r;
  }, [[{ n: 3, edges: [[0, 1], [1, 2], [0, 2]], m: 2 }, false]]),
  'sudoko-solver': run('Fill the free cell that has the fewest possible digits. If a cell has none, an earlier guess was wrong: go back.', ['O(9^free cells), in practice small', 'O(81)'], { board: ['53467891.', '6721953..', '19834256.', '8597614.3', '42685379.', '71392485.', '9615372.4', '287419.35', '3452861.9'] }, ['534678912', '672195348', '198342567', '859761423', '426853791', '713924856', '961537284', '287419635', '345286179'], (t, { board }) => {
    const b = board.map((r) => [...r]), g = t.grid('board', b.map((r) => r.map((c) => (c === '.' ? '' : c))));
    const can = (r: number, c: number) => [...'123456789'].filter((d) => !b.some((_, i) => b[r][i] === d || b[i][c] === d || b[r - (r % 3) + Math.floor(i / 3)][c - (c % 3) + (i % 3)] === d));
    t.say('A digit must be alone in its row, column and 3 × 3 box.');
    const go = (): boolean => {
      let best: [number, number, string[]] | null = null;
      for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) if (b[r][c] === '.') { const k = can(r, c); if (!best || k.length < best[2].length) best = [r, c, k]; }
      if (!best) return true;
      const [r, c, digits] = best;
      if (!digits.length) { g.no([r, c]); t.say(`No digit fits at (${r}, ${c}): go back.`); return false; }
      for (const d of digits) {
        b[r][c] = d; g.set(r, c, d).keep('ok', [r, c]); t.say(digits.length === 1 ? `Only ${d} fits at (${r}, ${c}).` : `(${r}, ${c}) could be ${digits.join(' or ')}: try ${d}.`);
        if (go()) return true;
        b[r][c] = '.'; g.set(r, c, '').keep(null, [r, c]); t.say(`${d} was wrong: take it back.`);
      }
      return false;
    };
    go();
    t.say('Solved.');
    return b.map((r) => r.join(''));
  }),
  'expression-add-operators': run('Cut off a first number and put +, - or × before it. Multiplication must undo the last addition: value - last + last × number.', ['O(4ⁿ)', 'O(n)'], { num: '123', target: 6 }, ['1+2+3', '1*2*3'], (t, { num, target }) => {
    const a = t.chars('num', num), tr = t.kids('value so far', '·'), out = t.text('answers');
    t.let({ target }).say('Remember the last part that was added, in case a × follows.');
    const go = (from: number, text: string, value: number, last: number, node: TNode) => {
      if (from === num.length) { const y = value === target; tr.keep(y ? 'ok' : 'no', node); if (y) out.push(text); t.say(`${text} = ${value}${y ? ': yes!' : ''}`); return; }
      for (let e = from + 1; e <= num.length; e++) {
        const w = num.slice(from, e), x = Number(w);
        if (w.length > 1 && w[0] === '0') break;
        a.win(from, e - 1);
        const step = (op: string, v: number, l: number) => { const k = tr.grow(node, v, op + w); tr.hot(k); go(e, text + op + w, v, l, k); };
        if (from === 0) step('', x, x); else { step('+', value + x, x); step('-', value - x, -x); step('*', value - last + last * x, last * x); }
      }
    };
    go(0, '', 0, 0, tr.root!);
    return out.v;
  }, [[{ num: '232', target: 8 }, ['2+3*2', '2*3+2']], [{ num: '105', target: 5 }, ['1*0+5', '10-5']]]),
};

export default { ...basics, ...choices, ...boards } satisfies Runs;
