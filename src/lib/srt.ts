// Spaced retrieval: recall the same fact at longer and longer intervals.
// Right → the next interval doubles. Missed → give the answer, have them say it,
// and go back to the last interval that worked.
// Several questions can run at once, each on its own timer.
import type { SrtTarget } from '../hub/types';
import { readJSON, writeJSON } from './storage';

export const SRT_INTERVALS = [30, 60, 120, 240, 480, 960, 1920]; // seconds

/** Ideas for questions, shown in the activity and in the clinician settings. */
export const SRT_EXAMPLES: Omit<SrtTarget, 'id'>[] = [
  { question: 'What is your room number?', answer: 'Room 112' },
  { question: 'How do you call for help?', answer: 'Press the red call button' },
  { question: 'What do you do before you stand up?', answer: 'Lock my wheelchair brakes' },
  { question: 'What do you do before you swallow?', answer: 'Tuck my chin' },
  { question: 'What day does your family visit?', answer: 'Sunday' },
];

export const newTarget = (question: string, answer: string): SrtTarget => ({
  id: `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
  question: question.trim(),
  answer: answer.trim(),
});

export function nextStep(index: number, correct: boolean): number {
  if (correct) return Math.min(index + 1, SRT_INTERVALS.length - 1);
  return Math.max(index - 1, 0);
}

export interface SrtRun {
  profileId: string;
  targetId: string;
  /** Index into SRT_INTERVALS for the wait that is running now. -1 = not started (immediate recall first). */
  index: number;
  /** When it is time to ask. null = ask now. */
  dueAt: number | null;
  /** Longest interval recalled correctly in this run, in seconds. */
  best: number;
  probes: { at: number; interval: number; correct: boolean }[];
  startedAt: number;
  /** Stopped for now, but still part of this session's summary. */
  stopped?: boolean;
}

const KEY = 'hub.srt.v1';

/** Every question running on this device, for all patients. Older versions saved a single run. */
export function getRuns(): SrtRun[] {
  const saved = readJSON<SrtRun[] | SrtRun | null>(KEY, null);
  return Array.isArray(saved) ? saved : saved ? [saved] : [];
}

export const saveRuns = (runs: SrtRun[]): void => {
  writeJSON(KEY, runs);
  window.dispatchEvent(new Event('srt-change'));
};

const sameRun = (a: SrtRun, b: SrtRun) => a.profileId === b.profileId && a.targetId === b.targetId;

/** Replace the run for the same patient and question, or add it. */
export const withRun = (runs: SrtRun[], run: SrtRun): SrtRun[] =>
  runs.some((r) => sameRun(r, run)) ? runs.map((r) => (sameRun(r, run) ? run : r)) : [...runs, run];

export function startRun(profileId: string, targetId: string, now = Date.now()): SrtRun {
  return { profileId, targetId, index: -1, dueAt: null, best: 0, probes: [], startedAt: now };
}

const dueTime = (r: SrtRun) => r.dueAt ?? r.startedAt;

/** Running questions, the one to ask soonest (or waiting longest) first. */
export const inOrder = (runs: SrtRun[]): SrtRun[] => runs.filter((r) => !r.stopped).sort((a, b) => dueTime(a) - dueTime(b));

export const isDue = (r: SrtRun, now: number): boolean => r.dueAt === null || r.dueAt <= now;

/** Record a probe. Returns the updated run with the next wait scheduled. */
export function recordProbe(run: SrtRun, correct: boolean, now = Date.now()): SrtRun {
  const last = run.probes[run.probes.length - 1];
  const planned = run.index < 0 ? 0 : SRT_INTERVALS[run.index];
  // "Ask now" can cut a wait short, so never credit more time than really passed.
  const interval = last ? Math.min(planned, Math.max(0, Math.round((now - last.at) / 1000))) : planned;
  const index = run.index < 0 ? 0 : nextStep(run.index, correct);
  return {
    ...run,
    index,
    dueAt: now + SRT_INTERVALS[index] * 1000,
    best: correct ? Math.max(run.best, interval) : run.best,
    probes: [...run.probes, { at: now, interval, correct }],
  };
}
