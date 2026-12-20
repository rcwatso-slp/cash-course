import { useEffect, useState } from 'react';
import { KnownPeopleEditor } from '../../components/KnownPeopleEditor';
import { Question } from '../../components/Question';
import { ReadAloud } from '../../components/ReadAloud';
import { PEOPLE } from '../../data/hub/mental';
import { TaskPage } from '../../hub/Drill';
import { makeOptions } from '../../hub/helps';
import type { Level } from '../../hub/types';
import { getPeople, type KnownPerson } from '../../lib/people';
import { pick, shuffle } from '../../lib/random';
import { useSettings } from '../../lib/settings';
import { clock, useNow } from '../../lib/timers';

interface Person {
  key: string;
  name: string;
  /** A made-up person's job, or how the patient knows a real one. */
  role: string;
  photo: string;
  /** Shown only if the photo can't load. */
  emoji: string;
}

type Who = 'practice' | 'known';

const COUNT: Record<Level, number> = { 1: 2, 2: 3, 3: 4, 4: 6 };
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Each name has its own photo, so a person always looks the same. */
export const faceUrl = (name: string) => `./faces/${name.toLowerCase()}.jpg`;

/** Made-up people whose jobs start with different letters. */
function meet(n: number): Person[] {
  const chosen: typeof PEOPLE = [];
  for (const p of shuffle(PEOPLE)) if (chosen.length < n && chosen.every((c) => c.role[0] !== p.role[0])) chosen.push(p);
  return chosen.map((p) => {
    const name = pick(p.names);
    return { key: name, name, role: p.role, photo: faceUrl(name), emoji: p.emoji };
  });
}

const fromKnown = (list: KnownPerson[], n: number): Person[] =>
  shuffle(list)
    .slice(0, n)
    .map((p) => ({ key: p.id, name: p.name, role: p.who, photo: p.photo, emoji: '🙂' }));

type Phase = 'study' | 'wait' | 'test' | 'done';

function Face({ person, big }: { person: Person; big?: boolean }) {
  const [broken, setBroken] = useState(false);
  if (broken)
    return (
      <span className={big ? 'big-picture' : 'person-face'} aria-hidden="true">
        {person.emoji}
      </span>
    );
  return <img className={big ? 'face-photo big' : 'face-photo'} src={person.photo} alt="" onError={() => setBroken(true)} />;
}

