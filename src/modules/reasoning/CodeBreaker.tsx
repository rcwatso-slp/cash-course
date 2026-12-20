import { useState } from 'react';
import { TaskPage } from '../../hub/Drill';
import { logChoice } from '../../lib/log';
import { CODE_LEVELS, FRUITS, makeCode, markSpots, scoreGuess, type SpotMark } from '../../lib/reasonGames';
import { useSettings } from '../../lib/settings';

const MARK_TEXT: Record<SpotMark, string> = { right: '✓', moved: '↔', no: '✗' };
const MARK_NAME: Record<SpotMark, string> = { right: 'right spot', moved: 'in the code, wrong spot', no: 'not in the code' };

/** Like Mastermind, with fruit: guess the hidden code, and use what each guess tells you. */
export default function CodeBreaker() {
  const { settings } = useSettings();
  const level = settings.reasoningLevel;
  const cfg = CODE_LEVELS[level];
  const fruits = FRUITS.slice(0, cfg.kinds);
  const [code, setCode] = useState(() => makeCode(level));
  const [guesses, setGuesses] = useState<number[][]>([]);
  const [current, setCurrent] = useState<(number | null)[]>(() => Array(cfg.length).fill(null));
  const [shown, setShown] = useState<number[]>([]);
  const [startAt, setStartAt] = useState(Date.now());

  const last = guesses[guesses.length - 1];
  const won = !!last && scoreGuess(code, last).right === cfg.length;
  const lost = !won && guesses.length >= cfg.tries;
  const over = won || lost;
  const full = current.every((x) => x !== null);

  function newGame() {
    setCode(makeCode(level));
    setGuesses([]);
    setCurrent(Array(cfg.length).fill(null));
    setShown([]);
    setStartAt(Date.now());
  }

  function addFruit(f: number) {
    setCurrent((cur) => {
      const i = cur.findIndex((x, k) => x === null && !shown.includes(k));
      if (i < 0) return cur;
      const next = [...cur];
      next[i] = f;
      return next;
    });
  }

  function clearSpot(i: number) {
    if (shown.includes(i)) return;
    const next = [...current];
    next[i] = null;
    setCurrent(next);
  }

  function tryIt() {
    if (!full) return;
    const g = current as number[];
    const all = [...guesses, g];
    setGuesses(all);
    // Keep the spots the hint showed. Clear the rest for the next guess.
    setCurrent(current.map((x, i) => (shown.includes(i) ? x : null)));
    const solved = scoreGuess(code, g).right === cfg.length;
    if (solved || all.length >= cfg.tries)
      logChoice({
        nickname: settings.nickname,
        module: 'code-breaker',
        skill: 'codeBreaking',
        level: `L${level}, ${cfg.length} fruits from ${cfg.kinds}${cfg.repeats ? ', repeats' : ''}`,
        question: `Find the code in ${cfg.tries} tries`,
        answer: solved ? `Solved in ${all.length} ${all.length === 1 ? 'try' : 'tries'}${shown.length ? `, ${shown.length} ${shown.length === 1 ? 'hint' : 'hints'}` : ''}` : 'Not solved',
        correct: solved,
        independent: solved && shown.length === 0,
        helpLevel: shown.length ? 1 : 0,
        attempts: all.length,
        seconds: Math.round((Date.now() - startAt) / 1000),
      });
  }

  function hint() {
    const i = code.findIndex((_, k) => !shown.includes(k) && !guesses.some((g) => g[k] === code[k]));
    const spot = i >= 0 ? i : code.findIndex((_, k) => !shown.includes(k));
    if (spot < 0) return;
    setShown([...shown, spot]);
    const next = [...current];
    next[spot] = code[spot];
    setCurrent(next);
  }

  const how = cfg.eachSpot
    ? 'After each guess: ✓ = right fruit, right spot. ↔ = that fruit is in the code, but in another spot. ✗ = not in the code.'
    : 'After each guess you see how many fruits are in the right spot, and how many are in the code but in the wrong spot. You don’t see which ones.';

  return (
    <TaskPage id="code-breaker" intro={`Find the secret code of ${cfg.length} fruits. ${cfg.repeats ? 'A fruit can be used more than once.' : 'No fruit is used twice.'}`}>
      <p className="muted code-how">{how}</p>
      <p className="set-progress">
        Try {Math.min(guesses.length + 1, cfg.tries)} of {cfg.tries}
      </p>

      <ol className="code-rows">
        {guesses.map((g, gi) => {
          const s = scoreGuess(code, g);
          const marks = markSpots(code, g);
          return (
            <li key={gi} className="code-row">
              <span className="code-slots">
                {g.map((f, i) => (
                  <span key={i} className={`code-slot ${cfg.eachSpot ? `m-${marks[i]}` : ''}`} aria-label={`${FRUITS[f].name}${cfg.eachSpot ? `: ${MARK_NAME[marks[i]]}` : ''}`}>
                    {FRUITS[f].emoji}
                    {cfg.eachSpot && <span className="code-mark">{MARK_TEXT[marks[i]]}</span>}
                  </span>
                ))}
              </span>
              {!cfg.eachSpot && (
                <span className="code-score">
                  <b>{s.right}</b> right spot · <b>{s.moved}</b> wrong spot
                </span>
              )}
            </li>
          );
        })}
      </ol>

      {!over && (
        <div className="code-work">
          <div className="code-slots big" aria-label="Your next guess">
            {current.map((f, i) => (
              <button key={i} type="button" className={`code-slot ${shown.includes(i) ? 'm-right' : ''}`} onClick={() => clearSpot(i)} aria-label={f === null ? `Spot ${i + 1}, empty` : `Spot ${i + 1}: ${FRUITS[f].name}. Tap to clear.`}>
                {f === null ? '' : FRUITS[f].emoji}
              </button>
            ))}
          </div>
          <div className="code-palette" role="group" aria-label="Fruits">
            {fruits.map((f, i) => (
              <button key={f.name} type="button" className="code-fruit" onClick={() => addFruit(i)} aria-label={f.name} disabled={full}>
                {f.emoji}
              </button>
            ))}
          </div>
          <div className="button-row">
            <button type="button" className="primary" onClick={tryIt} disabled={!full}>
              Try it
            </button>
            <button type="button" className="button" onClick={hint} disabled={shown.length >= cfg.length - 1}>
              Hint: show one fruit
            </button>
          </div>
        </div>
      )}

      {won && (
        <p className="feedback good">
          You cracked it in {guesses.length} {guesses.length === 1 ? 'try' : 'tries'}!
        </p>
      )}
      {lost && (
        <p className="feedback bad">
          Out of tries. The code was {code.map((f) => FRUITS[f].emoji).join(' ')}.
        </p>
      )}
      {over && (
        <button className="primary next-btn" onClick={newGame} autoFocus>
          New code →
        </button>
      )}
    </TaskPage>
  );
}
