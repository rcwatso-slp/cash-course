import { useEffect, useState, type FormEvent } from 'react';
import { ReadAloud } from '../../components/ReadAloud';
import { TaskPage } from '../../hub/Drill';
import type { SrtTarget } from '../../hub/types';
import { logChoice } from '../../lib/log';
import { useSettings } from '../../lib/settings';
import { getRuns, inOrder, isDue, newTarget, recordProbe, saveRuns, SRT_EXAMPLES, SRT_INTERVALS, startRun, withRun, type SrtRun } from '../../lib/srt';
import { clock, spokenDuration, useNow } from '../../lib/timers';

/** The current patient's questions in this session, kept in sync across the page and the banner. */
function useSrtRuns() {
  const { settings, activeId } = useSettings();
  const [all, setAll] = useState(getRuns);
  useEffect(() => {
    const sync = () => setAll(getRuns());
    window.addEventListener('srt-change', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('srt-change', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);
  // A question that was removed (here or in settings) drops out of the session.
  const runs = all.filter((r) => r.profileId === activeId && settings.srtTargets.some((t) => t.id === r.targetId));
  return {
    runs,
    put: (...changed: SrtRun[]) => saveRuns(changed.reduce(withRun, getRuns())),
    clear: () => saveRuns(getRuns().filter((r) => r.profileId !== activeId)),
  };
}

/** Taps this soon after a question appears are ignored: they were meant for whatever was there before. */
const TAP_GUARD_MS = 600;

/** Which question to ask now, and what happens when it is marked. Used on the page and over other activities. */
function useAsker(visible: boolean) {
  const { settings, activeId } = useSettings();
  const targets = settings.srtTargets;
  const session = useSrtRuns();
  const [missedId, setMissedId] = useState<string | null>(null);
  const running = inOrder(session.runs);
  const now = useNow(running.length > 0, 500);

  const missed = targets.find((t) => t.id === missedId);
  const due = running.filter((r) => isDue(r, now));
  const asking = missed ? undefined : due[0];
  const target = targets.find((t) => t.id === asking?.targetId);

  const askKey = asking && visible ? `${asking.targetId}-${asking.probes.length}` : '';
  const [askedAt, setAskedAt] = useState(Date.now());
  useEffect(() => {
    if (askKey) setAskedAt(Date.now());
  }, [askKey]);

  // Switching patients, or going to or from the Spaced Retrieval page, must not carry over a missed answer.
  useEffect(() => setMissedId(null), [activeId, visible]);

  function mark(correct: boolean) {
    if (!asking || !target || Date.now() - askedAt < TAP_GUARD_MS) return;
    const next = recordProbe(asking, correct);
    const { interval } = next.probes[next.probes.length - 1];
    logChoice({
      nickname: settings.nickname,
      module: 'spaced-retrieval',
      skill: 'srt',
      level: interval === 0 ? 'Right away' : spokenDuration(interval),
      question: target.question,
      answer: correct ? 'Recalled' : 'Missed',
      correct,
      seconds: Math.round((Date.now() - askedAt) / 1000),
    });
    session.put(next);
    setMissedId(correct ? null : target.id);
  }

  return { ...session, running, now, due, asking, target, missed, mark, clearMissed: () => setMissedId(null) };
}

/** The question, with the clinician's two marks. */
function AskCard({ target, more, onMark }: { target: SrtTarget; more: number; onMark: (correct: boolean) => void }) {
  return (
    <>
      {more > 0 && <p className="muted small">{more} more ready after this one</p>}
      <div className="q-prompt">
        <p className="q-text srt-question">{target.question}</p>
        <ReadAloud text={target.question} />
      </div>
      <div className="scored">
        <p className="scored-label">Clinician: answer is “{target.answer}”</p>
        <div className="yesno">
          <button className="big-choice good-choice" onClick={() => onMark(true)}>
            ✓ Recalled
          </button>
          <button className="big-choice" onClick={() => onMark(false)}>
            ✗ Missed or needed help
          </button>
        </div>
      </div>
    </>
  );
}

/** After a miss: give the answer and have them say it. */
function MissedCard({ target, onDone }: { target: SrtTarget; onDone: () => void }) {
  return (
    <>
      <p className="q-text">{target.question}</p>
      <p className="srt-answer">{target.answer}</p>
      <p>Say it with me: “{target.answer}.” Then say it once more on your own.</p>
      <ReadAloud text={`${target.question} ${target.answer}. Say it with me: ${target.answer}.`} />
      <button className="primary" onClick={onDone}>
        They said it. Keep going →
      </button>
    </>
  );
}

/**
 * While spaced-retrieval questions are running, every other page shows the time left in a strip at the top,
 * and asks the question right there, over the bottom of the activity. Nothing changes page, so the patient keeps their place.
 */
export function SrtOverlay({ onPage }: { onPage: boolean }) {
  const [later, setLater] = useState(false);
  const { running, now, due, target, missed, mark, clearMissed } = useAsker(!onPage && !later);
  const nothingDue = due.length === 0;
  useEffect(() => {
    if (nothingDue) setLater(false); // "Later" lasts until these have been asked
  }, [nothingDue]);

  if (onPage || (running.length === 0 && !missed)) return null;
  const open = !later && (!!missed || !!target);
  return (
    <>
      <div className={`srt-banner ${due.length ? 'due' : ''}`}>
        {due.length === 0 ? (
          <>⏱️ Spaced retrieval: next question {running[0]?.dueAt ? `in ${clock((running[0].dueAt - now) / 1000)}` : 'soon'}</>
        ) : (
          <>
            ⏱️ {due.length === 1 ? '1 spaced-retrieval question' : `${due.length} spaced-retrieval questions`} ready
            {later && (
              <button className="button" onClick={() => setLater(false)}>
                Ask now
              </button>
            )}
          </>
        )}
      </div>
      {open && (
        <section className="srt-sheet" aria-label="Spaced retrieval question" aria-live="polite">
          <div className="srt-sheet-inner">
            {missed ? (
              <MissedCard target={missed} onDone={clearMissed} />
            ) : (
              <>
                <AskCard target={target!} more={due.length - 1} onMark={mark} />
                <button className="link-btn" onClick={() => setLater(true)}>
                  Ask later
                </button>
              </>
            )}
          </div>
        </section>
      )}
    </>
  );
}

export default function SpacedRetrieval() {
  const { settings, activeId } = useSettings();
  const { runs, put, clear, running, now, due, asking, target, missed, mark, clearMissed } = useAsker(true);
  const [finished, setFinished] = useState<{ run: SrtRun; question: string }[] | null>(null);
  useEffect(() => setFinished(null), [activeId]);

  function finish() {
    setFinished(runs.map((run) => ({ run, question: settings.srtTargets.find((t) => t.id === run.targetId)!.question })));
    clear();
    clearMissed();
  }

  if (finished) {
    return (
      <TaskPage id="spaced-retrieval">
        <Summary results={finished} />
        <button className="primary" onClick={() => setFinished(null)}>
          Start another session
        </button>
      </TaskPage>
    );
  }

  return (
    <TaskPage
      id="spaced-retrieval"
      intro={runs.length === 0 ? 'We will practice important facts. I will ask you again and again, with more time in between.' : undefined}
    >
      {missed ? (
        <div className="question srt-card">
          <MissedCard target={missed} onDone={clearMissed} />
        </div>
      ) : asking && target ? (
        <div className="question srt-card">
          <AskCard target={target} more={due.length - 1} onMark={mark} />
        </div>
      ) : running.length > 0 ? (
        <div className="question srt-card">
          <p className="muted">Next question in</p>
          <p className="big-timer" aria-live="off">
            {clock(((running[0].dueAt ?? now) - now) / 1000)}
          </p>
          <p>Talk about something else or do another task. You can leave this page. The question will come up in whatever activity you’re doing.</p>
        </div>
      ) : (
        runs.length > 0 && (
          <div className="question srt-card">
            <p className="q-text">Every question is stopped. Start one again below, or finish to see the summary.</p>
          </div>
        )
      )}
      <QuestionList
        key={activeId}
        runs={runs}
        askingId={asking?.targetId ?? null}
        now={now}
        onStart={(ids) => put(...ids.map((id, i) => startRun(activeId, id, Date.now() + i)))}
        onChange={(run) => put(run)}
        onFinish={finish}
      />
    </TaskPage>
  );
}

/** Every question for this patient: start, stop, add and edit, before or during a session. Same list as in settings. */
function QuestionList({ runs, askingId, now, onStart, onChange, onFinish }: {
  runs: SrtRun[];
  askingId: string | null;
  now: number;
  onStart: (targetIds: string[]) => void;
  onChange: (run: SrtRun) => void;
  onFinish: () => void;
}) {
  const { settings, update } = useSettings();
  const targets = settings.srtTargets;
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const inSession = runs.length > 0;
  const notStarted = targets.filter((t) => !runs.some((r) => r.targetId === t.id));
  const active = runs.filter((r) => !r.stopped).length;

  return (
    <section className="question srt-list" aria-label="Questions">
      <div className="srt-list-head">
        <h2>{inSession ? `${active} question${active === 1 ? '' : 's'} running` : 'Questions'}</h2>
        {inSession && (
          <button className="button" onClick={onFinish}>
            Finish for today
          </button>
        )}
      </div>
      <p className="muted small">
        {targets.length === 0
          ? `No questions yet for ${settings.nickname || 'this patient'}. Type the question you want to ask and the answer you want back.`
          : 'Start with one question. To make it harder, start or add more at any time. Each one has its own timer.'}
      </p>

      <ul className="srt-rows">
        {targets.map((t) => {
          const run = runs.find((r) => r.targetId === t.id);
          if (editingId === t.id)
            return (
              <li key={t.id}>
                <TargetForm
                  start={t}
                  onSave={(question, answer) => {
                    update({ srtTargets: targets.map((x) => (x.id === t.id ? { ...x, question, answer } : x)) });
                    setEditingId(null);
                  }}
                  onCancel={() => setEditingId(null)}
                  onRemove={() => {
                    if (!window.confirm(`Remove “${t.question}”? Answers already recorded are kept.`)) return;
                    update({ srtTargets: targets.filter((x) => x.id !== t.id) });
                    setEditingId(null);
                  }}
                />
              </li>
            );
          return (
            <li key={t.id} className={run && !run.stopped ? 'on' : ''}>
              <div className="srt-row-text">
                <b>{t.question}</b>
                {/* The answer would give it away once practice starts. */}
                {!inSession && <span className="muted"> → {t.answer}</span>}
                {run && <RunStatus run={run} asking={askingId === t.id} now={now} />}
              </div>
              <div className="srt-row-buttons">
                {!run ? (
                  <button className="primary" onClick={() => onStart([t.id])}>
                    Start
                  </button>
                ) : run.stopped ? (
                  <button className="button" onClick={() => onChange({ ...run, stopped: false, dueAt: Date.now() })}>
                    Start again
                  </button>
                ) : (
                  <>
                    {!isDue(run, now) && (
                      <button className="button" onClick={() => onChange({ ...run, dueAt: Date.now() })}>
                        Ask now
                      </button>
                    )}
                    <button className="button" onClick={() => onChange({ ...run, stopped: true })}>
                      Stop
                    </button>
                  </>
                )}
                <button className="button" onClick={() => setEditingId(t.id)} aria-label={`Edit: ${t.question}`}>
                  Edit
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {adding || targets.length === 0 ? (
        <TargetForm
          examples={SRT_EXAMPLES.filter((ex) => !targets.some((t) => t.question === ex.question))}
          onSave={(question, answer, startNow) => {
            const t = newTarget(question, answer);
            update({ srtTargets: [...targets, t] });
            if (startNow) onStart([t.id]);
          }}
          onCancel={targets.length > 0 ? () => setAdding(false) : undefined}
        />
      ) : (
        <div className="button-row">
          <button className="button" onClick={() => setAdding(true)}>
            + Add a question
          </button>
          {notStarted.length > 1 && (
            <button className="button" onClick={() => onStart(notStarted.map((t) => t.id))}>
              Start all {notStarted.length}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

/** Type a question and its answer. Used to add a new one, or to edit one (when `start` is given). */
function TargetForm({ start, examples = [], onSave, onCancel, onRemove }: {
  start?: SrtTarget;
  examples?: Omit<SrtTarget, 'id'>[];
  onSave: (question: string, answer: string, startNow: boolean) => void;
  onCancel?: () => void;
  onRemove?: () => void;
}) {
  const [question, setQuestion] = useState(start?.question ?? '');
  const [answer, setAnswer] = useState(start?.answer ?? '');
  const ready = question.trim() !== '' && answer.trim() !== '';

  function save(startNow: boolean) {
    if (!ready) return;
    onSave(question.trim(), answer.trim(), startNow);
    if (!start) {
      setQuestion('');
      setAnswer('');
    }
  }

  return (
    <form
      className="srt-form"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        save(!start);
      }}
    >
      <label>
        Question
        <input className="text-input" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Type the question you will ask" autoComplete="off" />
      </label>
      <label>
        Answer
        <input className="text-input" value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Type the answer you want back" autoComplete="off" />
      </label>
      <div className="button-row">
        <button type="submit" className="primary" disabled={!ready}>
          {start ? 'Save' : 'Add and start'}
        </button>
        {!start && (
          <button type="button" className="button" disabled={!ready} onClick={() => save(false)}>
            Add for later
          </button>
        )}
        {onCancel && (
          <button type="button" className="button" onClick={onCancel}>
            {start ? 'Cancel' : 'Close'}
          </button>
        )}
        {onRemove && (
          <button type="button" className="button danger" onClick={onRemove}>
            Remove
          </button>
        )}
      </div>
      {examples.length > 0 && (
        <p className="muted small srt-examples">
          Ideas:{' '}
          {examples.map((ex) => (
            <button type="button" key={ex.question} className="link-btn" onClick={() => (setQuestion(ex.question), setAnswer(ex.answer))}>
              {ex.question}
            </button>
          ))}
        </p>
      )}
    </form>
  );
}

const recalled = (run: SrtRun) => run.probes.filter((p) => p.correct).length;

function RunStatus({ run, asking, now }: { run: SrtRun; asking: boolean; now: number }) {
  const wait = run.index < 0 ? 0 : SRT_INTERVALS[run.index];
  return (
    <span className="srt-stats">
      <b>{run.stopped ? 'Stopped' : asking ? 'Asking now' : isDue(run, now) ? 'Up next' : `In ${clock((run.dueAt! - now) / 1000)}`}</b>
      <span>Wait: {wait ? spokenDuration(wait) : 'none yet'}</span>
      <span>Longest recalled: {run.best ? spokenDuration(run.best) : '—'}</span>
      <span>
        {run.probes.length ? `${recalled(run)} of ${run.probes.length} recalled` : 'Not asked yet'}
      </span>
    </span>
  );
}

function Summary({ results }: { results: { run: SrtRun; question: string }[] }) {
  return (
    <div className="question">
      <h2>Spaced retrieval summary</h2>
      {results.map(({ run, question }) => (
        <div key={run.targetId} className="srt-result">
          <p className="q-text">{question}</p>
          <p>
            Longest time recalled: <b>{run.best ? spokenDuration(run.best) : 'not yet past right away'}</b>. Asked {run.probes.length}{' '}
            time{run.probes.length === 1 ? '' : 's'}, {recalled(run)} recalled.
          </p>
          <ol className="steps-list">
            {run.probes.map((p, i) => (
              <li key={i}>
                {p.interval ? `After ${spokenDuration(p.interval)}` : 'Right away'}: {p.correct ? '✓ recalled' : '✗ missed'}
              </li>
            ))}
          </ol>
        </div>
      ))}
      <p className="muted">Each answer is saved in This visit and the CSV export.</p>
    </div>
  );
}
