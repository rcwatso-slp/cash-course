// Logic for the reasoning games: Guess Who, Code Breaker, What Comes Next? and Mini Sudoku.
// No React here, so it can be tested on its own.
import type { Level } from '../hub/types';
import { pick, randInt, shuffle } from './random';

// ---------- Guess Who ----------

export type Trait = 'animal' | 'legs' | 'fly' | 'water' | 'big' | 'eat' | 'cook' | 'wear' | 'wheels' | 'power';

/** The questions, in the order they are shown. Every answer is a plain yes or no for every picture. */
export const TRAIT_QUESTIONS: Record<Trait, string> = {
  animal: 'Is it an animal?',
  legs: 'Does it have legs?',
  fly: 'Can it fly?',
  water: 'Does it live in water or go on water?',
  big: 'Is it bigger than a person?',
  eat: 'Can you eat it?',
  cook: 'Is it a tool for cooking or eating?',
  wear: 'Do you wear it?',
  wheels: 'Does it have wheels?',
  power: 'Does it use electricity or batteries?',
};
export const TRAITS = Object.keys(TRAIT_QUESTIONS) as Trait[];

export interface Thing {
  word: string;
  emoji: string;
  traits: Trait[];
}

const thing = (word: string, emoji: string, ...traits: Trait[]): Thing => ({ word, emoji, traits });

/** Chosen so every question has a clear answer for every picture (no "it depends"). */
export const GUESS_THINGS: Thing[] = [
  thing('dog', '🐕', 'animal', 'legs'),
  thing('cat', '🐈', 'animal', 'legs'),
  thing('mouse', '🐁', 'animal', 'legs'),
  thing('snake', '🐍', 'animal'),
  thing('horse', '🐎', 'animal', 'legs', 'big'),
  thing('elephant', '🐘', 'animal', 'legs', 'big'),
  thing('giraffe', '🦒', 'animal', 'legs', 'big'),
  thing('whale', '🐋', 'animal', 'water', 'big'),
  thing('penguin', '🐧', 'animal', 'legs', 'water'),
  thing('bee', '🐝', 'animal', 'legs', 'fly'),
  thing('butterfly', '🦋', 'animal', 'legs', 'fly'),
  thing('bird', '🐦', 'animal', 'legs', 'fly'),
  thing('chair', '🪑', 'legs'),
  thing('apple', '🍎', 'eat'),
  thing('banana', '🍌', 'eat'),
  thing('bread', '🍞', 'eat'),
  thing('cheese', '🧀', 'eat'),
  thing('carrot', '🥕', 'eat'),
  thing('pizza', '🍕', 'eat'),
  thing('grapes', '🍇', 'eat'),
  thing('spoon', '🥄', 'cook'),
  thing('teapot', '🫖', 'cook'),
  thing('fork and knife', '🍴', 'cook'),
  thing('chopsticks', '🥢', 'cook'),
  thing('cap', '🧢', 'wear'),
  thing('sneaker', '👟', 'wear'),
  thing('glasses', '👓', 'wear'),
  thing('socks', '🧦', 'wear'),
  thing('gloves', '🧤', 'wear'),
  thing('scarf', '🧣', 'wear'),
  thing('watch', '⌚', 'wear', 'power'),
  thing('roller skate', '🛼', 'wear', 'wheels'),
  thing('bicycle', '🚲', 'wheels'),
  thing('skateboard', '🛹', 'wheels'),
  thing('wheelchair', '🦽', 'wheels'),
  thing('shopping cart', '🛒', 'wheels'),
  thing('cell phone', '📱', 'power'),
  thing('laptop', '💻', 'power'),
  thing('TV', '📺', 'power'),
  thing('flashlight', '🔦', 'power'),
  thing('camera', '📷', 'power'),
  thing('sailboat', '⛵', 'water', 'big'),
  thing('canoe', '🛶', 'water', 'big'),
  thing('kite', '🪁', 'fly'),
  thing('balloon', '🎈', 'fly'),
  thing('tree', '🌳', 'big'),
  thing('tent', '⛺', 'big'),
  thing('umbrella', '☂️'),
  thing('book', '📕'),
  thing('key', '🔑'),
];

export const has = (t: Thing, trait: Trait) => t.traits.includes(trait);
const signature = (t: Thing) => [...t.traits].sort().join(',');

export const BOARD_SIZE: Record<Level, number> = { 1: 6, 2: 9, 3: 12, 4: 16 };

