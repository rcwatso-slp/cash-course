import { Question } from '../../components/Question';
import { SetFrame, TaskPage, useSet } from '../../hub/Drill';
import { choiceHelps, makeOptions } from '../../hub/helps';
import { chance, pick, randInt, shuffle } from '../../lib/random';
import { useSettings } from '../../lib/settings';
import { durationText } from './Clocks';
import type { Level } from '../../hub/types';

interface Block {
  name: string;
  emoji: string;
  start: number; // minutes since midnight
  len: number;
}

const ACTIVITIES = [
  { name: 'Physical therapy', emoji: '🏃' },
  { name: 'Breakfast', emoji: '🥣' },
  { name: 'Doctor visit', emoji: '🩺' },
  { name: 'Lunch with Sam', emoji: '🥪' },
  { name: 'Grocery shopping', emoji: '🛒' },
  { name: 'Phone call with my son', emoji: '📞' },
  { name: 'Haircut', emoji: '💇' },
  { name: 'Walk the dog', emoji: '🐕' },
  { name: 'Work shift', emoji: '🧾' },
  { name: 'Speech therapy', emoji: '🗣️' },
  { name: 'Laundry', emoji: '🧺' },
  { name: 'Card game', emoji: '🃏' },
  { name: 'Pick up medicine', emoji: '💊' },
  { name: 'Nap', emoji: '😴' },
];

const DAY_START = 8 * 60;
const DAY_END = 18 * 60;

