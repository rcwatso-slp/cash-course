import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PEOPLE } from '../data/hub/mental';
import { PICTURES, picturesUpTo } from '../data/hub/pictures';
import { SEQUENCES, sequencesFor } from '../data/hub/sequences';
import { CLEAR_SPEECH, LOUD_PHRASES, LOUD_SENTENCES, PACING } from '../data/hub/speech';
import { STORIES } from '../data/hub/stories';
import { SENTENCES } from '../data/hub/language';
import { WORD_LINKS } from '../data/hub/wordfinding';
import { pictureFoils } from '../modules/language/NameIt';
import { pointFoils } from '../modules/language/PointToIt';
import { makeFoils, makeWordList } from '../modules/memory/WordList';
import { makeNumber, nextSpan } from '../modules/memory/NumberRecall';
import { faceUrl } from '../modules/memory/NamesFaces';
import { makeQuestion as calendarQuestion, makeWeek } from '../modules/executive/Calendar';
import { makeItem as clockItem, clockText } from '../modules/executive/Clocks';
import { makeDay, makeQuestion as plannerQuestion } from '../modules/executive/Planner';
import { expectedBox, makePillTask } from './executive';
import { makePuzzle, possibleOwners } from './workout';
import { cropSquare, getPeople, mergePeople, newPerson, PHOTO_ROOM, savePeople } from './people';

const many = (n: number, f: (i: number) => void) => {
  for (let i = 0; i < n; i++) f(i);
};

describe('level 4', () => {
  it('has longer sequences than level 3, and never mixes them', () => {
    expect(sequencesFor(4).length).toBeGreaterThanOrEqual(8);
    for (const s of sequencesFor(4)) expect(s.steps.length, s.title).toBeGreaterThanOrEqual(8);
    for (const s of sequencesFor(3)) expect(s.steps.length, s.title).toBeLessThan(8);
    for (const s of SEQUENCES) expect(new Set(s.steps).size, s.title).toBe(s.steps.length);
  });

  it('has enough speech material', () => {
    expect(CLEAR_SPEECH[4].length).toBeGreaterThanOrEqual(15);
    expect(PACING[4].length).toBeGreaterThanOrEqual(8);
    for (const p of PACING[4]) expect(p.split(' ').length, p).toBeGreaterThanOrEqual(10);
    expect(new Set([...LOUD_PHRASES, ...LOUD_SENTENCES]).size).toBe(LOUD_PHRASES.length + LOUD_SENTENCES.length);
  });

  it('has at least four stories with six questions', () => {
    const four = STORIES.filter((s) => s.level === 4);
    expect(four.length).toBeGreaterThanOrEqual(4);
    for (const s of four) expect(s.questions, s.title).toHaveLength(6);
  });

  it('never offers a wrong choice that is also accepted as right', () => {
    for (const s of SENTENCES) for (const a of s.also ?? []) expect(s.foils, s.stem).not.toContain(a);
    for (const w of WORD_LINKS) expect([w.word, w.answer], w.word).not.toEqual(w.foils);
  });

  it('keeps the hardest picture words out of easy questions', () => {
    for (const p of picturesUpTo(4)) expect(p.level).toBeGreaterThanOrEqual(3);
    const easy = PICTURES.find((p) => p.word === 'banana')!;
    many(50, () => {
      for (const f of [...pictureFoils(easy, 5, false), ...pointFoils(easy, 5, 1)]) expect(f.level).toBeLessThan(4);
      for (const f of makeFoils(makeWordList(6), 6)) expect(f.level).toBeLessThan(4);
    });
  });

  it('makes full word lists and foils at the longest length', () => {
    many(50, () => {
      const list = makeWordList(12, true);
      expect(new Set(list.map((w) => w.word)).size).toBe(12);
      const foils = makeFoils(list, 24, true);
      expect(foils).toHaveLength(24);
      for (const f of foils) expect(list).not.toContain(f);
    });
  });

  it('shows every digit of long numbers', () => {
    for (let span = 2; span <= 12; span++) many(10, () => {
      const n = makeNumber(span);
      expect(n.digits).toHaveLength(span);
      expect(n.shown.replace(/\D/g, '')).toBe(n.digits);
    });
    expect(nextSpan(12, true, 0)).toBe(12);
  });

  it('makes five-person puzzles with one answer and a fair number of clues', () => {
    many(40, () => {
      const p = makePuzzle(5);
      expect(possibleOwners(5, p.clues, p.askThing)).toEqual([p.solution.indexOf(p.askThing)]);
      expect(p.clues.length).toBeLessThanOrEqual(9);
      expect(p.clues.length).toBeGreaterThanOrEqual(3);
    });
  });

  it('makes four-medicine pill boxes with no box needing more than 3 of one pill', () => {
    many(60, () => {
      const t = makePillTask(4);
      expect(new Set(t.meds.map((m) => m.label)).size).toBe(4);
      for (const here of Object.values(expectedBox(t.meds, t.slots))) for (const n of Object.values(here)) expect(n).toBeLessThanOrEqual(3);
    });
  });

  it('gives clock, calendar and planner questions different choices, with the right one in them', () => {
    many(400, (i) => {
      const level = ((i % 4) + 1) as 1 | 2 | 3 | 4;
      for (const mode of ['read', 'elapsed'] as const) {
        const c = clockItem(mode, level);
        const labels = c.options.map((o) => o.label);
        expect(new Set(labels).size, `${mode} ${labels}`).toBe(labels.length);
        if (mode === 'read') expect(c.options.find((o) => o.id === c.answer)!.label).toBe(clockText(c.t));
      }
      const q = calendarQuestion(makeWeek(level), level);
      if (q.kind === 'choice') expect(new Set(q.labels).size, `${q.text} ${q.labels}`).toBe(q.labels.length);
      const d = plannerQuestion(makeDay(level + 3), level);
      if ('labels' in d) {
        expect(new Set(d.labels).size, `${d.text} ${d.labels}`).toBe(d.labels.length);
        expect(d.labels.length, d.text).toBeGreaterThanOrEqual(2);
      }
    });
  });
});

