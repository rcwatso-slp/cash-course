import { useState } from 'react';
import { TaskPage } from '../../hub/Drill';
import { logChoice } from '../../lib/log';
import { makeSudoku, peers } from '../../lib/reasonGames';
import { useSettings } from '../../lib/settings';

const PICTURES = ['🍎', '🍌', '🍇', '🍊'];
const PICTURE_NAMES = ['apple', 'banana', 'grapes', 'orange'];

/** 4×4 with fruit pictures, or 6×6 with numbers at level 4. Every row, column and box has each one once. */
export default function MiniSudoku() {
  const { settings } = useSettings();
  const level = settings.reasoningLevel;
  const [game, setGame] = useState(() => ({ ...makeSudoku(level), startAt: Date.now() }));
  const [cells, setCells] = useState<(number | null)[]>(() => game.solution.map((v, i) => (game.given[i] ? v : null)));
  const [picked, setPicked] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [checks, setChecks] = useState(0);
  const [hints, setHints] = useState(0);
  const [done, setDone] = useState(false);

  const { size, boxRows, boxCols, solution, given } = game;
  const numbers = size > 4;
  const show = (v: number) => (numbers ? String(v + 1) : PICTURES[v]);
  const nameOf = (v: number) => (numbers ? String(v + 1) : PICTURE_NAMES[v]);
  const wrong = (i: number) => cells[i] !== null && cells[i] !== solution[i];
  const clash = (i: number) => cells[i] !== null && peers(i, size, boxRows, boxCols).some((j) => cells[j] === cells[i]);

  function newGame() {
    const g = { ...makeSudoku(level), startAt: Date.now() };
    setGame(g);
    setCells(g.solution.map((v, i) => (g.given[i] ? v : null)));
    setPicked(null);
    setChecked(false);
    setChecks(0);
    setHints(0);
    setDone(false);
  }

  function finish(next: (number | null)[], usedHints = hints) {
    if (!next.every((v, i) => v === solution[i])) return;
    setDone(true);
    logChoice({
      nickname: settings.nickname,
      module: 'mini-sudoku',
      skill: 'sudoku',
      level: `L${level}, ${size}×${size}, ${given.filter((g) => !g).length} blanks`,
      question: `${size}×${size} puzzle`,
      answer: `Solved, ${checks} ${checks === 1 ? 'check' : 'checks'}, ${usedHints} ${usedHints === 1 ? 'hint' : 'hints'}`,
      correct: true,
      independent: usedHints === 0 && checks <= 1,
      helpLevel: usedHints ? 1 : 0,
      attempts: checks + 1,
      seconds: Math.round((Date.now() - game.startAt) / 1000),
    });
  }

  function fill(i: number, v: number | null) {
    if (given[i] || done) return;
    const next = [...cells];
    next[i] = v;
    setCells(next);
    setChecked(false);
    finish(next);
  }

  function hint() {
    // Fill a blank where only one answer fits, or else any blank.
    const blanks = cells.flatMap((v, i) => (v === null || wrong(i) ? [i] : []));
    const easy = blanks.find((i) => new Set(peers(i, size, boxRows, boxCols).map((j) => cells[j]).filter((x) => x !== null)).size === size - 1);
    const i = easy ?? blanks[0];
    if (i === undefined) return;
    const next = [...cells];
    next[i] = solution[i];
    setCells(next);
    setHints(hints + 1);
    finish(next, hints + 1);
  }

  const boxBorder = (i: number) => {
    const r = Math.floor(i / size);
    const c = i % size;
    return `${c % boxCols === 0 && c ? 'box-left' : ''} ${r % boxRows === 0 && r ? 'box-top' : ''}`;
  };

  return (
    <TaskPage
      id="mini-sudoku"
      intro={`Fill the empty boxes. Every row, every column and every thick-lined box needs each ${numbers ? 'number' : 'fruit'} once. Pick a ${numbers ? 'number' : 'fruit'}, then tap a box.`}
    >
      <div className={`sudoku n-${size}`} style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}>
        {cells.map((v, i) => (
          <button
            key={i}
            type="button"
            className={`sudoku-cell ${given[i] ? 'given' : ''} ${boxBorder(i)} ${checked && wrong(i) ? 'wrong' : ''} ${!checked && clash(i) && !given[i] ? 'clash' : ''}`}
            onClick={() => (given[i] ? null : fill(i, picked === null || cells[i] === picked ? null : picked))}
            aria-label={`Row ${Math.floor(i / size) + 1}, column ${(i % size) + 1}: ${v === null ? 'empty' : nameOf(v)}${given[i] ? '' : ', tap to fill'}`}
          >
            {v === null ? '' : show(v)}
          </button>
        ))}
      </div>

      {!done && (
        <>
          <div className="code-palette" role="group" aria-label={numbers ? 'Numbers' : 'Fruits'}>
            {Array.from({ length: size }, (_, v) => (
              <button key={v} type="button" className={`code-fruit ${picked === v ? 'picked' : ''}`} aria-pressed={picked === v} onClick={() => setPicked(v)} aria-label={nameOf(v)}>
                {show(v)}
              </button>
            ))}
          </div>
          <p className="muted">Tap a box again to empty it.</p>
          <div className="button-row">
            <button
              type="button"
              className="primary"
              onClick={() => {
                setChecked(true);
                setChecks(checks + 1);
              }}
            >
              Check
            </button>
            <button type="button" className="button" onClick={hint}>
              Hint: fill one box
            </button>
          </div>
          {checked && (
            <p className={`feedback ${cells.some((_, i) => wrong(i)) ? 'bad' : 'info'}`}>
              {cells.some((_, i) => wrong(i)) ? 'The boxes in red aren’t right yet.' : 'So far, so good. Keep going.'}
            </p>
          )}
        </>
      )}

      {done && (
        <>
          <p className="feedback good">Solved{hints ? ` with ${hints} ${hints === 1 ? 'hint' : 'hints'}` : ''}!</p>
          <button className="primary next-btn" onClick={newGame} autoFocus>
            New puzzle →
          </button>
        </>
      )}
    </TaskPage>
  );
}
