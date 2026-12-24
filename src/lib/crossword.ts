// Crosswords: lays the words out so they cross, and keeps track of what has been filled in.
import type { Level } from '../hub/types';
import { CROSSWORD_THEMES, CROSSWORD_WORDS, type CrosswordWord } from '../data/hub/crosswords';
import { pick, shuffle } from './random';
import { itemKey } from './seen';

export interface CrosswordLevel {
  words: number;
  minLen: number;
  maxLen: number;
  clue: 'easy' | 'hard';
  /** Every word comes from one theme, and the theme is shown. */
  themed: boolean;
  firstLetters: boolean;
  wordBank: boolean;
  /** Says right away when a word is right or not. Otherwise the patient taps Check. */
  checksItself: boolean;
}

export const CROSSWORD_LEVELS: Record<Level, CrosswordLevel> = {
  1: { words: 4, minLen: 3, maxLen: 5, clue: 'easy', themed: true, firstLetters: true, wordBank: true, checksItself: true },
  2: { words: 6, minLen: 3, maxLen: 7, clue: 'easy', themed: true, firstLetters: true, wordBank: false, checksItself: true },
  3: { words: 8, minLen: 3, maxLen: 8, clue: 'hard', themed: true, firstLetters: false, wordBank: false, checksItself: false },
  4: { words: 10, minLen: 4, maxLen: 9, clue: 'hard', themed: false, firstLetters: false, wordBank: false, checksItself: false },
};

/** Ten boxes across still leaves each box big enough to tap on a phone. */
export const MAX_COLS = 10;
export const MAX_ROWS = 11;

export type Dir = 'across' | 'down';

export interface Placed {
  entry: CrosswordWord;
  row: number;
  col: number;
  dir: Dir;
  num: number;
}

export interface Crossword {
  level: Level;
  /** Theme id, or null for a mixed puzzle. */
  theme: string | null;
  rows: number;
  cols: number;
  words: Placed[];
}

/** The words that can be used at a level, in one theme or all of them. */
export function wordsFor(level: Level, theme?: string | null): CrosswordWord[] {
  const { minLen, maxLen } = CROSSWORD_LEVELS[level];
  return CROSSWORD_WORDS.filter((w) => w.word.length >= minLen && w.word.length <= maxLen && (!theme || w.theme === theme));
}

export const cellKey = (row: number, col: number) => `${row},${col}`;

export function cellsOf(p: Pick<Placed, 'entry' | 'row' | 'col' | 'dir'>): string[] {
  return [...p.entry.word].map((_, i) => (p.dir === 'across' ? cellKey(p.row, p.col + i) : cellKey(p.row + i, p.col)));
}

type Spot = Omit<Placed, 'num'>;

/** How many words this spot crosses, or 0 if it doesn't fit there. */
function crossings(grid: Map<string, string>, { entry, row, col, dir }: Spot): number {
  const [dr, dc] = dir === 'across' ? [0, 1] : [1, 0];
  const at = (r: number, c: number) => grid.get(cellKey(r, c));
  const n = entry.word.length;
  if (at(row - dr, col - dc) || at(row + dr * n, col + dc * n)) return 0;
  let crossed = 0;
  for (let i = 0; i < n; i++) {
    const r = row + dr * i;
    const c = col + dc * i;
    const here = at(r, c);
    if (here) {
      if (here !== entry.word[i]) return 0;
      // Two filled boxes in a row belong to a word going the same way (EAR inside HEART).
      if (i > 0 && at(r - dr, c - dc)) return 0;
      crossed++;
    } else if (at(r + dc, c + dr) || at(r - dc, c - dr)) return 0; // would touch another word side by side
  }
  return crossed;
}

function layOut(order: CrosswordWord[], want: number): Spot[] {
  const grid = new Map<string, string>();
  const placed: Spot[] = [];
  let box = { r0: 0, r1: 0, c0: 0, c1: 0 };
  const grow = (s: Spot) => {
    const len = s.entry.word.length - 1;
    return {
      r0: Math.min(box.r0, s.row),
      r1: Math.max(box.r1, s.row + (s.dir === 'down' ? len : 0)),
      c0: Math.min(box.c0, s.col),
      c1: Math.max(box.c1, s.col + (s.dir === 'across' ? len : 0)),
    };
  };
  const put = (s: Spot) => {
    box = grow(s);
    cellsOf(s).forEach((k, i) => grid.set(k, s.entry.word[i]));
    placed.push(s);
  };
  put({ entry: order[0], row: 0, col: 0, dir: 'across' });

  let waiting = order.slice(1);
  let added = true;
  // A word that doesn't cross anything yet may fit once more words are down.
  while (added && placed.length < want) {
    added = false;
    for (const entry of waiting) {
      if (placed.length >= want) break;
      let best: Spot | null = null;
      let bestScore = -Infinity;
      for (const [key, ch] of grid) {
        const [r, c] = key.split(',').map(Number);
        for (let i = 0; i < entry.word.length; i++) {
          if (entry.word[i] !== ch) continue;
          for (const dir of ['across', 'down'] as Dir[]) {
            const spot: Spot = { entry, dir, row: dir === 'down' ? r - i : r, col: dir === 'across' ? c - i : c };
            const b = grow(spot);
            const h = b.r1 - b.r0 + 1;
            const w = b.c1 - b.c0 + 1;
            if (h > MAX_ROWS || w > MAX_COLS) continue;
            const x = crossings(grid, spot);
            if (!x) continue;
            const score = x * 12 - h * w * 0.2 - Math.abs(h - w) + Math.random();
            if (score > bestScore) [best, bestScore] = [spot, score];
          }
        }
      }
      if (best) {
        put(best);
        added = true;
      }
    }
    waiting = waiting.filter((e) => !placed.some((p) => p.entry === e));
  }
  return placed;
}

