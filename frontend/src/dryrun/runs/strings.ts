import { run, type Runs, type Trace } from '../engine';

const strings: Runs = {
  'remove-outermost-parentheses': run('Count how deep you are. The bracket that opens depth 1 and the one that closes it are the outermost ones: leave them out.', ['O(n)', 'O(1) besides the answer'], { s: '(()())(())' }, '()()()', (t, { s }) => {
    const a = t.chars('s', s);
    let depth = 0, out = '';
    t.let({ depth, answer: out }).say('Depth 0 means outside of everything.');
    [...s].forEach((c, i) => {
      const outer = c === '(' ? depth === 0 : depth === 1;
      depth += c === '(' ? 1 : -1;
      if (!outer) out += c;
      a.at({ i }).keep(outer ? 'dim' : 'ok', i).hot(i); t.let({ depth, answer: out }).say(outer ? `"${c}" is an outermost bracket: drop it.` : `"${c}" is inside: keep it.`);
    });
    return out;
  }),
  'maximum-nesting-depth-of-the-parentheses': run('Go one level down at "(", one level up at ")". The deepest level you ever reach is the answer.', ['O(n)', 'O(1)'], { s: '(1+(2*3)+((8)/4))+1' }, 3, (t, { s }) => {
    const a = t.chars('s', s);
    let depth = 0, best = 0;
    t.let({ depth, best }).say('Only brackets matter.');
    [...s].forEach((c, i) => {
      if (c !== '(' && c !== ')') return;
      depth += c === '(' ? 1 : -1;
      best = Math.max(best, depth);
      a.at({ i }).hot(i); t.let({ depth, best }).say(c === '(' ? `Opens: depth ${depth}.` : `Closes: back to depth ${depth}.`);
    });
    return best;
  }),
  'roman-to-integer': run('A smaller sign in front of a larger one is taken away (IV = 5 - 1). Every other sign is added.', ['O(n)', 'O(1)'], { s: 'MCMXCIV' }, 1994, (t, { s }) => {
    const val: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
    const a = t.chars('s', s);
    let sum = 0;
    t.let({ sum }).say('Always compare a sign with the one after it.');
    for (let i = 0; i < s.length; i++) {
      const v = val[s[i]], minus = v < (val[s[i + 1]] ?? 0);
      sum += minus ? -v : v;
      a.at({ i }).hot(i); if (minus) a.no(i).ok(i + 1);
      t.let({ sum }).say(minus ? `${s[i]} (${v}) stands before the larger ${s[i + 1]}: take ${v} away.` : `${s[i]}: add ${v}.`);
    }
    return sum;
  }, [[{ s: 'LVIII' }, 58]]),
  'string-to-integer-atoi': run('Four small steps in order: skip spaces, read one sign, read digits, stop at the first other character. Cut to the 32-bit range.', ['O(n)', 'O(1)'], { s: '   -042abc' }, -42, (t, { s }) => {
    const a = t.chars('s', s);
    let i = 0, sign = 1, n = 0;
    t.let({ sign: '+', number: 0 }).say('Read from the left like a careful clerk.');
    while (s[i] === ' ') { a.keep('dim', i).at({ i }); i++; }
    if (i) t.say(`Skip ${i} space${i > 1 ? 's' : ''}.`);
    if (s[i] === '-' || s[i] === '+') { sign = s[i] === '-' ? -1 : 1; a.at({ i }).hot(i); t.let({ sign: s[i] }).say(`The sign is "${s[i]}".`); i++; }
    while (i < s.length && s[i] >= '0' && s[i] <= '9') {
      n = n * 10 + Number(s[i]);
      a.at({ i }).ok(i); t.let({ number: n }).say(`Digit ${s[i]}: number × 10 + ${s[i]} = ${n}.`);
      if (n * sign > 2147483647) { t.say('Too large for 32 bits: use the largest int.'); return 2147483647; }
      if (n * sign < -2147483648) { t.say('Too small for 32 bits: use the smallest int.'); return -2147483648; }
      i++;
    }
    if (i < s.length) { a.at({ i }).no(i); t.say(`"${s[i]}" is not a digit: stop here.`); }
    return n * sign || 0;
  }, [[{ s: '42' }, 42], [{ s: 'words 987' }, 0], [{ s: '-91283472332' }, -2147483648]]),
  'count-number-of-substring': run('"Exactly k different letters" is hard to slide, "at most k" is easy. So count at most k and take away at most k - 1.', ['O(n)', 'O(1)'], { s: 'pqpqs', k: 2 }, 7, (t, { s, k }) => {
    const a = t.chars('s', s), m = t.map<string>('in the window');
    const most = (lim: number) => {
      let l = 0, total = 0;
      m.v.clear(); a.off().win(0, -1); t.let({ 'at most': lim, total }).say(`Count the substrings with at most ${lim} different letters.`);
      if (lim <= 0) return 0;
      for (let r = 0; r < s.length; r++) {
        m.set(s[r], (m.get(s[r]) ?? 0) + 1);
        while (m.size > lim) { const c = m.get(s[l])! - 1; if (c) m.set(s[l], c); else m.delete(s[l]); l++; }
        total += r - l + 1;
        a.win(l, r).at({ l, r }); t.let({ total }).say(`Ending at "${s[r]}" there are ${r - l + 1}: one for each start in the window.`);
      }
      return total;
    };
    const x = most(k), y = most(k - 1);
    t.let({ answer: x - y }).say(`${x} - ${y} = ${x - y} have exactly ${k}.`);
    return x - y;
  }, [[{ s: 'aba', k: 2 }, 3]]),
  'longest-palindromic-substring': run('A palindrome grows from its middle. Try every middle (a letter, or the gap between two letters) and open both sides while they match.', ['O(n²)', 'O(1)'], { s: 'babad' }, 'bab', (t, { s }) => {
    const a = t.chars('s', s);
    let best = '';
    t.let({ best }).say(`${2 * s.length - 1} possible middles.`);
    for (let c = 0; c < 2 * s.length - 1; c++) {
      let l = c >> 1, r = l + (c % 2);
      if (s[l] !== s[r]) continue;
      while (s[l - 1] !== undefined && s[l - 1] === s[r + 1]) { l--; r++; }
      const word = s.slice(l, r + 1), better = word.length > best.length;
      if (better) best = word;
      a.win(l, r, better ? 'ok' : 'win').at({ l, r }); t.let({ best }).say(`From this middle it grows to "${word}".${better ? ' The longest so far.' : ''}`);
    }
    return best;
  }, [[{ s: 'cbbd' }, 'bb'], [{ s: 'a' }, 'a']]),
  'sum-of-beauty-of-all-substrings': run('Fix the start and let the end walk. The counts only change by one letter at each step, so the most and the least frequent letter are quick to find.', ['O(n² × 26)', 'O(26)'], { s: 'aabcb' }, 5, (t, { s }) => {
    const a = t.chars('s', s), m = t.map<string>('how often');
    let sum = 0;
    t.let({ sum }).say('Beauty = count of the most frequent letter minus count of the least frequent one.');
    for (let i = 0; i < s.length; i++) {
      m.v.clear();
      for (let j = i; j < s.length; j++) {
        m.set(s[j], (m.get(s[j]) ?? 0) + 1);
        const b = Math.max(...m.v.values()) - Math.min(...m.v.values());
        sum += b;
        a.win(i, j, b ? 'ok' : 'win').at({ start: i, end: j }); t.let({ beauty: b, sum }).say(`"${s.slice(i, j + 1)}" has beauty ${b}.`);
      }
    }
    return sum;
  }),
  'reverse-every-word-in-a-string': run('Collect the words, then write them in the opposite order with single spaces. Extra spaces disappear by themselves.', ['O(n)', 'O(n)'], { s: '  the sky  is blue ' }, 'blue is sky the', (t, { s }) => {
    const a = t.chars('s', s), st = t.stack<string>('words');
    t.say('A stack turns the order around for free.');
    for (let i = 0; i < s.length;) {
      if (s[i] === ' ') { a.keep('dim', i); i++; continue; }
      let j = i;
      while (j < s.length && s[j] !== ' ') j++;
      st.push(s.slice(i, j)); a.win(i, j - 1, 'ok'); t.say(`"${s.slice(i, j)}" goes on the stack.`);
      i = j;
    }
    let out = '';
    while (st.size) { out += (out ? ' ' : '') + st.pop(); t.let({ answer: out }).say('Take the top word.'); }
    return out;
  }, [[{ s: 'a good   example' }, 'example good a']]),
  'minimum-number-of-bracket-reversals-to-make-an-expression-balanced': run('Remove every pair that already fits. What is left looks like "}}…{{…". Two equal brackets need one reversal, so round both halves up.', ['O(n)', 'O(1)'], { s: '}{{}}{{{' }, 3, (t, { s }) => {
    const a = t.chars('s', s);
    if (s.length % 2) { t.say('An odd number of brackets can never be balanced.'); return -1; }
    let open = 0, close = 0;
    t.let({ open, close }).say('Count brackets that find no partner.');
    [...s].forEach((c, i) => {
      a.at({ i });
      let note;
      if (c === '{') { open++; a.hot(i); note = 'Opens: it waits for a partner.'; } else if (open) { open--; a.ok(i); note = 'Closes an open one: a pair, forget both.'; } else { close++; a.no(i); note = 'Closes, but nothing is open: no partner.'; }
      t.let({ open, close }).say(note);
    });
    const r = Math.ceil(open / 2) + Math.ceil(close / 2);
    t.let({ answer: r }).say(`⌈${open} ÷ 2⌉ + ⌈${close} ÷ 2⌉ = ${r}`);
    return r;
  }, [[{ s: '{{{' }, -1], [{ s: '{{}}' }, 0]]),
  'count-and-say': run('Each line reads the line before aloud: "one 1", "two 1s", "one 2 one 1". Group equal digits, write the amount and the digit.', ['O(n × length)', 'O(length)'], { n: 5 }, '111221', (t, { n }) => {
    const lines = t.text('lines');
    let s = '1';
    lines.push(s); t.say('The first line is "1".');
    for (let i = 2; i <= n; i++) {
      const read: string[] = [];
      let next = '';
      for (const g of s.match(/(.)\1*/g)!) { next += g.length + g[0]; read.push(`${g.length} × "${g[0]}"`); }
      s = next; lines.push(s); t.say(`Read the last line: ${read.join(', ')}. That gives ${s}.`);
    }
    return s;
  }, [[{ n: 1 }, '1'], [{ n: 4 }, '1211']]),
};

