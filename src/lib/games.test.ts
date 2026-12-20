import { describe, expect, it } from 'vitest';
import type { Level } from '../hub/types';
import {
  BOARD_SIZE, CODE_LEVELS, countSolutions, fewestQuestions, GUESS_THINGS, makeCode, makeGuessBoard, makePattern, makeSudoku, markSpots,
  peers, scoreGuess, splits, stillPossible, TRAITS,
} from './reasonGames';
import {
  bestPlan, brokenRules, fewestMoves, KEY_CARDS, keyFor, makeErrands, makeGoRound, makeSortDeck, makeTower, nextRule, planTimes, ruleText, scoreGo,
  SORT_RULES, TOWER_MOVES, towerKey,
} from './planGames';

const LEVELS: Level[] = [1, 2, 3, 4];
const many = (n: number, f: () => void) => {
  for (let i = 0; i < n; i++) f();
};

describe('Guess Who', () => {
  it('has one of each picture', () => {
    expect(new Set(GUESS_THINGS.map((t) => t.word)).size).toBe(GUESS_THINGS.length);
    expect(new Set(GUESS_THINGS.map((t) => t.emoji)).size).toBe(GUESS_THINGS.length);
  });

  it.each(LEVELS)('level %i: questions can always tell the pictures apart', (level) => {
    many(30, () => {
      const { board, secret } = makeGuessBoard(level);
      expect(board).toHaveLength(BOARD_SIZE[level]);
      expect(board).toContain(secret);
      const goal = fewestQuestions(board);
      expect(goal).toBeLessThan(Infinity);
      expect(goal).toBeGreaterThanOrEqual(Math.ceil(Math.log2(board.length)));
      // Asking every question leaves only the secret.
      const all = Object.fromEntries(TRAITS.map((q) => [q, secret.traits.includes(q)]));
      expect(stillPossible(board, all)).toEqual([secret]);
    });
  });

  it('says when a question does not split what is left', () => {
    const [dog, cat] = GUESS_THINGS;
    expect(splits([dog, cat], 'animal')).toBe(false);
  });
});

describe('Code Breaker', () => {
  it('counts right spots and wrong spots like Mastermind', () => {
    expect(scoreGuess([0, 1, 2], [0, 1, 2])).toEqual({ right: 3, moved: 0 });
    expect(scoreGuess([0, 1, 2], [2, 0, 1])).toEqual({ right: 0, moved: 3 });
    expect(scoreGuess([0, 0, 1, 2], [0, 1, 0, 0])).toEqual({ right: 1, moved: 2 });
    expect(scoreGuess([0, 1, 2, 3], [4, 4, 4, 4])).toEqual({ right: 0, moved: 0 });
    expect(markSpots([0, 0, 1, 2], [0, 1, 0, 0])).toEqual(['right', 'moved', 'moved', 'no']);
  });

  it.each(LEVELS)('level %i: codes fit the level, and spot marks agree with the counts', (level) => {
    const cfg = CODE_LEVELS[level];
    many(50, () => {
      const code = makeCode(level);
      expect(code).toHaveLength(cfg.length);
      for (const c of code) expect(c).toBeLessThan(cfg.kinds);
      if (cfg.repeats) expect(new Set(code).size).toBeLessThan(code.length);
      else expect(new Set(code).size).toBe(code.length);
      const guess = Array.from({ length: cfg.length }, () => Math.floor(Math.random() * cfg.kinds));
      const s = scoreGuess(code, guess);
      const m = markSpots(code, guess);
      expect(m.filter((x) => x === 'right')).toHaveLength(s.right);
      expect(m.filter((x) => x === 'moved')).toHaveLength(s.moved);
    });
  });
});

describe('What Comes Next?', () => {
  it.each(LEVELS)('level %i: three different wrong choices, none of them the answer', (level) => {
    many(300, () => {
      const p = makePattern(level);
      expect(p.foils, p.shown.join(' ')).toHaveLength(3);
      expect(new Set([p.answer, ...p.foils]).size, `${p.shown.join(' ')} → ${p.answer} | ${p.foils}`).toBe(4);
      expect(p.shown.length).toBeGreaterThanOrEqual(4);
      expect(p.why).toBeTruthy();
    });
  });
});