/** Number the words the usual way: left to right, top to bottom. */
function finish(spots: Spot[], level: Level, theme: string | null): Crossword {
  const r0 = Math.min(...spots.map((s) => s.row));
  const c0 = Math.min(...spots.map((s) => s.col));
  const moved = spots.map((s) => ({ ...s, row: s.row - r0, col: s.col - c0 }));
  const starts = [...new Set(moved.map((s) => s.row * 100 + s.col))].sort((a, b) => a - b);
  const words = moved
    .map((s) => ({ ...s, num: starts.indexOf(s.row * 100 + s.col) + 1 }))
    .sort((a, b) => (a.dir === b.dir ? a.num - b.num : a.dir === 'across' ? -1 : 1));
  const all = words.flatMap(cellsOf).map((k) => k.split(',').map(Number));
  return { level, theme, words, rows: Math.max(...all.map(([r]) => r)) + 1, cols: Math.max(...all.map(([, c]) => c)) + 1 };
}

/**
 * Make a puzzle. Words this patient hasn't had come first, then the ones from longest ago.
 * Tries many layouts and keeps the one with the most words, then the most new words.
 */
export function makeCrossword(level: Level, themeId?: string | null, seen: Record<string, number> = {}): Crossword {
  const cfg = CROSSWORD_LEVELS[level];
  const theme = cfg.themed ? (themeId ?? pick(CROSSWORD_THEMES).id) : null;
  const pool = wordsFor(level, theme);
  const isNew = (w: CrosswordWord) => !(itemKey(w) in seen);
  let best: Spot[] = [];
  let bestScore = -Infinity;
  for (let t = 0; t < 100; t++) {
    const fresh = shuffle(pool.filter(isNew));
    // Oldest first, but later tries loosen the order so a full puzzle can always be found.
    const used = pool
      .filter((w) => !isNew(w))
      .sort((a, b) => seen[itemKey(a)] - seen[itemKey(b)])
      .map((w, i) => ({ w, rank: i + Math.random() * (t / 6) }))
      .sort((a, b) => a.rank - b.rank)
      .map((x) => x.w);
    // Start from a long word among the first ones, so the others have more letters to cross.
    const order = [...fresh, ...used];
    const lead = order.slice(0, cfg.words).sort((a, b) => b.word.length - a.word.length)[0];
    const spots = layOut([lead, ...order.filter((w) => w !== lead)], cfg.words);
    const letters = spots.reduce((n, s) => n + s.entry.word.length, 0);
    const shared = letters - new Set(spots.flatMap(cellsOf)).size;
    const score = spots.length * 1000 + spots.filter((s) => isNew(s.entry)).length * 50 + shared;
    if (score > bestScore) [best, bestScore] = [spots, score];
  }
  return finish(best, level, theme);
}

/* ---------- Playing ---------- */

export interface CrosswordState {
  /** What is in each box, and which word was being worked on when it was typed. */
  letters: Record<string, { ch: string; by: number }>;
  /** Boxes that can't be changed: given letters and words marked right. */
  locked: Record<string, true>;
  /** Boxes shown in red. */
  wrong: string[];
  /** The word being worked on, and the box in it. */
  word: number;
  at: number;
  /** For each word: times it was wrong, letters given, easier clue asked for, word shown. */
  tries: number[];
  hints: number[];
  easier: boolean[];
  shown: boolean[];
  /** Words filled in right, in the order they were finished. */
  solved: number[];
  message: { kind: 'good' | 'bad' | 'info'; text: string } | null;
}

export type CrosswordAction =
  | { type: 'word'; word: number }
  | { type: 'cell'; key: string }
  | { type: 'letter'; ch: string }
  | { type: 'erase' }
  | { type: 'bank'; text: string }
  | { type: 'hint' }
  | { type: 'easier' }
  | { type: 'show' }
  | { type: 'check' }
  | { type: 'next' };