/* ---- matching: one string inside another ---- */
function lps(t: Trace, a: ReturnType<Trace['chars']>, s: string) {
  const f = t.arr<number>('lps', [...s].map(() => 0));
  t.say('lps[i]: how many letters at the end of s[0..i] are also its beginning?');
  for (let i = 1, k = 0; i < s.length;) {
    a.at({ i, k });
    if (s[i] === s[k]) { k++; a.ok(i, k - 1); f.set(i, k); t.say(`"${s[i]}" extends the beginning: ${k} letter${k > 1 ? 's' : ''}.`); i++; }
    else if (k) { a.no(i, k); f.ok(k - 1); t.say(`"${s[i]}" is not "${s[k]}". Fall back to the next shorter beginning: ${f.v[k - 1]}.`); k = f.v[k - 1]; }
    else { a.no(i); f.set(i, 0); t.say(`"${s[i]}" starts nothing: 0.`); i++; }
  }
  a.off();
  return f.v;
}
const matching: Runs = {
  'rabin-karp-algorithm': run('Turn the pattern into one number, a hash. Slide a window over the text and update its hash in one step: remove the first letter, add the next. Compare letters only when the hashes are equal.', ['O(n + m) on average', 'O(1)'], { text: 'cabbabdab', pattern: 'bab' }, [3], (t, { text, pattern }) => {
    const a = t.chars('text', text), m = pattern.length, B = 31, M = 997;
    t.chars('pattern', pattern);
    const v = (c: string) => c.charCodeAt(0) - 96;
    let hp = 0, h = 0, pow = 1;
    for (let i = 0; i < m; i++) { hp = (hp * B + v(pattern[i])) % M; h = (h * B + v(text[i] ?? 'a')) % M; if (i) pow = (pow * B) % M; }
    const out: number[] = [];
    t.let({ 'pattern hash': hp }).say(`The hash of "${pattern}" is ${hp}. (Base ${B}, everything modulo ${M}.)`);
    for (let i = 0; i + m <= text.length; i++) {
      const hit = h === hp && text.startsWith(pattern, i);
      a.win(i, i + m - 1, hit ? 'ok' : 'win'); t.let({ 'window hash': h }).say(hit ? 'Equal hashes, and the letters are equal too: a match.' : h === hp ? 'Equal hashes, but different letters: a false alarm.' : `Hash ${h} is different: no need to compare letters.`);
      if (hit) out.push(i);
      if (i + m < text.length) h = ((((h - v(text[i]) * pow) % M + M) % M) * B + v(text[i + m])) % M;
    }
    return out;
  }, [[{ text: 'aaaa', pattern: 'aa' }, [0, 1, 2]]]),
  'repeated-string-match': run('b must begin somewhere inside the first copy of a. So enough copies to cover b, plus one more, always decide it.', ['O(n + m)', 'O(n + m)'], { a: 'abcd', b: 'dabcda' }, 3, (t, { a, b }) => {
    const need = Math.ceil(b.length / a.length);
    const view = t.chars('copies of a', a.repeat(need + 1)); t.chars('b', b);
    t.say(`b has ${b.length} letters and a has ${a.length}, so fewer than ${need} copies are too short.`);
    for (let k = need; k <= need + 1; k++) {
      const at = a.repeat(k).indexOf(b);
      view.win(0, a.length * k - 1); if (at >= 0) view.keep('ok', ...[...b].map((_, i) => at + i));
      t.let({ copies: k }).say(at >= 0 ? `With ${k} copies b fits, starting at ${at}.` : `${k} copies are ${k === need ? 'long enough, but b is not inside. One more copy.' : 'still not enough. It will never fit.'}`);
      if (at >= 0) return k;
    }
    t.say('A start later than the first copy would only repeat the same tries.');
    return -1;
  }, [[{ a: 'a', b: 'aa' }, 2], [{ a: 'abc', b: 'cabcabca' }, 4], [{ a: 'abc', b: 'x' }, -1]]),
  'z-function': run('z[i] says how many letters from i on repeat the beginning. Remember the rightmost such stretch: inside it, the answer was already computed at the mirrored place.', ['O(n)', 'O(n)'], { s: 'aabxaabxcaab' }, [0, 1, 0, 0, 4, 1, 0, 0, 0, 3, 1, 0], (t, { s }) => {
    const a = t.chars('s', s), z = t.arr<number>('z', [...s].map(() => 0));
    let l = 0, r = 0;
    t.say('The box l–r is the rightmost stretch that equals the beginning.');
    for (let i = 1; i < s.length; i++) {
      let k = i < r ? Math.min(r - i, z.v[i - l]) : 0;
      const known = k;
      while (i + k < s.length && s[k] === s[i + k]) k++;
      if (i + k > r) { l = i; r = i + k; }
      a.win(l, r - 1).at({ i }).hot(i); z.set(i, k); t.say(`${known ? `Inside the box: ${known} known for free. ` : ''}${k ? `${k} letter${k > 1 ? 's' : ''} from here repeat the beginning.` : `"${s[i]}" is not "${s[0]}": 0.`}`);
    }
    return z.v;
  }),
  'kmp-algorithm-or-lps-array': run('After a mismatch, do not start from zero. The lps table knows how much of the pattern is still matched, so the text pointer never moves back.', ['O(n + m)', 'O(m)'], { haystack: 'ababcabab', needle: 'abab' }, [0, 5], (t, { haystack, needle }) => {
    const p = t.chars('pattern', needle), f = lps(t, p, needle), a = t.chars('text', haystack), out: number[] = [];
    let k = 0;
    t.say('Now walk through the text.');
    for (let i = 0; i < haystack.length;) {
      a.win(i - k, i - 1, 'ok').at({ i }); p.at({ k });
      if (haystack[i] === needle[k]) {
        k++; a.ok(i); t.say(`"${haystack[i]}" fits: ${k} matched.`); i++;
        if (k === needle.length) { out.push(i - k); a.win(i - k, i - 1, 'gold'); k = f[k - 1]; t.say(`The whole pattern: a match at ${i - needle.length}. Go on with ${k} letters still matched.`); }
      } else if (k) { a.no(i); t.say(`"${haystack[i]}" does not fit. lps says: ${f[k - 1]} letters are still matched.`); k = f[k - 1]; } else { a.no(i); t.say('Nothing matched and no fit: next letter.'); i++; }
    }
    return out;
  }, [[{ haystack: 'sadbutsad', needle: 'sad' }, [0, 6]], [{ haystack: 'abc', needle: 'x' }, []]]),
  'shortest-palindrome': run('Find the longest palindrome at the start of s; the rest, reversed, goes in front. Glue s + "#" + reversed s: its last lps value is exactly that length.', ['O(n)', 'O(n)'], { s: 'abcd' }, 'dcbabcd', (t, { s }) => {
    const rev = [...s].reverse().join(''), glued = `${s}#${rev}`;
    const a = t.chars('s # reversed s', glued);
    if (!s) { t.say('Nothing to do.'); return ''; }
    const f = lps(t, a, glued), k = f[f.length - 1], out = rev.slice(0, s.length - k) + s;
    a.win(0, k - 1, 'ok'); t.let({ 'palindrome at the start': k, answer: out }).say(`The first ${k} letter${k > 1 ? 's are' : ' is'} already a palindrome. Put the other ${s.length - k} reversed in front.`);
    return out;
  }, [[{ s: 'aacecaaa' }, 'aaacecaaa'], [{ s: '' }, '']]),
  'longest-happy-prefix': run('A beginning that is also the ending. That is the last value of the lps table.', ['O(n)', 'O(n)'], { s: 'ababab' }, 'abab', (t, { s }) => {
    const a = t.chars('s', s), f = lps(t, a, s), k = f[f.length - 1] ?? 0;
    a.win(0, k - 1, 'ok').keep('gold', ...Array.from({ length: k }, (_, i) => s.length - k + i)); t.let({ answer: s.slice(0, k) }).say(k ? `The last value is ${k}: "${s.slice(0, k)}" is the beginning and the ending.` : 'The last value is 0: there is none.');
    return s.slice(0, k);
  }, [[{ s: 'level' }, 'l'], [{ s: 'ab' }, '']]),
};

