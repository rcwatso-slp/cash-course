// Logic for the planning games: Tower Puzzle, Stop and Go, Sort by the Rule and Errand Route.
// No React here, so it can be tested on its own.
import type { Level } from '../hub/types';
import { pick, randInt, shuffle } from './random';

// ---------- Tower Puzzle ----------
// Three balls on three pegs that hold 3, 2 and 1 balls. Make yours match the picture in the fewest moves.

/** Each peg lists its balls from the bottom up. Balls are 0, 1, 2. */
export type Pegs = number[][];
export const PEG_ROOM = [3, 2, 1];
export const BALLS = [
  { name: 'red', color: '#d64545', letter: 'R' },
  { name: 'green', color: '#2f9e55', letter: 'G' },
  { name: 'blue', color: '#3b6fd6', letter: 'B' },
];

export const towerKey = (p: Pegs) => p.map((x) => x.join('')).join('|');

/** Moving the top ball of one peg to another with room. */
export function canMove(p: Pegs, from: number, to: number): boolean {
  return from !== to && p[from].length > 0 && p[to].length < PEG_ROOM[to];
}

export function move(p: Pegs, from: number, to: number): Pegs {
  const next = p.map((x) => [...x]);
  next[to].push(next[from].pop()!);
  return next;
}

function neighbors(p: Pegs): Pegs[] {
  const out: Pegs[] = [];
  for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (canMove(p, a, b)) out.push(move(p, a, b));
  return out;
}

/** Every position, with its distance in moves from `start`. */
export function distancesFrom(start: Pegs): Map<string, { pegs: Pegs; moves: number }> {
  const seen = new Map([[towerKey(start), { pegs: start, moves: 0 }]]);
  const queue = [start];
  while (queue.length) {
    const p = queue.shift()!;
    const d = seen.get(towerKey(p))!.moves;
    for (const n of neighbors(p)) if (!seen.has(towerKey(n))) {
      seen.set(towerKey(n), { pegs: n, moves: d + 1 });
      queue.push(n);
    }
  }
  return seen;
}

export const fewestMoves = (a: Pegs, b: Pegs) => distancesFrom(a).get(towerKey(b))!.moves;

export const TOWER_MOVES: Record<Level, [number, number]> = { 1: [2, 3], 2: [4, 4], 3: [5, 6], 4: [7, 8] };

export function makeTower(level: Level): { start: Pegs; goal: Pegs; fewest: number } {
  const [lo, hi] = TOWER_MOVES[level];
  for (;;) {
    const order = shuffle([0, 1, 2]);
    // Any start: deal the balls onto pegs with room.
    const start: Pegs = [[], [], []];
    for (const b of order) start[pick([0, 1, 2].filter((i) => start[i].length < PEG_ROOM[i]))].push(b);
    const options = [...distancesFrom(start).values()].filter((x) => x.moves >= lo && x.moves <= hi);
    if (options.length) {
      const goal = pick(options);
      return { start, goal: goal.pegs, fewest: goal.moves };
    }
  }
}

// ---------- Stop and Go ----------

export interface GoItem {
  show: string;
  go: boolean;
  /** A new rule starts with this item. */
  newRule?: string;
}

export interface GoRound {
  rule: string;
  items: GoItem[];
  /** How long each picture shows, and the pause after it, in milliseconds. */
  showMs: number;
  gapMs: number;
}

/** Stops are spread out: never first, never two in a row. */
function goNoGo(n: number, stopShare: number, goPick: () => string, stopShow: string): GoItem[] {
  // The same number of stops every round, at random places.
  const want = Math.round(n * stopShare);
  const stops = new Set<number>();
  while (stops.size < want) {
    const i = randInt(1, n - 1);
    if (!stops.has(i - 1) && !stops.has(i + 1)) stops.add(i);
  }
  return Array.from({ length: n }, (_, i) => (stops.has(i) ? { show: stopShow, go: false } : { show: goPick(), go: true }));
}

const EVERYDAY = ['🍎', '🐕', '🚗', '🌻', '⚽', '🎈', '📚', '🔑', '🧢', '🐟', '☕', '🚲'];