export const time12 = (min: number) => {
  const h = Math.floor(min / 60);
  return `${((h + 11) % 12) + 1}:${String(min % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

/** A day of non-overlapping plans between 8 AM and 6 PM, with gaps. */
export function makeDay(count: number): Block[] {
  for (let tries = 0; tries < 100; tries++) {
    const blocks: Block[] = [];
    for (const a of shuffle(ACTIVITIES).slice(0, count)) {
      const len = pick([30, 60, 60, 90]);
      const open = freeStarts(blocks, len);
      if (open.length) blocks.push({ ...a, start: pick(open), len });
    }
    if (blocks.length === count) return blocks.sort((a, b) => a.start - b.start);
  }
  return [{ ...ACTIVITIES[0], start: 9 * 60, len: 60 }];
}

/** Start times (on the half hour) where a plan of `len` minutes fits without overlapping. */
export function freeStarts(day: Block[], len: number): number[] {
  const out: number[] = [];
  for (let t = DAY_START; t + len <= DAY_END; t += 30) if (day.every((b) => t + len <= b.start || t >= b.start + b.len)) out.push(t);
  return out;
}

type Q = { text: string; labels: string[]; hint: string; why?: string } | { text: string; yes: boolean; labels2?: [string, string]; hint: string; why: string };

export function makeQuestion(day: Block[], level: Level): Q {
  const b = pick(day);
  const i = day.indexOf(b);
  const otherTimes = shuffle(day.filter((x) => x !== b).map((x) => time12(x.start)));
  const kinds = level === 1 ? ['start', 'what'] : level === 2 ? ['start', 'next', 'howLong', 'end'] : level === 3 ? ['free', 'conflict', 'howLong', 'next', 'end'] : ['gap', 'late', 'together', 'latest', 'free', 'late'];
  const kind = pick(kinds);
  if (kind === 'what') {
    return { text: `What is planned at ${time12(b.start)}?`, labels: [b.name, ...shuffle(day.filter((x) => x !== b).map((x) => x.name)).slice(0, 3)], hint: `Find ${time12(b.start)} on the left side of the planner.` };
  }
  if (kind === 'next' && i < day.length - 1) {
    const n = day[i + 1];
    return { text: `What comes right after ${b.name}?`, labels: [n.name, ...shuffle(day.filter((x) => x !== n && x !== b).map((x) => x.name)).slice(0, 3)], hint: `Find ${b.name}, then look at the next line down.` };
  }
  if (kind === 'howLong') {
    const others = [b.len + 30, Math.max(30, b.len - 30), b.len + 60].filter((x) => x !== b.len);
    return { text: `How long is ${b.name}?`, labels: [...new Set([durationText(b.len), ...others.map(durationText)])], hint: `It starts at ${time12(b.start)} and ends at ${time12(b.start + b.len)}.` };
  }
  if (kind === 'end') {
    return { text: `What time does ${b.name} end?`, labels: [...new Set([time12(b.start + b.len), time12(b.start), time12(b.start + b.len + 30), time12(b.start + b.len - 30)])], hint: `Add ${durationText(b.len)} to ${time12(b.start)}.` };
  }
  if (kind === 'together') {
    const c = pick(day.filter((x) => x !== b));
    const total = b.len + c.len;
    return {
      text: `How much time do ${b.name} and ${c.name} take in all?`,
      labels: [total, total + 30, total - 30, total + 60].filter((x) => x > 0).map(durationText),
      hint: `${b.name} is ${durationText(b.len)}. Now find how long ${c.name} is, and add them.`,
      why: `${durationText(b.len)} plus ${durationText(c.len)} is ${durationText(total)}.`,
    };
  }
  // Plans with open time after them.
  const gaps = day.slice(0, -1).flatMap((x, k) => (day[k + 1].start > x.start + x.len ? [{ x, next: day[k + 1], open: day[k + 1].start - x.start - x.len }] : []));
  if (kind === 'gap' && gaps.length) {
    const g = pick(gaps);
    return {
      text: `How much free time is there between the end of ${g.x.name} and the start of ${g.next.name}?`,
      labels: [...new Set([g.open, g.open + 30, g.open + 60, g.open + g.x.len].map(durationText))],
      hint: `${g.x.name} ends at ${time12(g.x.start + g.x.len)}. ${g.next.name} starts at ${time12(g.next.start)}.`,
      why: `${time12(g.x.start + g.x.len)} to ${time12(g.next.start)} is ${durationText(g.open)}.`,
    };
  }
  if (kind === 'latest' && gaps.length) {
    const g = pick(gaps);
    const len = 20;
    const latest = g.next.start - len;
    return {
      text: `You need ${len} minutes to get to ${g.next.name}. What is the latest time you can leave?`,
      labels: [time12(latest), time12(g.next.start), time12(latest - 20), time12(g.next.start + len)],
      hint: `${g.next.name} starts at ${time12(g.next.start)}. Go back ${len} minutes.`,
      why: `${time12(g.next.start)} minus ${len} minutes is ${time12(latest)}.`,
    };
  }
  if (kind === 'late') {
    const k = randInt(0, day.length - 2);
    const [x, next] = [day[k], day[k + 1]];
    const open = next.start - x.start - x.len;
    // Half the time it fits, when there is any room at all.
    const over = open > 0 && chance(0.5) ? open - 15 : open + 15;
    const hits = over > open;
    const ends = time12(x.start + x.len + over);
    return {
      text: `${x.name} ends ${durationText(over)} late. Will it still be going when ${next.name} starts?`,
      yes: hits,
      labels2: ['Yes, it runs into it', 'No, there is time'],
      hint: `${x.name} should end at ${time12(x.start + x.len)}. Add ${durationText(over)}. ${next.name} starts at ${time12(next.start)}.`,
      why: `${hits ? 'Yes' : 'No'}. It would end at ${ends}, and ${next.name} starts at ${time12(next.start)}.`,
    };
  }
  if (kind === 'free') {
    const len = pick([60, 90]);
    const starts = freeStarts(day, len);
    if (starts.length) {
      const first = starts[0];
      const busy = day.map((x) => x.start).filter((t) => !starts.includes(t)).map(time12);
      return {
        text: `You need ${durationText(len)} to visit a friend. What is the earliest time you could start?`,
        labels: [...new Set([time12(first), ...shuffle(busy)])].slice(0, 4),
        hint: 'Look for the first open space that is long enough. Check that nothing starts before you’d finish.',
        why: `${time12(first)} to ${time12(first + len)} is free.`,
      };
    }
  }
  if (kind === 'conflict') {
    const t = DAY_START + randInt(0, 18) * 30;
    const len = 60;
    const clash = day.find((x) => t < x.start + x.len && t + len > x.start);
    return {
      text: `A friend asks you to meet at ${time12(t)} for one hour. Does that clash with your plans?`,
      yes: !!clash,
      hint: `Look at ${time12(t)} to ${time12(t + len)}. Is anything planned then?`,
      why: clash ? `Yes. ${clash.name} is from ${time12(clash.start)} to ${time12(clash.start + clash.len)}.` : `No. ${time12(t)} to ${time12(t + len)} is free.`,
    };
  }
  return { text: `What time does ${b.name} start?`, labels: [time12(b.start), ...otherTimes.slice(0, 3)], hint: `Find ${b.name} in the planner and look at the time next to it.` };
}

export default function Planner() {
  const { settings } = useSettings();
  const level = settings.executiveLevel;
  const set = useSet(() => {
    const day = makeDay(level + 3);
    const q = makeQuestion(day, level);
    return { day, q, opts: 'labels' in q ? makeOptions(q.labels) : null };
  });
  const { day, q, opts } = set.item;

  return (
    <TaskPage id="planner" intro="Read today’s planner. Answer the question.">
      <div className="planner" role="table" aria-label="Today’s planner">
        {day.map((b) => (
          <div key={b.name} className="planner-row" role="row">
            <span className="planner-time" role="cell">
              {time12(b.start)} – {time12(b.start + b.len)}
            </span>
            <span role="cell">
              {b.emoji} {b.name}
            </span>
          </div>
        ))}
      </div>
      <SetFrame set={set} noun="questions">
        {'labels' in q && opts ? (
          <Question
            key={set.n}
            module="planner"
            skill="planner"
            level={`L${level}, ${day.length} plans`}
            prompt={<p className="q-text">{q.text}</p>}
            say={q.text}
            logText={q.text}
            answerLabel={q.labels[0]}
            kind="choice"
            options={opts.options}
            answer={opts.answer}
            helps={choiceHelps({ hint: q.hint, options: opts.options, answer: opts.answer, why: q.why })}
            solvedExtra={q.why ? <p className="why">{q.why}</p> : undefined}
            onLogged={set.onLogged}
            onNext={set.next}
          />
        ) : (
          'yes' in q && (
            <Question
              key={set.n}
              module="planner"
              skill="planner"
              level={`L${level}, conflict`}
              prompt={<p className="q-text">{q.text}</p>}
              say={q.text}
              logText={q.text}
              answerLabel={q.yes ? 'Yes' : 'No'}
              kind="yesno"
              answer={q.yes}
              yesLabel={q.labels2?.[0] ?? 'Yes, it clashes'}
              noLabel={q.labels2?.[1] ?? 'No, I’m free'}
              helps={[
                { content: <p>{q.hint}</p>, say: q.hint },
                { content: <p>{q.hint} Check where each plan starts and ends.</p>, say: q.hint },
                { content: <p>{q.why}</p>, say: q.why },
              ]}
              solvedExtra={<p className="why">{q.why}</p>}
              onLogged={set.onLogged}
              onNext={set.next}
            />
          )
        )}
      </SetFrame>
    </TaskPage>
  );
}
