import type { FileSymbols } from './types';

/** A problem found in the code being edited. line is 1-based; `elsewhere` lists other files it breaks. */
export interface Problem {
  line: number | null;
  message: string;
  elsewhere?: { id: string; path: string; lines: number[] }[];
}

const NO_BRACKETS = /\.(md|markdown|txt|ya?ml|properties|env|gitignore|csv|toml|lock)$/i;

/**
 * Quick checks that run on every keystroke. They are not a compiler: they catch unbalanced brackets, broken JSON
 * and exported names that other files still use, which covers most "I broke it" moments while studying.
 */
export function checkCode(path: string, code: string, symbols?: FileSymbols): Problem[] {
  const problems: Problem[] = [];
  if (/\.json$/i.test(path)) {
    try {
      JSON.parse(code);
    } catch (e) {
      const m = /position (\d+)/.exec((e as Error).message);
      problems.push({ line: m ? lineAt(code, Number(m[1])) : null, message: `This JSON no longer parses: ${(e as Error).message}` });
    }
  } else if (!NO_BRACKETS.test(path) && !/\.html?$/i.test(path)) {
    problems.push(...brackets(code, /\.(py|sql)$/i.test(path)));
  }
  if (symbols) problems.push(...missingExports(path, code, symbols));
  return problems;
}

function lineAt(code: string, index: number) {
  return code.slice(0, index).split('\n').length;
}

const PAIRS: Record<string, string> = { ')': '(', ']': '[', '}': '{' };

/** Walks the code skipping strings and comments, and reports the first bracket that has no partner. */
function brackets(code: string, hashComments: boolean): Problem[] {
  const stack: { ch: string; line: number }[] = [];
  let line = 1;
  for (let i = 0; i < code.length; i++) {
    const c = code[i]!;
    const next = code[i + 1];
    if (c === '\n') { line++; continue; }
    if (c === '/' && next === '/' && !hashComments) { while (i < code.length && code[i] !== '\n') i++; i--; continue; }
    if (c === '-' && next === '-' && hashComments) { while (i < code.length && code[i] !== '\n') i++; i--; continue; }
    if (c === '#' && hashComments) { while (i < code.length && code[i] !== '\n') i++; i--; continue; }
    if (c === '/' && next === '*') {
      i += 2;
      while (i < code.length && !(code[i] === '*' && code[i + 1] === '/')) { if (code[i] === '\n') line++; i++; }
      i++;
      continue;
    }
    // An apostrophe inside a word (JSX text like "Don't") is not a string, except Python's f'' r'' b'' prefixes.
    const prev = code[i - 1] ?? '';
    if (c === "'" && /[A-Za-z0-9]/.test(prev) && !(hashComments && /[frbuFRBU]/.test(prev) && !/[A-Za-z0-9]/.test(code[i - 2] ?? ''))) continue;
    if ((c === '"' || c === "'") && next === c && code[i + 2] === c) {
      // Python docstrings and Java text blocks (three quotes) may span lines.
      const start = line;
      const end = code.indexOf(c.repeat(3), i + 3);
      if (end < 0) return [{ line: start, message: 'A triple-quoted string that starts here is never closed.' }];
      line += code.slice(i, end).split('\n').length - 1;
      i = end + 2;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      const start = line;
      i++;
      while (i < code.length && code[i] !== c) {
        if (code[i] === '\\') i++;
        else if (code[i] === '\n') {
          if (c !== '`') return [{ line: start, message: 'A string that starts on this line is never closed. Add the missing quote.' }];
          line++;
        }
        i++;
      }
      if (i >= code.length) return [{ line: start, message: `A ${c === '`' ? 'template string' : 'string'} that starts here is never closed.` }];
      continue;
    }
    if (c === '(' || c === '[' || c === '{') stack.push({ ch: c, line });
    else if (c in PAIRS) {
      const top = stack.pop();
      if (!top) return [{ line, message: `There is an extra "${c}" here with nothing to close.` }];
      if (top.ch !== PAIRS[c]) return [{ line, message: `"${c}" closes the "${top.ch}" opened on line ${top.line}, which needs "${closer(top.ch)}".` }];
    }
  }
  const open = stack.pop();
  return open ? [{ line: open.line, message: `The "${open.ch}" opened here is never closed with "${closer(open.ch)}".` }] : [];
}

const closer = (ch: string) => ({ '(': ')', '[': ']', '{': '}' })[ch] ?? '?';

/** Names this file used to export that other files still use, but that the edited code no longer defines. */
function missingExports(path: string, code: string, symbols: FileSymbols): Problem[] {
  const java = /\.(java|kt)$/i.test(path);
  return symbols.exports
    .filter((e) => e.usedIn.length > 0)
    .filter((e) => {
      const n = e.name.replace(/[$]/g, '\\$');
      const defined = java
        ? new RegExp(e.kind === 'method' ? `\\b${n}\\s*\\(` : `\\b(class|interface|enum|record)\\s+${n}\\b`).test(code)
        : new RegExp(`export\\s+(default\\s+)?(declare\\s+)?(async\\s+)?(function\\*?|class|const|let|var|interface|type|enum|abstract\\s+class)\\s+${n}\\b`).test(code)
          || new RegExp(`export\\s*\\{[^}]*\\b${n}\\b[^}]*\\}`).test(code);
      return !defined;
    })
    .map((e) => ({
      line: e.line,
      message: `${e.name} is no longer ${java ? 'defined' : 'exported'} here, but ${e.usedIn.length} other file${e.usedIn.length === 1 ? ' uses' : 's use'} it. They would fail to ${java ? 'compile' : 'build'}.`,
      elsewhere: e.usedIn,
    }));
}