export function makeGoRound(level: Level): GoRound {
  if (level === 1) return { rule: 'Tap for the green light 🟢. Don’t tap for the red light 🔴.', items: goNoGo(20, 0.25, () => '🟢', '🔴'), showMs: 1500, gapMs: 600 };
  if (level === 2) return { rule: 'Tap for every picture, except the stop sign 🛑.', items: goNoGo(24, 0.2, () => pick(EVERYDAY), '🛑'), showMs: 1200, gapMs: 500 };
  if (level === 3) {
    const first = goNoGo(14, 0.25, () => '🟢', '🔴');
    const second = goNoGo(14, 0.25, () => '🔴', '🟢');
    second[0] = { ...second[0], newRule: 'Switch! Now tap for the red light 🔴. Don’t tap for green 🟢.' };
    return { rule: 'Tap for the green light 🟢. Don’t tap for the red light 🔴. Watch out: the rule will switch.', items: [...first, ...second], showMs: 1100, gapMs: 500 };
  }
  const numbers = (skip: number) => () => String(pick([1, 2, 3, 4, 5, 6, 7, 8, 9].filter((x) => x !== skip)));
  const first = goNoGo(16, 0.2, numbers(3), '3');
  const second = goNoGo(16, 0.2, numbers(7), '7');
  second[0] = { ...second[0], newRule: 'Switch! Now tap for every number except 7. You can tap for 3 now.' };
  return { rule: 'Tap for every number, except 3. Watch out: the rule will switch.', items: [...first, ...second], showMs: 950, gapMs: 400 };
}

export interface GoScore {
  hits: number;
  goes: number;
  misses: number;
  /** Tapped when they should have held back. */
  falseTaps: number;
  stops: number;
  /** Average time to tap, in milliseconds. */
  avgMs: number;
}

export function scoreGo(items: GoItem[], taps: (number | null)[]): GoScore {
  const goes = items.filter((x) => x.go).length;
  const hitTimes = items.flatMap((x, i) => (x.go && taps[i] !== null ? [taps[i]!] : []));
  return {
    hits: hitTimes.length,
    goes,
    misses: goes - hitTimes.length,
    falseTaps: items.filter((x, i) => !x.go && taps[i] !== null).length,
    stops: items.length - goes,
    avgMs: hitTimes.length ? Math.round(hitTimes.reduce((a, b) => a + b, 0) / hitTimes.length) : 0,
  };
}

// ---------- Sort by the Rule ----------
// Like a card-sorting test: sort each card under one of four key cards by color, shape or number.
// The rule is secret and changes after a run of right answers.

export type SortRule = 'color' | 'shape' | 'count';
export const SORT_RULES: SortRule[] = ['color', 'shape', 'count'];

export interface SortCard {
  color: number;
  shape: number;
  /** 0–3, meaning 1–4 shapes. */
  count: number;
}

export const CARD_COLORS = [
  { name: 'red', hex: '#d64545' },
  { name: 'green', hex: '#2f9e55' },
  { name: 'yellow', hex: '#e0a800' },
  { name: 'blue', hex: '#3b6fd6' },
];
export const CARD_SHAPES = ['triangle', 'star', 'cross', 'circle'] as const;

/** 1 red triangle, 2 green stars, 3 yellow crosses, 4 blue circles. */
export const KEY_CARDS: SortCard[] = [0, 1, 2, 3].map((k) => ({ color: k, shape: k, count: k }));

/** Which key card a card goes under, for a rule. */
export const keyFor = (card: SortCard, rule: SortRule) => card[rule];

export interface SortLevel {
  cards: number;
  /** Right answers in a row before the rule changes. */
  run: [number, number];
  /** Say the rule at the start. */
  tellRule: boolean;
  /** Say when the rule changes. */
  sayChange: boolean;
}

export const SORT_LEVELS: Record<Level, SortLevel> = {
  1: { cards: 24, run: [5, 5], tellRule: true, sayChange: true },
  2: { cards: 30, run: [6, 6], tellRule: false, sayChange: true },
  3: { cards: 36, run: [6, 6], tellRule: false, sayChange: false },
  4: { cards: 40, run: [4, 6], tellRule: false, sayChange: false },
};

/**
 * Cards whose color, shape and number each point to a different key card, so every choice
 * shows which rule was used. Never the same card twice in a row.
 */
export function makeSortDeck(n: number): SortCard[] {
  const all: SortCard[] = [];
  for (let color = 0; color < 4; color++)
    for (let shape = 0; shape < 4; shape++)
      for (let count = 0; count < 4; count++) if (new Set([color, shape, count]).size === 3) all.push({ color, shape, count });
  const deck: SortCard[] = [];
  while (deck.length < n) {
    for (const c of shuffle(all)) {
      const last = deck[deck.length - 1];
      if (deck.length < n && !(last && last.color === c.color && last.shape === c.shape && last.count === c.count)) deck.push(c);
    }
  }
  return deck;
}

/** The rule after this one: a different one, in a fixed order (color → shape → number → color …). */
export const nextRule = (r: SortRule): SortRule => SORT_RULES[(SORT_RULES.indexOf(r) + 1) % 3];