export default function NamesFaces() {
  const { settings, activeId } = useSettings();
  const level = settings.memoryLevel;
  const [known, setKnown] = useState(() => getPeople(activeId));
  const [who, setWho] = useState<Who>('practice');
  const [editing, setEditing] = useState(known.length === 0);
  const [people, setPeople] = useState(() => meet(COUNT[level]));
  const [phase, setPhase] = useState<Phase>('study');
  const [order, setOrder] = useState<Person[]>([]);
  const [i, setI] = useState(0);
  const [right, setRight] = useState(0);
  const [endAt, setEndAt] = useState(0);
  const now = useNow(phase === 'wait', 500);

  useEffect(() => {
    if (phase === 'wait' && now >= endAt) setPhase('test');
  }, [phase, now, endAt]);

  function deal(w = who, list = known) {
    setWho(w);
    setPeople(w === 'known' ? fromKnown(list, COUNT[level]) : meet(COUNT[level]));
    setPhase('study');
  }

  function start() {
    setOrder(shuffle(people));
    setI(0);
    setRight(0);
    if (settings.recallDelay > 0) {
      setEndAt(Date.now() + Math.min(settings.recallDelay, 120) * 1000);
      setPhase('wait');
    } else setPhase('test');
  }

  const real = who === 'known';
  const introduce = (p: Person) => (real ? `This is ${p.name}${p.role ? `, ${p.role}` : ''}.` : `This is ${cap(p.role)} ${p.name}.`);
  const current = order[i];
  // Names to choose from: everyone just met, plus a few others.
  const options = current ? optionsFor(current, people, level === 4 ? 6 : 4) : null;
  // At level 4 the question leaves out the job, which is a strong clue.
  const ask = real ? 'Who is this?' : level === 4 ? 'What is this person’s name?' : `What is this ${current?.role}’s name?`;

  return (
    <TaskPage id="names-pictures" intro={real ? 'Look at each person. Say the name and who they are to you.' : 'Link each name to the person’s job. Doctor Dana: D and D.'}>
      {(phase === 'study' || phase === 'done') && (
        <div className="mode-toggle" role="group" aria-label="Which people">
          <button aria-pressed={!real} onClick={() => deal('practice')}>
            New people
          </button>
          <button aria-pressed={real} onClick={() => deal('known')}>
            People you know
          </button>
        </div>
      )}

      {phase === 'study' && (
        <>
          {people.length > 0 ? (
            <div className="question">
              <div className="q-prompt">
                <p className="q-text">{real ? 'Look at these people. Say each name out loud.' : 'Meet these people. Say each name out loud.'}</p>
                <ReadAloud text={people.map(introduce).join(' ')} />
              </div>
              <div className="people-row">
                {people.map((p) => (
                  <div key={p.key} className="person-card">
                    <Face person={p} />
                    <b className="person-name">{p.name}</b>
                    {p.role && <span className="muted">{real ? p.role : `the ${p.role}`}</span>}
                    {!real && (
                      <span className="person-link">
                        {cap(p.role)} {p.name}
                      </span>
                    )}
                  </div>
                ))}
              </div>
              {!real && <p className="muted small">Tip: the name starts with the same letter as the job.</p>}
              <button className="primary next-btn" onClick={start}>
                I’m ready →
              </button>
            </div>
          ) : (
            <div className="question">
              <p className="q-text">No photos yet.</p>
              <p>Add photos below of people this patient knows: family, friends, a roommate or staff.</p>
            </div>
          )}
          {real && (
            <details className="clinician-check" open={editing} onToggle={(e) => setEditing(e.currentTarget.open)}>
              <summary>Clinician: add or change photos ({known.length})</summary>
              <KnownPeopleEditor
                onChange={(list) => {
                  setKnown(list);
                  deal('known', list);
                }}
              />
            </details>
          )}
        </>
      )}

      {phase === 'wait' && (
        <div className="question srt-card">
          <p className="q-text">Let’s wait a little before I ask.</p>
          <p className="big-timer">{clock((endAt - now) / 1000)}</p>
          <p>Talk about something else for a moment.</p>
          <button className="button" onClick={() => setPhase('test')}>
            Skip the wait
          </button>
        </div>
      )}

      {phase === 'test' && current && options && (
        <>
          <p className="set-progress">
            Person {i + 1} of {order.length}
          </p>
          <Question
            key={`${current.key}-${i}`}
            module="names-pictures"
            skill="nameFace"
            level={`${people.length} ${real ? 'known ' : ''}${people.length === 1 ? 'person' : 'people'}`}
            prompt={
              <div className="picture-prompt">
                <Face key={current.key} person={current} big />
                <p className="q-text">{ask}</p>
              </div>
            }
            say={ask}
            logText={real ? `Photo of ${current.name}${current.role ? ` (${current.role})` : ''}` : `${cap(current.role)} ${current.name}`}
            answerLabel={current.name}
            helpNames={[real ? 'Who it is' : 'Job link', 'First sound', 'Name']}
            helps={[
              real
                ? current.role
                  ? { content: <p>How you know this person: <b>{current.role}</b>.</p>, say: `How you know this person: ${current.role}.` }
                  : { content: <p>Look at the face. Where do you see this person?</p>, say: 'Look at the face. Where do you see this person?' }
                : { content: <p>Think of the job: <b>{current.role}</b>. The name starts with the same letter.</p>, say: `Think of the job: ${current.role}. The name starts with the same letter.` },
              { content: <p className="sound-cue">It starts with <b>“{current.name.slice(0, 2)}…”</b></p>, say: `It starts with ${current.name.slice(0, 2)}.` },
              real
                ? { content: <p className="model-word">{current.name}</p>, say: `This is ${current.name}.` }
                : { content: <p className="model-word">{cap(current.role)} {current.name}</p>, say: `${cap(current.role)} ${current.name}.` },
            ]}
            {...(settings.responseMode === 'spoken'
              ? { kind: 'scored' as const }
              : settings.responseMode === 'typed'
                ? { kind: 'text' as const, accepted: [current.name], inputLabel: 'Name' }
                : { kind: 'choice' as const, options: options.options, answer: options.answer })}
            onLogged={(t) => t.independent && setRight((x) => x + 1)}
            onNext={() => (i + 1 < order.length ? setI(i + 1) : setPhase('done'))}
          />
        </>
      )}

      {phase === 'done' && (
        <div className="question">
          <h2>Done</h2>
          <p className="q-text">
            You remembered <b>{right}</b> of {order.length} on your own.
          </p>
          <button className="primary next-btn" onClick={() => deal()} autoFocus>
            {real ? 'Practice again →' : 'Meet new people →'}
          </button>
        </div>
      )}
    </TaskPage>
  );
}

const optionCache = new Map<string, ReturnType<typeof makeOptions>>();
function optionsFor(p: Person, group: Person[], count: number) {
  const key = `${p.key}|${p.name}|${count}|${group.map((g) => g.name).join(',')}`;
  if (!optionCache.has(key)) {
    // Two people can share a name, so names are compared, not people.
    const others = shuffle([...new Set(group.map((g) => g.name))].filter((n) => n !== p.name));
    const extra = shuffle(PEOPLE.flatMap((x) => x.names).filter((n) => n !== p.name && !others.includes(n)));
    optionCache.set(key, makeOptions([p.name, ...others, ...extra].slice(0, count)));
  }
  return optionCache.get(key)!;
}