export function solutionOf(p: Crossword): Record<string, string> {
  const out: Record<string, string> = {};
  for (const w of p.words) cellsOf(w).forEach((k, i) => (out[k] = w.entry.word[i]));
  return out;
}

const firstOpen = (cells: string[], s: Pick<CrosswordState, 'letters' | 'locked'>) => {
  const empty = cells.findIndex((k) => !s.letters[k]);
  if (empty >= 0) return empty;
  return Math.max(0, cells.findIndex((k) => !s.locked[k]));
};

export function startCrossword(p: Crossword): CrosswordState {
  const letters: CrosswordState['letters'] = {};
  const locked: CrosswordState['locked'] = {};
  if (CROSSWORD_LEVELS[p.level].firstLetters)
    for (const w of p.words) {
      const k = cellsOf(w)[0];
      letters[k] = { ch: w.entry.word[0], by: -1 };
      locked[k] = true;
    }
  const zero = p.words.map(() => 0);
  const no = p.words.map(() => false);
  return { letters, locked, wrong: [], word: 0, at: firstOpen(cellsOf(p.words[0]), { letters, locked }), tries: zero, hints: zero, easier: no, shown: no, solved: [], message: null };
}

const bump = (list: number[], i: number) => list.map((n, j) => (j === i ? n + 1 : n));
const turnOn = (list: boolean[], i: number) => list.map((b, j) => (j === i ? true : b));

/** After letters change: note finished words, and at levels 1–2 say if a full word is right. */
function settle(p: Crossword, s: CrosswordState, touched: boolean): CrosswordState {
  const answer = solutionOf(p);
  const auto = CROSSWORD_LEVELS[p.level].checksItself;
  const right = (w: Placed) => cellsOf(w).every((k) => s.letters[k]?.ch === answer[k]);
  const newly = p.words.flatMap((w, i) => (!s.solved.includes(i) && right(w) ? [i] : []));
  let next: CrosswordState = { ...s, solved: [...s.solved, ...newly] };
  const everything = Object.keys(answer);
  const allRight = everything.every((k) => next.letters[k]?.ch === answer[k]);

  if (auto || allRight) {
    const locked = { ...next.locked };
    for (const i of allRight ? p.words.keys() : newly) for (const k of cellsOf(p.words[i])) locked[k] = true;
    next = { ...next, locked };
  }
  if (allRight) return { ...next, wrong: [], message: null };

  const cells = cellsOf(p.words[s.word]);
  const full = cells.every((k) => next.letters[k]);
  if (auto && newly.includes(s.word)) return { ...next, message: { kind: 'good', text: `Yes! ${p.words[s.word].entry.word} is right.` } };
  if (auto && touched && full && !right(p.words[s.word])) {
    const wrong = cells.filter((k) => next.letters[k].ch !== answer[k]);
    return {
      ...next,
      // A wrong letter left by a crossing word isn't a miss for this one.
      tries: wrong.some((k) => next.letters[k].by === s.word) ? bump(next.tries, s.word) : next.tries,
      wrong,
      message: { kind: 'bad', text: 'Not quite. The letters in red aren’t right yet.' },
    };
  }
  if (!auto && everything.every((k) => next.letters[k])) return { ...next, message: { kind: 'info', text: 'Every box is full, but something isn’t right yet. Tap “Check my letters”.' } };
  return next;
}

