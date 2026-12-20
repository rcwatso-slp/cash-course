import { useEffect, useRef, useState } from 'react';
import { ReadAloud } from '../../components/ReadAloud';
import { TaskPage } from '../../hub/Drill';
import { logChoice } from '../../lib/log';
import { makeGoRound, scoreGo, type GoRound } from '../../lib/planGames';
import { useSettings } from '../../lib/settings';

type Phase = 'ready' | 'running' | 'newRule' | 'done';

/** Go/no-go: tap fast for most pictures, hold back for the stop picture. */
export default function StopAndGo() {
  const { settings } = useSettings();
  const level = settings.executiveLevel;
  const [round, setRound] = useState<GoRound>(() => makeGoRound(level));
  const [slower, setSlower] = useState(level <= 2);
  const [phase, setPhase] = useState<Phase>('ready');
  const [idx, setIdx] = useState(0);
  const [showing, setShowing] = useState(true);
  const [flash, setFlash] = useState<'good' | 'bad' | null>(null);
  const taps = useRef<(number | null)[]>([]);
  const shownAt = useRef(0);
  const startAt = useRef(0);
  const speed = slower ? 1.5 : 1;

  // The clock: show a picture, pause, next picture.
  useEffect(() => {
    if (phase !== 'running') return;
    if (showing) shownAt.current = Date.now();
    const t = setTimeout(
      () => {
        if (showing) return setShowing(false);
        setFlash(null);
        const next = idx + 1;
        if (next >= round.items.length) return finish();
        setIdx(next);
        setShowing(true);
        if (round.items[next].newRule) setPhase('newRule');
      },
      (showing ? round.showMs : round.gapMs) * speed,
    );
    return () => clearTimeout(t);
  }, [phase, idx, showing]);

  function tap() {
    if (phase !== 'running' || taps.current[idx] != null) return;
    taps.current[idx] = Date.now() - shownAt.current;
    setFlash(round.items[idx].go ? 'good' : 'bad');
  }

  // The space bar works too, for a keyboard or switch.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' && phase === 'running') {
        e.preventDefault();
        tap();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  function start() {
    taps.current = Array(round.items.length).fill(null);
    startAt.current = Date.now();
    setIdx(0);
    setShowing(true);
    setFlash(null);
    setPhase('running');
  }

  function finish() {
    setPhase('done');
    const s = scoreGo(round.items, taps.current);
    logChoice({
      nickname: settings.nickname,
      module: 'stop-and-go',
      skill: 'inhibition',
      level: `L${level}${slower ? ', slower' : ''}, ${round.items.length} pictures`,
      question: round.rule,
      answer: `${s.falseTaps} of ${s.stops} stops tapped, ${s.misses} of ${s.goes} missed, ${s.avgMs} ms average`,
      correct: s.falseTaps <= 1,
      independent: s.falseTaps <= 1 && s.misses <= Math.round(s.goes * 0.1),
      attempts: 1,
      seconds: Math.round((Date.now() - startAt.current) / 1000),
    });
  }

  function again() {
    setRound(makeGoRound(level));
    setPhase('ready');
  }

  const item = round.items[idx];
  const score = phase === 'done' ? scoreGo(round.items, taps.current) : null;

  return (
    <TaskPage id="stop-and-go" intro="Tap as fast as you can, but hold back when the rule says stop.">
      {phase === 'ready' && (
        <div className="question">
          <div className="task-intro">
            <p className="q-text big-q">{round.rule}</p>
            <ReadAloud text={round.rule} />
          </div>
          <p className="muted">
            {round.items.length} pictures. Tap the big button (or press the space bar).
          </p>
          <label className="check-line">
            <input type="checkbox" checked={slower} onChange={(e) => setSlower(e.target.checked)} /> Slower pictures
          </label>
          <button className="primary next-btn" onClick={start} autoFocus>
            Start
          </button>
        </div>
      )}

      {phase === 'newRule' && (
        <div className="question go-rule">
          <div className="task-intro">
            <p className="q-text big-q">{item.newRule}</p>
            <ReadAloud text={item.newRule!} />
          </div>
          <button className="primary next-btn" onClick={() => setPhase('running')} autoFocus>
            Go on
          </button>
        </div>
      )}

      {phase === 'running' && (
        <>
          <p className="set-progress">
            {idx + 1} of {round.items.length}
          </p>
          <button type="button" className={`go-pad ${flash ?? ''}`} onPointerDown={tap} aria-label="Tap">
            <span className="go-show" aria-live="off">
              {showing ? item.show : ''}
            </span>
            <span className="go-flash">{flash === 'good' ? '✓' : flash === 'bad' ? '✗ Hold back!' : ''}</span>
          </button>
        </>
      )}

      {phase === 'done' && score && (
        <div className="question">
          <p className="q-text">Done!</p>
          <ul className="go-results">
            <li>
              Tapped for <b>{score.hits}</b> of {score.goes} go pictures{score.misses ? ` (missed ${score.misses})` : ''}.
            </li>
            <li>
              Held back for <b>{score.stops - score.falseTaps}</b> of {score.stops} stop pictures.
            </li>
            {score.hits > 0 && (
              <li>
                Average speed: <b>{(score.avgMs / 1000).toFixed(2)}</b> seconds.
              </li>
            )}
          </ul>
          <button className="primary next-btn" onClick={again} autoFocus>
            Play again →
          </button>
        </div>
      )}
    </TaskPage>
  );
}