export const cardName = (c: SortCard) =>
  `${c.count + 1} ${CARD_COLORS[c.color].name} ${CARD_SHAPES[c.shape]}${c.count ? (CARD_SHAPES[c.shape] === 'cross' ? 'es' : 's') : ''}`;

// ---------- Errand Route ----------

export interface Place {
  id: string;
  name: string;
  emoji: string;
  /** What to do there. */
  task: string;
  x: number;
  y: number;
}

export type ErrandRule =
  | { kind: 'last'; place: string }
  | { kind: 'closes'; place: string; at: number }
  | { kind: 'before'; first: string; then: string }
  | { kind: 'homeBy'; at: number };

export interface ErrandMap {
  home: Place;
  places: Place[];
  rules: ErrandRule[];
  /** Leave home at this time (minutes after midnight). */
  start: number;
  best: string[];
  bestMinutes: number;
}

/** Minutes per block of driving, and minutes spent at each stop. */
export const BLOCK_MIN = 5;
export const STOP_MIN = 10;
export const MAP_COLS = 6;
export const MAP_ROWS = 5;

const PLACE_POOL: Omit<Place, 'x' | 'y'>[] = [
  { id: 'bank', name: 'Bank', emoji: '🏦', task: 'Get cash' },
  { id: 'pharmacy', name: 'Pharmacy', emoji: '💊', task: 'Pick up a prescription' },
  { id: 'post', name: 'Post office', emoji: '📮', task: 'Mail a package' },
  { id: 'grocery', name: 'Grocery store', emoji: '🛒', task: 'Buy groceries, with ice cream' },
  { id: 'library', name: 'Library', emoji: '📚', task: 'Return library books' },
  { id: 'cleaners', name: 'Dry cleaner', emoji: '👔', task: 'Pick up a suit' },
  { id: 'bakery', name: 'Bakery', emoji: '🥖', task: 'Pick up a birthday cake' },
  { id: 'hardware', name: 'Hardware store', emoji: '🔨', task: 'Buy light bulbs' },
];

/** Small shops that might only take cash. */
const CASH_ONLY = ['bakery', 'cleaners'];