/** A board where no two pictures answer every question the same way, so questions can always tell them apart. */
export function makeGuessBoard(level: Level): { board: Thing[]; secret: Thing } {
  const groups = new Map<string, Thing[]>();
  for (const t of GUESS_THINGS) groups.set(signature(t), [...(groups.get(signature(t)) ?? []), t]);
  const board = shuffle([...groups.values()])
    .slice(0, BOARD_SIZE[level])
    .map((g) => pick(g));
  return { board: shuffle(board), secret: pick(board) };
}

/** The pictures that fit every answer so far. */
export function stillPossible(board: Thing[], answers: Partial<Record<Trait, boolean>>): Thing[] {
  return board.filter((t) => TRAITS.every((q) => answers[q] === undefined || has(t, q) === answers[q]));
}

/** Does this question split the pictures left, or is the answer the same for all of them? */
export const splits = (left: Thing[], q: Trait) => left.some((t) => has(t, q)) && left.some((t) => !has(t, q));

/**
 * The fewest questions that always narrow the board down to one picture, however the answers go.
 * Pictures on a board all differ, so this is always possible.
 */
export function fewestQuestions(board: Thing[]): number {
  const memo = new Map<string, number>();
  const solve = (left: Thing[]): number => {
    if (left.length <= 1) return 0;
    const key = left.map((t) => t.word).join('|');
    const known = memo.get(key);
    if (known !== undefined) return known;
    let best = Infinity;
    for (const q of TRAITS) {
      if (!splits(left, q)) continue;
      best = Math.min(best, 1 + Math.max(solve(left.filter((t) => has(t, q))), solve(left.filter((t) => !has(t, q)))));
    }
    memo.set(key, best);
    return best;
  };
  return solve(board);
}

// ---------- Code Breaker ----------

export const FRUITS = [
  { emoji: '🍎', name: 'apple' },
  { emoji: '🍌', name: 'banana' },
  { emoji: '🍇', name: 'grapes' },
  { emoji: '🍊', name: 'orange' },
  { emoji: '🥝', name: 'kiwi' },
  { emoji: '🍋', name: 'lemon' },
];

export interface CodeLevel {
  length: number;
  /** How many fruits can be in the code. */
  kinds: number;
  repeats: boolean;
  tries: number;
  /** Levels 1–2 mark each spot. Levels 3–4 only count. */
  eachSpot: boolean;
}

export const CODE_LEVELS: Record<Level, CodeLevel> = {
  1: { length: 3, kinds: 4, repeats: false, tries: 8, eachSpot: true },
  2: { length: 3, kinds: 5, repeats: false, tries: 8, eachSpot: true },
  3: { length: 4, kinds: 6, repeats: false, tries: 10, eachSpot: false },
  4: { length: 4, kinds: 6, repeats: true, tries: 10, eachSpot: false },
};

export function makeCode(level: Level): number[] {
  const c = CODE_LEVELS[level];
  if (c.repeats) {
    // Make sure there is at least one repeat, or level 4 is the same as level 3.
    for (;;) {
      const code = Array.from({ length: c.length }, () => randInt(0, c.kinds - 1));
      if (new Set(code).size < c.length) return code;
    }
  }
  return shuffle([...Array(c.kinds).keys()]).slice(0, c.length);
}

/** Right fruit in the right spot, and right fruit in the wrong spot (each fruit in the code counts once). */
export function scoreGuess(code: number[], guess: number[]): { right: number; moved: number } {
  let right = 0;
  const left: number[] = [];
  const tried: number[] = [];
  code.forEach((c, i) => {
    if (guess[i] === c) right++;
    else {
      left.push(c);
      tried.push(guess[i]);
    }
  });
  let moved = 0;
  for (const g of tried) {
    const at = left.indexOf(g);
    if (at >= 0) {
      moved++;
      left.splice(at, 1);
    }
  }
  return { right, moved };
}

export type SpotMark = 'right' | 'moved' | 'no';

/** Levels 1–2: a mark for each spot. Uses the same counting as scoreGuess. */
export function markSpots(code: number[], guess: number[]): SpotMark[] {
  const marks: SpotMark[] = guess.map((g, i) => (g === code[i] ? 'right' : 'no'));
  const left = code.filter((c, i) => guess[i] !== c);
  guess.forEach((g, i) => {
    if (marks[i] === 'right') return;
    const at = left.indexOf(g);
    if (at >= 0) {
      marks[i] = 'moved';
      left.splice(at, 1);
    }
  });
  return marks;
}

// ---------- What Comes Next? ----------