describe('Mini Sudoku', () => {
  it.each(LEVELS)('level %i: a full, correct grid with only one answer', (level) => {
    many(20, () => {
      const s = makeSudoku(level);
      const cells = s.size * s.size;
      expect(s.solution).toHaveLength(cells);
      for (let i = 0; i < cells; i++) for (const j of peers(i, s.size, s.boxRows, s.boxCols)) expect(s.solution[i]).not.toBe(s.solution[j]);
      const grid = s.solution.map((v, i) => (s.given[i] ? v : null));
      expect(countSolutions(grid, s.size, s.boxRows, s.boxCols)).toBe(1);
      expect(s.given.filter((g) => !g).length).toBe({ 1: 4, 2: 7, 3: 10, 4: 18 }[level]);
    });
  });
});

describe('Tower Puzzle', () => {
  it.each(LEVELS)('level %i: the goal takes the right number of moves', (level) => {
    many(30, () => {
      const t = makeTower(level);
      const [lo, hi] = TOWER_MOVES[level];
      expect(t.fewest).toBeGreaterThanOrEqual(lo);
      expect(t.fewest).toBeLessThanOrEqual(hi);
      expect(fewestMoves(t.start, t.goal)).toBe(t.fewest);
      expect(towerKey(t.start)).not.toBe(towerKey(t.goal));
      expect(t.goal.flat().sort()).toEqual([0, 1, 2]);
    });
  });
});

describe('Stop and Go', () => {
  it.each(LEVELS)('level %i: stops are spread out, and the rule switches from level 3', (level) => {
    many(30, () => {
      const r = makeGoRound(level);
      expect(r.items[0].go).toBe(true);
      r.items.forEach((x, i) => {
        if (!x.go) expect(r.items[i - 1].go).toBe(true);
      });
      const stops = r.items.filter((x) => !x.go).length;
      expect(stops / r.items.length).toBeGreaterThan(0.15);
      expect(stops / r.items.length).toBeLessThan(0.3);
      expect(r.items.some((x) => x.newRule)).toBe(level >= 3);
    });
  });

  it('scores hits, misses and taps that should have been held back', () => {
    const items = [{ show: '🟢', go: true }, { show: '🔴', go: false }, { show: '🟢', go: true }];
    expect(scoreGo(items, [400, 300, null])).toEqual({ hits: 1, goes: 2, misses: 1, falseTaps: 1, stops: 1, avgMs: 400 });
  });
});

describe('Sort by the Rule', () => {
  it('every card shows which rule was used: color, shape and number point to different key cards', () => {
    const deck = makeSortDeck(40);
    expect(deck).toHaveLength(40);
    for (const c of deck) expect(new Set(SORT_RULES.map((r) => keyFor(c, r))).size).toBe(3);
    deck.slice(1).forEach((c, i) => expect(c).not.toEqual(deck[i]));
    expect(KEY_CARDS.map((k) => keyFor(k, 'count'))).toEqual([0, 1, 2, 3]);
    expect(nextRule('color')).toBe('shape');
    expect(nextRule('count')).toBe('color');
  });
});

describe('Errand Route', () => {
  it.each(LEVELS)('level %i: there is a plan that keeps every rule, and from level 3 the rules matter', (level) => {
    many(40, () => {
      const m = makeErrands(level);
      expect(m.places).toHaveLength(level + 1);
      expect(brokenRules(m, m.best)).toEqual([]);
      expect(planTimes(m, m.best).minutes).toBe(m.bestMinutes);
      for (const r of m.rules) expect(ruleText(m, r)).toMatch(/\.$/);
      expect(m.rules).toHaveLength([0, 1, 2, 3][level - 1]);
      if (level >= 3) {
        // The quickest route that ignores the rules breaks one of them.
        const quickest = bestPlan({ ...m, rules: [] }).order;
        expect(brokenRules(m, quickest).length).toBeGreaterThan(0);
      }
      const spots = [m.home, ...m.places].map((p) => `${p.x},${p.y}`);
      expect(new Set(spots).size).toBe(spots.length);
    });
  });
});
