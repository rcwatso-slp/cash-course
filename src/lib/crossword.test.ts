import { describe, expect, it } from 'vitest';
import { CROSSWORD_THEMES, CROSSWORD_WORDS } from '../data/hub/crosswords';
import type { Level } from '../hub/types';
import {
  cellsOf, CROSSWORD_LEVELS, isDone, makeCrossword, MAX_COLS, MAX_ROWS, onOwn, playCrossword, solutionOf, startCrossword, wordsFor, type Crossword, type CrosswordAction,
} from './crossword';

const LEVELS: Level[] = [1, 2, 3, 4];
const play = (p: Crossword, acts: CrosswordAction[], from = startCrossword(p)) => acts.reduce((s, a) => playCrossword(p, s, a), from);
const type = (text: string): CrosswordAction[] => [...text].map((ch) => ({ type: 'letter', ch }));

describe('crossword words', () => {
  it('has each word once, in capitals, with two different clues', () => {
    expect(new Set(CROSSWORD_WORDS.map((w) => w.word)).size).toBe(CROSSWORD_WORDS.length);
    for (const w of CROSSWORD_WORDS) {
      expect(w.word).toMatch(/^[A-Z]{3,9}$/);
      expect(w.easy.length, w.word).toBeGreaterThan(5);
      expect(w.hard.length, w.word).toBeGreaterThan(3);
      expect(w.easy).not.toBe(w.hard);
    }
  });

  it('never gives the answer away in its own clue', () => {
    for (const w of CROSSWORD_WORDS)
      for (const clue of [w.easy, w.hard]) {
        const words = clue.toUpperCase().split(/[^A-Z]+/);
        const stem = w.word.replace(/S$/, '');
        expect(words.some((x) => x === w.word || x === stem || x === `${w.word}S`), `${w.word}: ${clue}`).toBe(false);
      }
  });

  it('has enough words in every theme for at least two new puzzles', () => {
    for (const l of [1, 2, 3] as Level[]) for (const t of CROSSWORD_THEMES) expect(wordsFor(l, t.id).length, `${t.id} L${l}`).toBeGreaterThanOrEqual(CROSSWORD_LEVELS[l].words * 2);
  });
});

describe('crossword layout', () => {
  it('always makes a full, connected puzzle with no accidental words', () => {
    for (const level of LEVELS)
      for (const theme of level === 4 ? [null] : CROSSWORD_THEMES.map((t) => t.id)) {
        // Every word already used is the hardest case.
        for (const seen of [{}, Object.fromEntries(CROSSWORD_WORDS.map((w, i) => [w.word, i]))]) {
          const p = makeCrossword(level, theme, seen);
          expect(p.words.length, `${theme} L${level}`).toBe(CROSSWORD_LEVELS[level].words);
          expect(p.cols).toBeLessThanOrEqual(MAX_COLS);
          expect(p.rows).toBeLessThanOrEqual(MAX_ROWS);
          if (theme) expect(p.words.every((w) => w.entry.theme === theme)).toBe(true);
          const sol = solutionOf(p);
          for (const w of p.words) expect(cellsOf(w).map((k) => sol[k]).join('')).toBe(w.entry.word);
          // Reading every row and column gives back exactly the placed words.
          const runs: string[] = [];
          const read = (n: number, m: number, key: (i: number, j: number) => string) => {
            for (let i = 0; i < n; i++) {
              const line = Array.from({ length: m }, (_, j) => sol[key(i, j)] ?? ' ').join('');
              runs.push(...line.split(/ +/).filter((r) => r.length > 1));
            }
          };
          read(p.rows, p.cols, (r, c) => `${r},${c}`);
          read(p.cols, p.rows, (c, r) => `${r},${c}`);
          expect(runs.sort()).toEqual(p.words.map((w) => w.entry.word).sort());
          // Connected: from the first word, crossings reach every word.
          const reached = new Set([0]);
          for (let grew = true; grew; ) {
            grew = false;
            p.words.forEach((w, i) => {
              if (!reached.has(i) && [...reached].some((j) => cellsOf(p.words[j]).some((k) => cellsOf(w).includes(k)))) {
                reached.add(i);
                grew = true;
              }
            });
          }
          expect(reached.size).toBe(p.words.length);
        }
      }
  });

  it('uses words this patient has not had first', () => {
    const seen: Record<string, number> = {};
    for (const n of [1, 2]) {
      const p = makeCrossword(2, 'house', seen);
      expect(p.words.every((w) => !(w.entry.word in seen))).toBe(true);
      p.words.forEach((w) => (seen[w.entry.word] = n));
    }
  });
});

describe('playing a crossword', () => {
  it('can be solved by typing each word, all on their own', () => {
    for (const level of LEVELS) {
      const p = makeCrossword(level);
      let s = startCrossword(p);
      p.words.forEach((w, i) => {
        const cells = cellsOf(w);
        s = playCrossword(p, s, { type: 'word', word: i });
        // Fill the open boxes one at a time.
        cells.forEach((k, j) => {
          if (s.letters[k]?.ch !== w.entry.word[j]) s = play(p, [{ type: 'letter', ch: w.entry.word[j] }], { ...s, word: i, at: j });
        });
      });
      expect(isDone(p, s)).toBe(true);
      expect(p.words.every((_, i) => onOwn(s, i))).toBe(true);
    }
  });

  it('lets the patient type the whole word when the first letter is given', () => {
    const p = makeCrossword(2);
    const s = play(p, [{ type: 'word', word: 0 }, { type: 'cell', key: cellsOf(p.words[0])[0] }]);
    const w = s.word;
    const fresh = { ...startCrossword(p), word: w, at: 0 };
    // Only checks words whose other boxes are all open.
    if (cellsOf(p.words[w]).slice(1).every((k) => !fresh.locked[k])) expect(play(p, type(p.words[w].entry.word), fresh).solved).toContain(w);
  });

  it('marks wrong letters and counts the miss, and a letter hint is not on their own', () => {
    const p = makeCrossword(1);
    const open = cellsOf(p.words[0]).filter((k) => !startCrossword(p).locked[k]).length;
    let s = play(p, type('X'.repeat(open)));
    expect(s.wrong.length).toBeGreaterThan(0);
    expect(s.tries[0]).toBe(1);
    expect(s.message?.kind).toBe('bad');
    s = play(p, [{ type: 'hint' }], startCrossword(p));
    expect(s.hints[0]).toBe(1);
    expect(onOwn(s, 0)).toBe(false);
  });

  it('says why a word from the list does not fit', () => {
    const p = makeCrossword(1);
    const n = p.words[0].entry.word.length;
    const s = play(p, [{ type: 'bank', text: 'X'.repeat(n + 1) }]);
    expect(s.message?.text).toContain(`${n} boxes`);
    expect(play(p, [{ type: 'bank', text: p.words[0].entry.word }]).solved).toContain(0);
  });

  it('does not say a word is right at levels 3 and 4 until Check', () => {
    const p = makeCrossword(3);
    let s = play(p, type(p.words[0].entry.word));
    expect(s.solved).toEqual([0]);
    expect(s.message).toBeNull();
    expect(cellsOf(p.words[0]).some((k) => s.locked[k])).toBe(false);
    s = playCrossword(p, s, { type: 'check' });
    expect(cellsOf(p.words[0]).every((k) => s.locked[k])).toBe(true);
  });

  it('counts a word that was shown as not on their own', () => {
    const p = makeCrossword(4);
    const s = play(p, [{ type: 'show' }]);
    expect(s.solved).toContain(0);
    expect(onOwn(s, 0)).toBe(false);
  });
});