export interface Pattern {
  shown: string[];
  answer: string;
  foils: string[];
  hint: string;
  why: string;
}

const SYMBOLS = ['🔴', '🔵', '🟢', '🟡', '🟣', '⭐', '🔺', '❤️', '🟧', '🌙'];
export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** Three wrong choices that differ from the answer and each other, topped up from `extra` if needed. */
function foilsFrom(answer: string, candidates: string[], extra: string[] = []): string[] {
  const out: string[] = [];
  for (const c of [...candidates, ...shuffle(extra)]) if (c !== answer && !out.includes(c) && out.length < 3) out.push(c);
  return out;
}

function repeating(unit: string): Pattern {
  const letters = [...new Set(unit)];
  const syms = shuffle(SYMBOLS).slice(0, letters.length + 1);
  const unitSyms = [...unit].map((ch) => syms[letters.indexOf(ch)]);
  // Two full repeats, then part of a third.
  const len = unit.length * 2 + randInt(0, unit.length - 1);
  const all = Array.from({ length: len + 1 }, (_, i) => unitSyms[i % unit.length]);
  const answer = all[len];
  return {
    shown: all.slice(0, len),
    answer,
    foils: foilsFrom(answer, [...syms], SYMBOLS),
    hint: 'Say the pattern out loud. Which part repeats?',
    why: `The part that repeats is ${unitSyms.join(' ')}.`,
  };
}

function counting(start: number, step: number, n = 5): Pattern {
  const nums = Array.from({ length: n + 1 }, (_, i) => start + step * i);
  const answer = String(nums[n]);
  const last = nums[n - 1];
  return {
    shown: nums.slice(0, n).map(String),
    answer,
    foils: foilsFrom(answer, [last + step + 1, last + step - 1, last + step * 2, last - step, last + 1].filter((x) => x >= 0).map(String)),
    hint: `How much does it ${step > 0 ? 'go up' : 'go down'} each time?`,
    why: `It ${step > 0 ? 'goes up' : 'goes down'} by ${Math.abs(step)} each time.`,
  };
}

function byDiffs(start: number, diffs: number[], why: string, hint = 'Look at how much it changes each time. Does that change too?'): Pattern {
  const nums = [start];
  for (const d of diffs) nums.push(nums[nums.length - 1] + d);
  const answer = nums.pop()!;
  const last = nums[nums.length - 1];
  const lastStep = diffs[diffs.length - 2];
  return {
    shown: nums.map(String),
    answer: String(answer),
    foils: foilsFrom(String(answer), [last + lastStep, answer + 1, answer - 1, answer + 2].map(String)),
    hint,
    why,
  };
}

function cycle(list: string[], step: number, n: number, what: string): Pattern {
  const start = randInt(0, list.length - 1);
  const at = (i: number) => list[(((start + step * i) % list.length) + list.length) % list.length];
  const answer = at(n);
  const back = step < 0;
  return {
    shown: Array.from({ length: n }, (_, i) => at(i)),
    answer,
    foils: foilsFrom(answer, [at(n - 1 + (back ? -1 : 1)), at(n + (back ? -1 : 1)), at(n - 1)], list),
    hint: `Say the ${what} in order. How many does it skip?`,
    why:
      Math.abs(step) === 1
        ? `The ${what} go ${back ? 'backward' : 'in order'}, one at a time.`
        : `It skips ${Math.abs(step) - 1} each time: count ${Math.abs(step)} ${what} ${back ? 'back' : 'ahead'}.`,
  };
}

const clock = (min: number) => `${((Math.floor(min / 60) + 11) % 12) + 1}:${String(min % 60).padStart(2, '0')}`;

function times(step: number): Pattern {
  const start = randInt(7, 10) * 60 + pick([0, 15, 30, 45]);
  const all = Array.from({ length: 5 }, (_, i) => start + step * i);
  const answer = all[4];
  return {
    shown: all.slice(0, 4).map(clock),
    answer: clock(answer),
    foils: foilsFrom(clock(answer), [answer + 10, answer - 10, answer + 60, answer - step + 5, answer + 5].map(clock)),
    hint: 'How many minutes is it from one time to the next?',
    why: `Each time is ${step} minutes after the one before.`,
  };
}