describe('names and faces', () => {
  it('has a photo file for every name', () => {
    const files = Object.keys(import.meta.glob('../../public/faces/*.jpg')).map((f) => f.split('/').pop());
    for (const n of PEOPLE.flatMap((p) => p.names)) expect(files, n).toContain(faceUrl(n).split('/').pop());
  });
});

describe('photos of people they know', () => {
  let saved: Record<string, string>;
  beforeEach(() => {
    saved = {};
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => saved[k] ?? null,
      setItem: (k: string, v: string) => void (saved[k] = v),
      removeItem: (k: string) => void delete saved[k],
    });
  });
  const photo = (n = 100) => `data:image/jpeg;base64,${'A'.repeat(n)}`;

  it('keeps each patient’s people apart', () => {
    expect(savePeople('a', [newPerson(' Linda ', 'daughter', photo())])).toBe('ok');
    expect(getPeople('a')[0]).toMatchObject({ name: 'Linda', who: 'daughter' });
    expect(getPeople('b')).toEqual([]);
    savePeople('a', []);
    expect(getPeople('a')).toEqual([]);
  });

  it('says so when photos are too big, and keeps what was there', () => {
    savePeople('a', [newPerson('Linda', '', photo())]);
    expect(savePeople('b', [newPerson('Big', '', photo(PHOTO_ROOM))])).toBe('full');
    expect(getPeople('b')).toEqual([]);
    expect(getPeople('a')).toHaveLength(1);
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => { throw new Error('quota'); }, removeItem: () => {} });
    expect(savePeople('a', [newPerson('Linda', '', photo())])).toBe('failed');
  });

  it('adds people from a backup without copying or changing the ones here, and skips anything that is not a photo', () => {
    const mine = newPerson('Linda', 'daughter', photo());
    const other = newPerson('Sam', 'son', photo());
    const bad = { ...newPerson('Bad', '', 'https://example.com/x.jpg') };
    const merged = mergePeople({ a: [mine] }, { a: [{ ...mine, name: 'Changed' }, other, bad], b: [other] });
    expect(merged.a.map((p) => p.name)).toEqual(['Linda', 'Sam']);
    expect(merged.b).toHaveLength(1);
  });

  it('crops a square that stays inside the picture', () => {
    expect(cropSquare(1000, 600, 1, 0.5, 0.5)).toEqual({ x: 200, y: 0, side: 600 });
    expect(cropSquare(1000, 600, 2, 0, 0)).toEqual({ x: 0, y: 0, side: 300 });
    expect(cropSquare(1000, 600, 2, 1, 1)).toEqual({ x: 700, y: 300, side: 300 });
  });
});