/* ---- bits ---- */
const bits = (n: number, w = 8) => (n >>> 0).toString(2).padStart(w, '0').slice(-w).split('');
const width = (...n: number[]) => Math.max(4, ...n.map((x) => Math.abs(x).toString(2).length));
const places = (w: number) => Array.from({ length: w }, (_, i) => w - 1 - i);
const bitRow = (t: Trace, name: string, n: number, w: number) => t.arr<string>(name, bits(n, w), { index: places(w) });
const bitQ: Runs = {
  'check-if-the-i-th-bit-is-set-or-not': run('Make a mask with a single 1 at place i (`1 << i`). AND keeps only that place: not zero means the bit is set.', ['O(1)', 'O(1)'], { n: 13, i: 2 }, true, (t, { n, i }) => {
    const w = Math.max(width(n), i + 1), a = bitRow(t, `n = ${n}`, n, w);
    t.say('Places are counted from the right, starting with 0.');
    const m = bitRow(t, `1 << ${i}`, 1 << i, w); m.hot(w - 1 - i); t.say(`Shift a 1 to place ${i}.`);
    const r = bitRow(t, 'n & mask', n & (1 << i), w), yes = (n & (1 << i)) !== 0;
    if (yes) { a.ok(w - 1 - i); r.ok(w - 1 - i); } else { a.no(w - 1 - i); r.no(w - 1 - i); }
    t.say(yes ? 'The result is not 0: the bit is set.' : 'The result is 0: the bit is not set.');
    return yes;
  }, [[{ n: 8, i: 1 }, false]]),
  'check-if-a-number-is-odd-or-not': run('All places except the last are worth an even amount. So only the last bit decides: `n & 1`.', ['O(1)', 'O(1)'], { n: 21 }, true, (t, { n }) => {
    const w = width(n), a = bitRow(t, `n = ${n}`, n, w);
    t.say('16, 8, 4, 2 are even. Only the last place, worth 1, can make a number odd.');
    bitRow(t, '1', 1, w); a.hot(w - 1); t.say('AND with 1 keeps only the last bit.');
    const odd = (n & 1) === 1;
    if (odd) a.ok(w - 1); else a.no(w - 1);
    t.say(odd ? 'It is 1: odd.' : 'It is 0: even.');
    return odd;
  }, [[{ n: 8 }, false]]),
  'check-if-a-number-is-power-of-2-or-not': run('A power of two has exactly one 1. `n & (n - 1)` removes the lowest 1, so nothing may be left.', ['O(1)', 'O(1)'], { n: 16 }, true, (t, { n }) => {
    if (n <= 0) { t.let({ n }).say('Zero and negative numbers are never powers of two.'); return false; }
    const w = width(n);
    bitRow(t, `n = ${n}`, n, w); t.say('How many ones are there?');
    bitRow(t, 'n - 1', n - 1, w); t.say('Taking 1 away turns the lowest 1 into 0 and everything behind it into 1.');
    const r = n & (n - 1);
    bitRow(t, 'n & (n - 1)', r, w); t.say(r ? 'Something is left: there was more than one 1.' : 'Nothing is left: exactly one 1. A power of two.');
    return r === 0;
  }, [[{ n: 6 }, false], [{ n: 1 }, true], [{ n: 0 }, false]]),
  'count-the-number-of-set-bits': run('`n & (n - 1)` removes the lowest 1. Count how often you can do that until nothing is left.', ['O(number of ones)', 'O(1)'], { n: 44 }, 3, (t, { n }) => {
    const w = width(n), a = bitRow(t, 'n', n, w);
    let c = 0;
    t.let({ count: c }).say('Do not look at every place, jump from 1 to 1.');
    while (n) { n &= n - 1; c++; bits(n, w).forEach((b, i) => { if (a.v[i] !== b) a.set(i, b); }); t.let({ count: c }).say(`The lowest 1 is gone. That was number ${c}.`); }
    return c;
  }, [[{ n: 0 }, 0], [{ n: 11 }, 3]]),
  'set-the-rightmost-unset-bit': run('Adding 1 flips the last 0 into 1. `n | (n + 1)` keeps all old ones and adds this new one.', ['O(1)', 'O(1)'], { n: 11 }, 15, (t, { n }) => {
    const w = width(n, n + 1);
    bitRow(t, `n = ${n}`, n, w); t.say('Look for the 0 that is furthest to the right.');
    bitRow(t, 'n + 1', n + 1, w); t.say('Adding 1 carries through the ones at the end and stops at that 0.');
    const r = n | (n + 1);
    if ((n & (n + 1)) === 0) { t.say('All bits are ones already: nothing to set.'); return n; }
    bitRow(t, 'n | (n + 1)', r, w); t.say(`OR brings the lost ones back: ${r}.`);
    return r;
  }, [[{ n: 10 }, 11], [{ n: 7 }, 7]]),
  'swap-two-numbers': run('XOR can be undone: a ^ b ^ b = a. Three XORs swap two numbers without a third variable.', ['O(1)', 'O(1)'], { a: 5, b: 10 }, [10, 5], (t, { a, b }) => {
    const w = width(a, b), A = bitRow(t, 'a', a, w), B = bitRow(t, 'b', b, w);
    const show = (note: string) => { bits(a, w).forEach((x, i) => { if (A.v[i] !== x) A.set(i, x); }); bits(b, w).forEach((x, i) => { if (B.v[i] !== x) B.set(i, x); }); t.let({ a, b }).say(note); };
    show('XOR marks the places where two numbers differ.');
    a ^= b; show('a = a ^ b. Now a holds the difference.');
    b ^= a; show('b = b ^ a. The difference applied to b gives the old a.');
    a ^= b; show('a = a ^ b. The difference applied to the old a gives the old b. Swapped.');
    return [a, b];
  }),
  'minimum-bit-flips-to-convert-number': run('XOR shows a 1 exactly where the two numbers differ. Count these ones.', ['O(number of ones)', 'O(1)'], { start: 10, goal: 7 }, 3, (t, { start, goal }) => {
    const w = width(start, goal);
    bitRow(t, `start = ${start}`, start, w); bitRow(t, `goal = ${goal}`, goal, w); t.say('Each place that differs needs one flip.');
    let x = start ^ goal, c = 0;
    const r = bitRow(t, 'start ^ goal', x, w); t.let({ flips: 0 }).say('The ones are the places to flip.');
    while (x) { x &= x - 1; c++; bits(x, w).forEach((b, i) => { if (r.v[i] !== b) r.set(i, b); }); t.let({ flips: c }).say(`Count one and remove it: ${c}.`); }
    return c;
  }, [[{ start: 3, goal: 4 }, 3]]),
  'single-number-i': run('x ^ x = 0 and x ^ 0 = x. XOR everything: pairs cancel out, the single number stays.', ['O(n)', 'O(1)'], { nums: [4, 1, 2, 1, 2] }, 4, (t, { nums }) => {
    const a = t.arr('nums', nums), w = width(...nums), r = bitRow(t, 'xor in bits', 0, w);
    let x = 0;
    t.let({ xor: 0 }).say('Start with 0.');
    nums.forEach((n, i) => { x ^= n; a.at({ i }).hot(i); bits(x, w).forEach((b, k) => { if (r.v[k] !== b) r.set(k, b); }); t.let({ xor: x }).say(`XOR with ${n} gives ${x}.`); });
    t.say(`All pairs cancelled: ${x} is left.`);
    return x;
  }),
  'single-number-ii': run('Look at one bit place at a time. Three equal numbers give 0 or 3 ones there; the rest after ÷ 3 belongs to the single number.', ['O(32 × n)', 'O(1)'], { nums: [2, 2, 3, 2] }, 3, (t, { nums }) => {
    const w = nums.some((x) => x < 0) ? 32 : width(...nums);
    const g = t.grid('bits', nums.map((x) => bits(x, w)), { rows: nums, cols: places(w) }), out = t.arr<string>('single number', Array(w).fill('0'));
    let ans = 0;
    t.say('Each column is one bit place.');
    for (let p = 0; p < w; p++) {
      const c = w - 1 - p, ones = nums.filter((x) => (x >> p) & 1).length;
      if (ones % 3) { ans |= 1 << p; out.set(c, '1'); } else out.hot(c);
      g.hot(...nums.map((_, r) => [r, c])); t.let({ place: p, ones, 'ones % 3': ones % 3 }).say(`Place ${p}: ${ones} ones, ${ones} % 3 = ${ones % 3}. The single number has a ${ones % 3} here.`);
    }
    return ans;
  }, [[{ nums: [0, 1, 0, 1, 0, 1, 99] }, 99], [{ nums: [-2, -2, 1, -2] }, 1]]),
  'single-number-iii': run('XOR of everything is a ^ b. Any 1 in it is a place where a and b differ: split all numbers by that bit, and each group is the easy single-number question.', ['O(n)', 'O(1)'], { nums: [1, 2, 1, 3, 2, 5] }, [3, 5], (t, { nums }) => {
    const a = t.arr('nums', nums), all = nums.reduce((x, y) => x ^ y, 0), bit = all & -all;
    t.let({ 'xor of all': all }).say(`Pairs cancel. What is left is a ^ b = ${all}.`);
    t.let({ bit }).say(`The lowest 1 of ${all} is worth ${bit}. There a and b are different.`);
    let x = 0, y = 0;
    nums.forEach((n, i) => { const has = (n & bit) !== 0; if (has) x ^= n; else y ^= n; a.at({ i }).keep(has ? 'gold' : 'win', i); t.let({ 'group with bit': x, 'group without': y }).say(`${n} ${has ? 'has' : 'does not have'} this bit.`); });
    return [x, y].sort((p, q) => p - q);
  }, [[{ nums: [-1, 0] }, [-1, 0]]]),
  'divide-two-numbers-without-multiplication-and-division': run('Take away the divisor in big portions: divisor × 1, × 2, × 4, … (each one is a shift). Take the largest portion that fits, again and again.', ['O(log² n)', 'O(1)'], { dividend: 45, divisor: 4 }, 11, (t, { dividend, divisor }) => {
    const minus = (dividend < 0) !== (divisor < 0);
    let left = Math.abs(dividend), q = 0;
    const d = Math.abs(divisor);
    t.let({ left, divisor: d, quotient: q }).say('Work with positive numbers and add the sign at the end.');
    while (left >= d) {
      let k = 0;
      while (d * 2 ** (k + 1) <= left) k++;
      left -= d * 2 ** k; q += 2 ** k;
      t.let({ left, quotient: q }).say(`The largest portion that fits is ${d} << ${k} = ${d * 2 ** k}. That is ${2 ** k} times the divisor. ${left} is left.`);
    }
    const r = Math.min(minus ? -q : q, 2147483647) || 0;
    t.let({ answer: r }).say(`${left} is smaller than ${d}: finished.`);
    return r;
  }, [[{ dividend: 7, divisor: -3 }, -2], [{ dividend: -2147483648, divisor: -1 }, 2147483647]]),
  'power-set-bit-manipulation': run('A subset is a yes or no for each element: that is a binary number. So count from 0 to 2ⁿ - 1 and read the bits.', ['O(n × 2ⁿ)', 'O(1) besides the answer'], { nums: [1, 2, 3] }, [[], [1], [2], [1, 2], [3], [1, 3], [2, 3], [1, 2, 3]], (t, { nums }) => {
    const a = t.arr('nums', nums), out = t.text('subsets'), res: number[][] = [], n = nums.length;
    t.let({ mask: '0'.repeat(n) }).say(`${n} elements give 2^${n} = ${2 ** n} subsets.`);
    for (let m = 0; m < 1 << n; m++) {
      const s = nums.filter((_, i) => (m >> i) & 1);
      a.win(0, -1).keep('ok', ...nums.map((_, i) => i).filter((i) => (m >> i) & 1));
      res.push(s); out.push(`{ ${s.join(', ')} }`); t.let({ number: m, mask: bits(m, n).join('') }).say(`${m} is ${bits(m, n).join('')} in binary. The last bit stands for the first element.`);
    }
    return res;
  }),
  'xor-of-numbers-in-a-given-range': run('The XOR of 1 to n repeats every 4 steps: n, 1, n + 1, 0. XOR up to r, combined with XOR up to l - 1, leaves just l to r.', ['O(1)', 'O(1)'], { l: 3, r: 9 }, 2, (t, { l, r }) => {
    const up = (n: number) => [n, 1, n + 1, 0][n % 4];
    const a = t.arr('xor of 1 to n', Array.from({ length: Math.min(r, 16) + 1 }, (_, i) => up(i)));
    t.say('Look at the pattern: n % 4 decides. 0 → n, 1 → 1, 2 → n + 1, 3 → 0.');
    a.hot(r); t.let({ 'up to r': up(r) }).say(`Up to ${r}: ${r} % 4 = ${r % 4}, so ${up(r)}.`);
    a.hot(l - 1); t.let({ 'up to l - 1': up(l - 1) }).say(`Up to ${l - 1}: ${(l - 1) % 4 === 0 ? l - 1 : up(l - 1)}.`);
    const x = up(r) ^ up(l - 1);
    t.let({ answer: x }).say(`${up(r)} ^ ${up(l - 1)} = ${x}. The numbers 1 to ${l - 1} cancelled out.`);
    return x;
  }, [[{ l: 3, r: 5 }, 2], [{ l: 1, r: 3 }, 0]]),
  'counting-bits': run('i has the same bits as i >> 1, plus its last bit. So each answer comes from a smaller one that is already known.', ['O(n)', 'O(1) besides the answer'], { n: 8 }, [0, 1, 1, 2, 1, 2, 2, 3, 1], (t, { n }) => {
    const a = t.arr<number>('ones', [0]);
    t.say('0 has no ones.');
    for (let i = 1; i <= n; i++) { a.push(a.v[i >> 1] + (i & 1)); a.ok(i >> 1).at({ i, half: i >> 1 }); t.say(`${i} is ${i.toString(2)}: cut the last bit off and you have ${i >> 1}, with ${a.v[i >> 1]}. The last bit adds ${i & 1}.`); }
    return a.v;
  }),
};