function growingGroups(): Pattern {
  const s = pick(SYMBOLS);
  const start = randInt(1, 2);
  const all = Array.from({ length: 5 }, (_, i) => s.repeat(start + i));
  const answer = all[4];
  return {
    shown: all.slice(0, 4),
    answer,
    foils: foilsFrom(answer, [s.repeat(start + 3), s.repeat(start + 5), s.repeat(start + 2)]),
    hint: 'Count how many are in each group.',
    why: 'Each group has one more than the one before.',
  };
}

function letters(step: number): Pattern {
  // Room after the answer for the wrong choices, so they don't run past Z.
  const start = randInt(0, 25 - step * 5 - Math.max(2, step));
  const all = Array.from({ length: 6 }, (_, i) => LETTERS[start + step * i]);
  const answer = all[5];
  const near = (k: number) => LETTERS[Math.max(0, Math.min(25, start + step * 5 + k))];
  return {
    shown: all.slice(0, 5),
    answer,
    foils: foilsFrom(answer, [near(1), near(-1), near(step), near(2)]),
    hint: step === 1 ? 'Say the alphabet.' : `Say the alphabet. How many letters does it skip?`,
    why: step === 1 ? 'The letters go in ABC order.' : `It skips ${step - 1} ${step === 2 ? 'letter' : 'letters'} each time.`,
  };
}

function growingLetters(): Pattern {
  // A B D G K: skip 0, then 1, then 2, then 3.
  const start = randInt(0, 6);
  const at = [0, 1, 3, 6, 10, 15].map((d) => LETTERS[start + d]);
  const answer = at[5];
  return {
    shown: at.slice(0, 5),
    answer,
    foils: foilsFrom(answer, [LETTERS[start + 14], LETTERS[start + 16], LETTERS[start + 13], LETTERS[start + 12]]),
    hint: 'Count the letters it skips each time. Does the skip get bigger?',
    why: 'It skips 0 letters, then 1, then 2, then 3, so next it skips 4.',
  };
}

function interleaved(): Pattern {
  const a = randInt(1, 3);
  const k = pick([10, 5]);
  // 1, 10, 2, 20, 3, 30 ...
  const all = [a, a * k, a + 1, (a + 1) * k, a + 2, (a + 2) * k];
  const answer = String(all[5]);
  return {
    shown: all.slice(0, 5).map(String),
    answer,
    foils: foilsFrom(answer, [all[4] + 1, all[3] + k, (a + 3) * k, all[4] * 2].map(String)),
    hint: 'Look at every other number. Are there two patterns taking turns?',
    why: `Two patterns take turns: ${a}, ${a + 1}, ${a + 2} … and ${a * k}, ${(a + 1) * k}, ${(a + 2) * k} ….`,
  };
}

function doubling(): Pattern {
  const start = randInt(1, 5);
  const all = Array.from({ length: 6 }, (_, i) => start * 2 ** i);
  const answer = String(all[5]);
  return {
    shown: all.slice(0, 5).map(String),
    answer,
    foils: foilsFrom(answer, [all[4] + all[4] / 2, all[4] + (all[4] - all[3]) + 2, all[4] * 3, all[5] + 2].map(String)),
    hint: 'Is it adding the same amount each time, or is it getting bigger faster?',
    why: 'Each number is double the one before.',
  };
}

function squares(): Pattern {
  const start = randInt(1, 3);
  const all = Array.from({ length: 5 }, (_, i) => (start + i) ** 2);
  const answer = String(all[4]);
  return {
    shown: all.slice(0, 4).map(String),
    answer,
    foils: foilsFrom(answer, [all[3] + (all[3] - all[2]), all[4] + 1, all[4] - 2, all[3] * 2].map(String)),
    hint: `Look at the jumps: ${all[1] - all[0]}, ${all[2] - all[1]}, ${all[3] - all[2]}. What would the next jump be?`,
    why: `They are ${start}×${start}, ${start + 1}×${start + 1}, ${start + 2}×${start + 2} … The jumps grow by 2 each time.`,
  };
}

