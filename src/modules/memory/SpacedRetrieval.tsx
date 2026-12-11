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

/** Shown at the top of every page while spaced-retrieval questions are running. */
export function SrtBanner({ onPage }: { onPage: boolean }) {
  const { runs } = useSrtRuns();
  const running = inOrder(runs);
  const now = useNow(running.length > 0, 1000);
  if (onPage || running.length === 0) return null;
  const due = running.filter((r) => isDue(r, now)).length;
  return due > 0 ? (
    <a className="srt-banner due" href="#/spaced-retrieval">
      ⏱️ Time to ask {due === 1 ? 'a spaced-retrieval question' : `${due} spaced-retrieval questions`} → Go
    </a>
  ) : (
    <a className="srt-banner" href="#/spaced-retrieval">
      ⏱️ Spaced retrieval: next question in {clock(((running[0].dueAt ?? now) - now) / 1000)}
    </a>
  );
}

export default function SpacedRetrieval() {
  const { settings, activeId } = useSettings();
  const targets = settings.srtTargets;
  const { runs, put, clear } = useSrtRuns();
  const [missedId, setMissedId] = useState<string | null>(null);
  const [finished, setFinished] = useState<{ run: SrtRun; question: string }[] | null>(null);
  const running = inOrder(runs);
  const now = useNow(running.length > 0, 500);
  const targetOf = (r?: SrtRun) => targets.find((t) => t.id === r?.targetId);

  const missed = targets.find((t) => t.id === missedId);
  const due = running.filter((r) => isDue(r, now));
  const asking = missed ? undefined : due[0];
  const target = targetOf(asking);

  const askKey = asking ? `${asking.targetId}-${asking.probes.length}` : '';
  const [askedAt, setAskedAt] = useState(Date.now());
  useEffect(() => {
    if (askKey) setAskedAt(Date.now());
  }, [askKey]);

  // Switching patients on this page must not carry over the last patient's screen.
  useEffect(() => {
    setMissedId(null);
    setFinished(null);
  }, [activeId]);

  function mark(correct: boolean) {
    if (!asking || !target) return;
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
    put(next);
    setMissedId(correct ? null : target.id);
  }

  function finish() {
    setFinished(runs.map((run) => ({ run, question: targetOf(run)!.question })));
    clear();
    setMissedId(null);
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
          <p className="q-text">{missed.question}</p>
          <p className="srt-answer">{missed.answer}</p>
          <p>Say it with me: “{missed.answer}.” Then say it once more on your own.</p>
          <ReadAloud text={`${missed.question} ${missed.answer}. Say it with me: ${missed.answer}.`} />
          <button className="primary" onClick={() => setMissedId(null)}>
            They said it. Keep going →
          </button>
        </div>
      ) : asking && target ? (
        <div className="question srt-card">
          {due.length > 1 && <p className="muted small">{due.length - 1} more ready after this one</p>}
          <div className="q-prompt">
            <p className="q-text srt-question">{target.question}</p>
            <ReadAloud text={target.question} />
          </div>
          <div className="scored">
            <p className="scored-label">Clinician: answer is “{target.answer}”</p>
            <div className="yesno">
              <button className="big-choice good-choice" onClick={() => mark(true)}>
                ✓ Recalled
              </button>
              <button className="big-choice" onClick={() => mark(false)}>
                ✗ Missed or needed help
              </button>
            </div>
          </div>
        </div>
      ) : running.length > 0 ? (
        <div className="question srt-card">
          <p className="muted">Next question in</p>
          <p className="big-timer" aria-live="off">
            {clock(((running[0].dueAt ?? now) - now) / 1000)}
          </p>
          <p>Talk about something else or do another task. You can leave this page. A reminder shows at the top when it’s time.</p>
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