export const blocks = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function clockText(min: number): string {
  const h = Math.floor(min / 60);
  return `${((h + 11) % 12) + 1}:${String(min % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

export interface PlanTimes {
  stops: { place: Place; arrive: number; leave: number }[];
  home: number;
  minutes: number;
  /** Blocks driven in all. */
  blocks: number;
}

/** When you get to each place, and when you get home. */
export function planTimes(map: ErrandMap, order: string[]): PlanTimes {
  let at = map.home as { x: number; y: number };
  let t = map.start;
  let total = 0;
  const stops = order.map((id) => {
    const place = map.places.find((p) => p.id === id)!;
    const b = blocks(at, place);
    total += b;
    const arrive = t + b * BLOCK_MIN;
    t = arrive + STOP_MIN;
    at = place;
    return { place, arrive, leave: t };
  });
  const back = blocks(at, map.home);
  total += back;
  const home = t + back * BLOCK_MIN;
  return { stops, home, minutes: home - map.start, blocks: total };
}

const nameOf = (map: ErrandMap, id: string) => map.places.find((p) => p.id === id)!.name.toLowerCase();

export function ruleText(map: ErrandMap, r: ErrandRule): string {
  switch (r.kind) {
    case 'last':
      return 'Go to the grocery store last, so the ice cream doesn’t melt.';
    case 'closes':
      return `The ${nameOf(map, r.place)} closes at ${clockText(r.at)}. Get there before then.`;
    case 'before':
      return `The ${nameOf(map, r.then)} only takes cash. Go to the bank before the ${nameOf(map, r.then)}.`;
    case 'homeBy':
      return `Be home by ${clockText(r.at)}.`;
  }
}

/** The rules a plan breaks, in words. An empty list means the plan works. */
export function brokenRules(map: ErrandMap, order: string[]): string[] {
  const times = planTimes(map, order);
  const arrive = (id: string) => times.stops.find((s) => s.place.id === id)!.arrive;
  const out: string[] = [];
  for (const r of map.rules) {
    if (r.kind === 'last' && order[order.length - 1] !== r.place) out.push('The grocery store wasn’t last, so the ice cream would melt.');
    if (r.kind === 'closes' && arrive(r.place) >= r.at)
      out.push(`You got to the ${nameOf(map, r.place)} at ${clockText(arrive(r.place))}, but it closes at ${clockText(r.at)}.`);
    if (r.kind === 'before' && order.indexOf(r.first) > order.indexOf(r.then)) out.push(`You went to the ${nameOf(map, r.then)} before you got cash at the bank.`);
    if (r.kind === 'homeBy' && times.home > r.at) out.push(`You got home at ${clockText(times.home)}. You needed to be home by ${clockText(r.at)}.`);
  }
  return out;
}

function orders(ids: string[]): string[][] {
  if (ids.length <= 1) return [ids];
  return ids.flatMap((id, i) => orders([...ids.slice(0, i), ...ids.slice(i + 1)]).map((rest) => [id, ...rest]));
}

/** The quickest plan that keeps every rule. */
export function bestPlan(map: ErrandMap): { order: string[]; minutes: number } {
  let best: { order: string[]; minutes: number } | null = null;
  for (const o of orders(map.places.map((p) => p.id))) {
    if (brokenRules(map, o).length) continue;
    const m = planTimes(map, o).minutes;
    if (!best || m < best.minutes) best = { order: o, minutes: m };
  }
  return best!;
}

const ERRANDS: Record<Level, { stops: number; rules: ErrandRule['kind'][][] }> = {
  1: { stops: 2, rules: [[]] },
  2: { stops: 3, rules: [['last'], ['before']] },
  3: { stops: 4, rules: [['closes', 'last'], ['closes', 'before']] },
  4: { stops: 5, rules: [['closes', 'before', 'last'], ['closes', 'before', 'homeBy']] },
};

const roundUp = (min: number, to: number) => Math.ceil(min / to) * to;

export function makeErrands(level: Level): ErrandMap {
  const { stops, rules: mixes } = ERRANDS[level];
  for (;;) {
    const kinds = pick(mixes);
    let pool = shuffle(PLACE_POOL);
    // "before" needs the bank and a shop that only takes cash. "last" needs the grocery store.
    const must = [...(kinds.includes('before') ? ['bank', pick(CASH_ONLY)] : []), ...(kinds.includes('last') ? ['grocery'] : [])];
    pool = [...pool.filter((p) => must.includes(p.id)), ...pool.filter((p) => !must.includes(p.id))];
    const chosen = pool.slice(0, stops);

    // Spread out on the street grid, two blocks apart or more.
    const spots: { x: number; y: number }[] = [];
    for (let tries = 0; spots.length < stops + 1 && tries < 200; tries++) {
      const s = { x: randInt(0, MAP_COLS - 1), y: randInt(0, MAP_ROWS - 1) };
      if (spots.every((o) => blocks(o, s) >= 2)) spots.push(s);
    }
    if (spots.length < stops + 1) continue;
    const home: Place = { id: 'home', name: 'Home', emoji: '🏠', task: '', ...spots[0] };
    const places = chosen.map((p, i) => ({ ...p, ...spots[i + 1] }));
    const map: ErrandMap = { home, places, rules: [], start: pick([9 * 60, 9 * 60 + 30, 10 * 60]), best: [], bestMinutes: 0 };

    // A plan the rules are written to fit, so there is always a way to do it.
    let ref = shuffle(places.map((p) => p.id));
    if (kinds.includes('last')) ref = [...ref.filter((x) => x !== 'grocery'), 'grocery'];
    if (kinds.includes('before')) {
      const cashOnly = places.find((p) => CASH_ONLY.includes(p.id));
      if (!cashOnly) continue;
      // Put the bank first of the two in the plan the rules are written to fit.
      const [i, j] = [ref.indexOf('bank'), ref.indexOf(cashOnly.id)];
      if (i > j) [ref[i], ref[j]] = [ref[j], ref[i]];
      map.rules.push({ kind: 'before', first: 'bank', then: cashOnly.id });
    }
    if (kinds.includes('last')) map.rules.push({ kind: 'last', place: 'grocery' });
    const times = planTimes(map, ref);
    if (kinds.includes('closes')) {
      // A place early in the plan that would be missed if left for later.
      const s = pick(times.stops.slice(0, Math.max(1, stops - 2)).filter((x) => !map.rules.some((r) => r.kind === 'before' && r.then === x.place.id)));
      if (!s) continue;
      map.rules.push({ kind: 'closes', place: s.place.id, at: roundUp(s.arrive + 1, 30) });
    }
    if (kinds.includes('homeBy')) map.rules.push({ kind: 'homeBy', at: roundUp(times.home, 30) });

    const best = bestPlan(map);
    // From level 3 the rules have to matter: the quickest route that ignores them must break one.
    if (level >= 3) {
      const free: ErrandMap = { ...map, rules: [] };
      if (!brokenRules(map, bestPlan(free).order).length) continue;
    }
    return { ...map, best: best.order, bestMinutes: best.minutes };
  }
}