/* ---- primes ---- */
const primes: Runs = {
  'print-all-primes-till-n': run('The sieve: take the next number that is not crossed out, it is prime. Cross out all its multiples.', ['O(n log log n)', 'O(n)'], { n: 20 }, [2, 3, 5, 7, 11, 13, 17, 19], (t, { n }) => {
    const a = t.arr<number>('numbers', Array.from({ length: Math.max(0, n - 1) }, (_, i) => i + 2)), out = new Set<number>(), res: number[] = [];
    t.say(`All numbers from 2 to ${n}.`);
    for (let p = 2; p <= n; p++) {
      if (out.has(p)) continue;
      res.push(p); a.keep('ok', p - 2);
      const hit: number[] = [];
      for (let m = p * p; m <= n; m += p) if (!out.has(m)) { out.add(m); hit.push(m - 2); }
      a.keep('dim', ...hit).no(...hit).ok(p - 2); t.let({ primes: res.length }).say(`${p} is not crossed out: prime.${hit.length ? ' Cross out its multiples.' : ' Its multiples are already gone or too large.'}`);
    }
    return res;
  }),
  'prime-factorisation-of-a-number': run('The smallest divisor of a number is always prime. Divide by it as often as possible, then go on. Stop at √n: what is left is prime itself.', ['O(√n)', 'O(1)'], { n: 780 }, [2, 2, 3, 5, 13], (t, { n }) => {
    const out = t.arr<number>('factors', []);
    t.let({ n, divisor: 2 }).say('Start with the smallest prime.');
    for (let d = 2; d * d <= n;) {
      if (n % d) { d++; t.let({ divisor: d }).say(d * d <= n ? `It does not divide ${n}. Try ${d}.` : `${d} × ${d} is more than ${n}: stop.`); continue; }
      n /= d; out.push(d); t.let({ n }).say(`Divide by ${d}: ${n} is left.`);
    }
    if (n > 1) { out.push(n); t.let({ n: 1 }).say(`${n} has no divisor up to its root, so it is prime.`); }
    return out.v;
  }, [[{ n: 12246 }, [2, 3, 13, 157]], [{ n: 7 }, [7]]]),
  'count-primes-in-range-l-to-r': run('Sieve once, then make a running count of primes. Every question "how many between l and r?" is one subtraction.', ['O(n log log n), then O(1) per question', 'O(n)'], { queries: [[2, 5], [4, 7], [8, 15]] }, [3, 2, 2], (t, { queries }) => {
    const n = Math.max(...queries.map((q) => q[1])), prime = Array(n + 1).fill(1), out = t.arr<number>('answers', []);
    prime[0] = 0; if (n) prime[1] = 0;
    for (let p = 2; p * p <= n; p++) if (prime[p]) for (let m = p * p; m <= n; m += p) prime[m] = 0;
    const a = t.arr<number>('prime?', prime), c = t.arr<number>('primes up to here', prime.map(() => 0));
    t.say('The sieve has marked every prime with 1.');
    let s = 0;
    prime.forEach((x, i) => { s += x; c.v[i] = s; });
    t.say('Add them up from the left: now each place knows how many primes come before it.');
    for (const [l, r] of queries) { a.win(l, r); c.hot(r, ...(l ? [l - 1] : [])); out.push(c.v[r] - (l ? c.v[l - 1] : 0)); t.say(`${l} to ${r}: ${c.v[r]} - ${l ? c.v[l - 1] : 0} = ${out.v[out.v.length - 1]}.`); }
    return out.v;
  }),
};

export default { ...strings, ...matching, ...bitQ, ...primes } satisfies Runs;