/** Each level mixes kinds of pattern, from repeating pictures to two patterns taking turns. */
export function makePattern(level: Level): Pattern {
  const kinds: Record<Level, (() => Pattern)[]> = {
    1: [() => repeating('AB'), () => repeating('AAB'), () => counting(randInt(1, 10), 1), () => counting(pick([2, 4, 6]), 2), () => counting(pick([10, 20, 30]), 10), growingGroups, () => letters(1)],
    2: [
      () => repeating('ABC'), () => repeating('ABB'), () => counting(randInt(1, 6), pick([3, 4, 5])), () => counting(randInt(15, 30), -pick([1, 2])),
      () => cycle(DAYS, 1, 4, 'days'), () => cycle(MONTHS, 1, 4, 'months'), () => letters(2), () => times(30),
    ],
    3: [
      () => repeating('ABCD'), () => repeating('AABB'), () => counting(randInt(40, 60), -pick([3, 4, 6])),
      () => byDiffs(randInt(1, 5), [1, 2, 3, 4, 5], 'It adds 1, then 2, then 3, then 4. Next it adds 5.'),
      () => {
        const [a, b] = shuffle([2, 3, 5]).slice(0, 2);
        return byDiffs(randInt(1, 9), [a, b, a, b, a], `It adds ${a}, then ${b}, then ${a}, then ${b}, taking turns.`, 'Look at the jumps. Do two different jumps take turns?');
      },
      () => cycle(DAYS, 2, 4, 'days'), () => cycle(MONTHS, 2, 4, 'months'), () => times(15), () => letters(3),
    ],
    4: [
      doubling, squares, interleaved, growingLetters, () => counting(randInt(70, 99), -pick([7, 8, 9])), () => times(pick([20, 25, 35, 45])),
      () => cycle(MONTHS, 3, 4, 'months'), () => cycle(DAYS, -2, 4, 'days'),
    ],
  };
  return pick(kinds[level])();
}

// ---------- Mini Sudoku ----------

export interface Sudoku {
  size: number;
  /** Rows and columns in each box: 2×2 for a 4×4 puzzle, 2×3 for 6×6. */
  boxRows: number;
  boxCols: number;
  /** Row by row, values 0 … size-1. */
  solution: number[];
  /** Cells shown at the start. */
  given: boolean[];
}

export const SUDOKU_LEVELS: Record<Level, { size: number; blanks: number }> = {
  1: { size: 4, blanks: 4 },
  2: { size: 4, blanks: 7 },
  3: { size: 4, blanks: 10 },
  4: { size: 6, blanks: 18 },
};

/** Cells that share a row, column or box with cell i. */
export function peers(i: number, size: number, boxRows: number, boxCols: number): number[] {
  const r = Math.floor(i / size);
  const c = i % size;
  const out: number[] = [];
  for (let j = 0; j < size * size; j++) {
    if (j === i) continue;
    const rr = Math.floor(j / size);
    const cc = j % size;
    const sameBox = Math.floor(rr / boxRows) === Math.floor(r / boxRows) && Math.floor(cc / boxCols) === Math.floor(c / boxCols);
    if (rr === r || cc === c || sameBox) out.push(j);
  }
  return out;
}

/** Counts solutions, stopping at `limit`. */
export function countSolutions(grid: (number | null)[], size: number, boxRows: number, boxCols: number, limit = 2): number {
  const cells = [...grid];
  const near = cells.map((_, i) => peers(i, size, boxRows, boxCols));
  let found = 0;
  const go = (): void => {
    const i = cells.indexOf(null);
    if (i < 0) {
      found++;
      return;
    }
    for (let v = 0; v < size && found < limit; v++) {
      if (near[i].some((j) => cells[j] === v)) continue;
      cells[i] = v;
      go();
      cells[i] = null;
    }
  };
  go();
  return found;
}

export function makeSudoku(level: Level): Sudoku {
  const { size, blanks } = SUDOKU_LEVELS[level];
  const boxRows = 2;
  const boxCols = size / 2;
  for (;;) {
    // A known-good grid, then shuffled in ways that keep it valid.
    const symbols = shuffle([...Array(size).keys()]);
    const band = (n: number, per: number) => shuffle([...Array(n / per).keys()]).flatMap((b) => shuffle([...Array(per).keys()]).map((k) => b * per + k));
    const rows = band(size, boxRows);
    const cols = band(size, boxCols);
    const solution: number[] = [];
    for (let r = 0; r < size; r++)
      for (let c = 0; c < size; c++) {
        const rr = rows[r];
        const cc = cols[c];
        solution.push(symbols[(boxCols * (rr % boxRows) + Math.floor(rr / boxRows) + cc) % size]);
      }
    // Empty cells one at a time, keeping only one answer.
    const grid: (number | null)[] = [...solution];
    let empty = 0;
    for (const i of shuffle([...grid.keys()])) {
      if (empty === blanks) break;
      grid[i] = null;
      if (countSolutions(grid, size, boxRows, boxCols) === 1) empty++;
      else grid[i] = solution[i];
    }
    if (empty === blanks) return { size, boxRows, boxCols, solution, given: grid.map((v) => v !== null) };
  }
}