export function playCrossword(p: Crossword, s: CrosswordState, a: CrosswordAction): CrosswordState {
  const answer = solutionOf(p);
  const cells = cellsOf(p.words[s.word]);
  const goTo = (word: number, at?: number): CrosswordState => ({ ...s, word, at: at ?? firstOpen(cellsOf(p.words[word]), s), message: null });

  switch (a.type) {
    case 'word':
      return goTo(a.word);
    case 'cell': {
      const here = p.words.flatMap((w, i) => (cellsOf(w).includes(a.key) ? [i] : []));
      if (!here.length) return s;
      // Tapping the same box again switches between its across and down words.
      const same = cells[s.at] === a.key;
      const stay = here.includes(s.word) && !same;
      const word = stay ? s.word : (here.find((i) => i !== s.word) ?? here[0]);
      return goTo(word, cellsOf(p.words[word]).indexOf(a.key));
    }
    case 'next': {
      const n = p.words.length;
      for (let i = 1; i <= n; i++) {
        const w = (s.word + i) % n;
        // Skipping only words known to be right, so nothing is given away at levels 3–4.
        if (!cellsOf(p.words[w]).every((k) => s.locked[k])) return goTo(w);
      }
      return s;
    }
    case 'letter': {
      const ch = a.ch.toUpperCase();
      if (!/^[A-Z]$/.test(ch)) return s;
      // A given letter is skipped. Typing that same letter just moves on.
      let at = s.at;
      if (s.locked[cells[at]]) {
        if (s.letters[cells[at]].ch === ch) return { ...s, at: Math.min(at + 1, cells.length - 1), message: null };
        while (at < cells.length && s.locked[cells[at]]) at++;
        if (at >= cells.length) return s;
      }
      const key = cells[at];
      const letters = { ...s.letters, [key]: { ch, by: s.word } };
      let to = at + 1;
      while (to < cells.length && s.locked[cells[to]]) to++;
      return settle(p, { ...s, letters, at: to < cells.length ? to : at, wrong: s.wrong.filter((k) => k !== key), message: null }, true);
    }
    case 'erase': {
      let at = s.at;
      if (!s.letters[cells[at]] || s.locked[cells[at]]) {
        let back = at - 1;
        while (back >= 0 && s.locked[cells[back]]) back--;
        if (back < 0) return s;
        at = back;
      }
      const letters = { ...s.letters };
      delete letters[cells[at]];
      return { ...s, letters, at, wrong: s.wrong.filter((k) => k !== cells[at]), message: null };
    }
    case 'bank': {
      if (cells.every((k) => s.locked[k])) return { ...s, message: { kind: 'info', text: 'That word is done. Pick another clue first.' } };
      if (a.text.length !== cells.length)
        return { ...s, message: { kind: 'info', text: `${a.text} has ${a.text.length} letters. This word has ${cells.length} boxes.` } };
      const clash = cells.findIndex((k, i) => s.locked[k] && s.letters[k].ch !== a.text[i]);
      if (clash >= 0)
        return {
          ...s,
          tries: bump(s.tries, s.word),
          message: { kind: 'bad', text: `${a.text} doesn’t fit. Letter ${clash + 1} has to be ${s.letters[cells[clash]].ch}.` },
        };
      const letters = { ...s.letters };
      cells.forEach((k, i) => {
        if (!s.locked[k]) letters[k] = { ch: a.text[i], by: s.word };
      });
      return settle(p, { ...s, letters, at: cells.length - 1, wrong: [], message: null }, true);
    }
    case 'hint': {
      const i = cells.findIndex((k) => s.letters[k]?.ch !== answer[k]);
      if (i < 0) return { ...s, message: { kind: 'info', text: 'Every letter in this word is right.' } };
      const key = cells[i];
      const next = {
        ...s,
        letters: { ...s.letters, [key]: { ch: answer[key], by: s.word } },
        locked: { ...s.locked, [key]: true as const },
        wrong: s.wrong.filter((k) => k !== key),
        hints: bump(s.hints, s.word),
        message: null,
      };
      return settle(p, { ...next, at: firstOpen(cells, next) }, false);
    }
    case 'easier':
      return { ...s, easier: turnOn(s.easier, s.word), message: null };
    case 'show': {
      const letters = { ...s.letters };
      const locked = { ...s.locked };
      for (const k of cells) {
        letters[k] = { ch: answer[k], by: s.word };
        locked[k] = true;
      }
      const next = settle(p, { ...s, letters, locked, shown: turnOn(s.shown, s.word), wrong: s.wrong.filter((k) => !cells.includes(k)), message: null }, false);
      return { ...next, message: { kind: 'info', text: `The word is ${p.words[s.word].entry.word}.` } };
    }
    case 'check': {
      const wrong = Object.keys(answer).filter((k) => s.letters[k] && s.letters[k].ch !== answer[k]);
      const filled = Object.keys(s.letters).length;
      // A miss counts against the word being worked on when the letter was typed, not the one it crosses.
      const missed = new Set(wrong.map((k) => s.letters[k].by));
      const locked = { ...s.locked };
      for (const i of s.solved) for (const k of cellsOf(p.words[i])) if (s.letters[k]?.ch === answer[k]) locked[k] = true;
      return {
        ...s,
        wrong,
        locked,
        tries: s.tries.map((n, i) => n + (missed.has(i) ? 1 : 0)),
        message: wrong.length
          ? { kind: 'bad', text: `${wrong.length === 1 ? 'The letter in red isn’t' : `The ${wrong.length} letters in red aren’t`} right yet.` }
          : { kind: filled ? 'good' : 'info', text: filled ? 'So far, so good. Keep going.' : 'Fill in some letters first.' },
      };
    }
  }
}

export const isDone = (p: Crossword, s: CrosswordState) => s.solved.length === p.words.length && Object.entries(solutionOf(p)).every(([k, ch]) => s.letters[k]?.ch === ch);

/** No letters given, no easier clue, not shown, and right the first time. */
export const onOwn = (s: CrosswordState, w: number) => !s.shown[w] && !s.easier[w] && s.hints[w] === 0 && s.tries[w] === 0;
