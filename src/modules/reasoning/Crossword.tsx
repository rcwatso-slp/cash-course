import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { ReadAloud } from '../../components/ReadAloud';
import { CROSSWORD_THEMES, crosswordTheme } from '../../data/hub/crosswords';
import { BankNote, LevelNote, TaskPage } from '../../hub/Drill';
import {
  cellsOf, CROSSWORD_LEVELS, isDone, makeCrossword, onOwn, playCrossword, startCrossword, wordsFor, type Crossword as Puzzle, type CrosswordAction, type Dir,
} from '../../lib/crossword';
import { logChoice } from '../../lib/log';
import { shuffle } from '../../lib/random';
import { getSeen, itemKey, markSeen } from '../../lib/seen';
import { useSettings } from '../../lib/settings';

const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
const LEVEL_NAMES: [string, string, string, string] = ['theme, first letters and a word list', 'theme and first letters', 'theme, harder clues', 'mixed words, harder clues'];

/** Pick a theme, then fill in the words from their clues. */
export default function Crossword() {
  const { settings, activeId } = useSettings();
  const level = settings.reasoningLevel;
  const cfg = CROSSWORD_LEVELS[level];
  const [game, setGame] = useState<{ n: number; puzzle: Puzzle } | null>(null);

  function start(theme: string | null) {
    const puzzle = makeCrossword(level, theme, getSeen(activeId, 'crossword'));
    puzzle.words.forEach((w) => markSeen(activeId, 'crossword', itemKey(w.entry)));
    setGame({ n: (game?.n ?? 0) + 1, puzzle });
  }

  if (!game)
    return (
      <TaskPage id="crossword" intro={cfg.themed ? 'Pick a theme. Every word in the puzzle fits the theme.' : 'This puzzle mixes words from every theme. Use the clues to work out each word.'}>
        <LevelNote level={level} names={LEVEL_NAMES} />
        <BankNote items={wordsFor(level)} task="crossword" />
        {cfg.themed ? (
          <div className="cw-themes">
            {CROSSWORD_THEMES.map((t) => (
              <button key={t.id} type="button" className="cw-theme" onClick={() => start(t.id)}>
                <span aria-hidden="true">{t.emoji}</span> {t.title}
              </button>
            ))}
            <button type="button" className="cw-theme surprise" onClick={() => start(null)}>
              <span aria-hidden="true">🎲</span> Surprise me
            </button>
          </div>
        ) : (
          <button className="primary next-btn" onClick={() => start(null)}>
            Start the puzzle →
          </button>
        )}
      </TaskPage>
    );

  return <Play key={game.n} puzzle={game.puzzle} again={() => start(game.puzzle.theme)} pickTheme={() => setGame(null)} />;
}

function Play({ puzzle, again, pickTheme }: { puzzle: Puzzle; again: () => void; pickTheme: () => void }) {
  const { settings } = useSettings();
  const cfg = CROSSWORD_LEVELS[puzzle.level];
  const theme = puzzle.theme ? crosswordTheme(puzzle.theme) : undefined;
  const [s, act] = useReducer((state: ReturnType<typeof startCrossword>, a: CrosswordAction) => playCrossword(puzzle, state, a), puzzle, startCrossword);
  const bank = useMemo(() => shuffle(puzzle.words.map((w) => w.entry.word)), [puzzle]);
  const logged = useRef(new Set<number>());
  const lastAt = useRef(Date.now());

  const done = isDone(puzzle, s);
  const cur = puzzle.words[s.word];
  const curCells = cellsOf(cur);
  const known = (i: number) => done || cellsOf(puzzle.words[i]).every((k) => s.locked[k]);
  const clueFor = (i: number) => {
    const e = puzzle.words[i].entry;
    return cfg.clue === 'easy' || s.easier[i] ? e.easy : e.hard;
  };
  const own = puzzle.words.filter((_, i) => onOwn(s, i)).length;

  // Log each word once, when it is first filled in right.
  useEffect(() => {
    for (const i of s.solved) {
      if (logged.current.has(i)) continue;
      logged.current.add(i);
      const now = Date.now();
      const { entry } = puzzle.words[i];
      logChoice({
        nickname: settings.nickname,
        module: 'crossword',
        skill: 'crossword',
        level: `L${puzzle.level}, ${theme?.title ?? 'Mixed'}`,
        question: `Clue: ${cfg.clue === 'easy' ? entry.easy : entry.hard}`,
        answer: s.shown[i] ? `${entry.word} (shown)` : entry.word,
        correct: !s.shown[i],
        independent: onOwn(s, i),
        helpLevel: s.shown[i] ? 3 : s.hints[i] ? 2 : s.easier[i] ? 1 : 0,
        attempts: s.tries[i] + 1,
        seconds: Math.round((now - lastAt.current) / 1000),
      });
      lastAt.current = now;
    }
  }, [s, puzzle, settings.nickname, theme, cfg.clue]);

  // A real keyboard works too, unless the person is typing somewhere else (like a recall question).
  useEffect(() => {
    if (done) return;
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof Element && e.target.closest('input, textarea, select, [role="dialog"], dialog');
      if (e.ctrlKey || e.metaKey || e.altKey || typing) return;
      if (/^[a-z]$/i.test(e.key)) act({ type: 'letter', ch: e.key });
      else if (e.key === 'Backspace') act({ type: 'erase' });
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [done]);

  // For each box: its letter's position, the number in its corner and the words it is in.
  const boxes = useMemo(() => {
    const m = new Map<string, { num?: number; words: number[] }>();
    puzzle.words.forEach((w, i) =>
      cellsOf(w).forEach((k, j) => {
        const b = m.get(k) ?? { words: [] };
        b.words.push(i);
        if (j === 0) b.num = w.num;
        m.set(k, b);
      }),
    );
    return m;
  }, [puzzle]);

  const label = (i: number) => `${puzzle.words[i].num} ${puzzle.words[i].dir === 'across' ? 'Across' : 'Down'}`;
  const count = cur.entry.word.length;
  const curKnown = known(s.word);

  return (
    <TaskPage
      id="crossword"
      wide
      intro={
        cfg.wordBank
          ? 'Read the clue. Tap a word from the list, or spell it with the letters.'
          : `Read the clue and spell the word. Tap any clue or box to switch words.${cfg.checksItself ? '' : ' Tap “Check my letters” when you want to check.'}`
      }
    >
      <p className="cw-heading">
        {theme ? (
          <>
            Theme: {theme.emoji} <b>{theme.title}</b>
          </>
        ) : (
          <b>Mixed words</b>
        )}{' '}
        · {puzzle.words.filter((_, i) => known(i)).length} of {puzzle.words.length} words done
      </p>

      <div className="cw-layout">
        <div className="cw-main">
          <div className="cw-grid" style={{ gridTemplateColumns: `repeat(${puzzle.cols}, minmax(0, 1fr))`, maxWidth: `${puzzle.cols * 2.7}rem` }}>
            {Array.from({ length: puzzle.rows * puzzle.cols }, (_, i) => {
              const row = Math.floor(i / puzzle.cols);
              const col = i % puzzle.cols;
              const key = `${row},${col}`;
              const b = boxes.get(key);
              if (!b) return <span key={key} className="cw-blank" aria-hidden="true" />;
              const inWord = !done && curCells.includes(key);
              const here = inWord && !curKnown && curCells[s.at] === key;
              const cls = [inWord && 'in-word', here && 'here', s.locked[key] && 'locked', b.words.some(known) && 'right', s.wrong.includes(key) && 'wrong'].filter(Boolean).join(' ');
              return (
                <button
                  key={key}
                  type="button"
                  className={`cw-cell ${cls}`}
                  onClick={() => act({ type: 'cell', key })}
                  aria-label={`${b.words.map(label).join(' and ')}, row ${row + 1}, column ${col + 1}: ${s.letters[key]?.ch ?? 'empty'}${s.wrong.includes(key) ? ', not right yet' : ''}`}
                >
                  {b.num && <span className="cw-num">{b.num}</span>}
                  {s.letters[key]?.ch}
                </button>
              );
            })}
          </div>

          {done ? (
            <>
              <p className="feedback good" role="status">
                Puzzle finished! {own} of {puzzle.words.length} words on your own.
              </p>
              <div className="button-row">
                <button className="primary" onClick={again} autoFocus>
                  {theme ? 'New puzzle, same theme →' : 'New puzzle →'}
                </button>
                {theme && (
                  <button className="button" onClick={pickTheme}>
                    Pick another theme
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="cw-clue" aria-live="polite">
                <div>
                  <p className="cw-clue-label">
                    {label(s.word)} · {count} letters
                    {s.easier[s.word] && !theme && ` · ${crosswordTheme(cur.entry.theme)?.title}`}
                  </p>
                  <p className="cw-clue-text">{clueFor(s.word)}</p>
                </div>
                <ReadAloud text={`${clueFor(s.word)}. ${count} letters.`} />
              </div>
              {s.message && (
                <p className={`feedback ${s.message.kind}`} role="status">
                  {s.message.text}
                </p>
              )}

              {cfg.wordBank && (
                <div className="cw-bank" role="group" aria-label="Word list">
                  {bank.map((w) => {
                    const used = known(puzzle.words.findIndex((p) => p.entry.word === w));
                    return (
                      <button key={w} type="button" className="cw-bank-word" disabled={used} onClick={() => act({ type: 'bank', text: w })}>
                        {w}
                      </button>
                    );
                  })}
                </div>
              )}

              {!curKnown && (
                <div className="cw-keys" role="group" aria-label="Letters">
                  {ROWS.map((r) => (
                    <div key={r} className="cw-key-row">
                      {[...r].map((ch) => (
                        <button key={ch} type="button" className="cw-key" onClick={() => act({ type: 'letter', ch })}>
                          {ch}
                        </button>
                      ))}
                      {r === ROWS[2] && (
                        <button type="button" className="cw-key erase" onClick={() => act({ type: 'erase' })} aria-label="Erase a letter">
                          ⌫
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="button-row">
                <button type="button" className={curKnown ? 'primary' : 'button'} onClick={() => act({ type: 'next' })}>
                  Next clue →
                </button>
                {!cfg.checksItself && (
                  <button type="button" className="button" onClick={() => act({ type: 'check' })}>
                    Check my letters
                  </button>
                )}
                {settings.maxHelp > 0 && !curKnown && (
                  <>
                    {cfg.clue === 'hard' && !s.easier[s.word] && (
                      <button type="button" className="button" onClick={() => act({ type: 'easier' })}>
                        Easier clue
                      </button>
                    )}
                    <button type="button" className="button" onClick={() => act({ type: 'hint' })}>
                      Give me a letter
                    </button>
                    {settings.maxHelp > 2 && (
                      <button type="button" className="button" onClick={() => act({ type: 'show' })}>
                        Show the word
                      </button>
                    )}
                  </>
                )}
              </div>
            </>
          )}
        </div>

        <div className="cw-lists">
          {(['across', 'down'] as Dir[]).map((dir) => (
            <section key={dir}>
              <h2>{dir === 'across' ? 'Across →' : 'Down ↓'}</h2>
              <ul>
                {puzzle.words.map((w, i) =>
                  w.dir === dir ? (
                    <li key={i}>
                      <button type="button" className={`cw-list-clue ${i === s.word && !done ? 'current' : ''} ${known(i) ? 'known' : ''}`} onClick={() => act({ type: 'word', word: i })} disabled={done}>
                        <b>{w.num}</b>
                        <span>
                          {clueFor(i)} <span className="muted">({w.entry.word.length})</span>
                          {known(i) && <span className="cw-answer"> ✓ {w.entry.word}</span>}
                        </span>
                      </button>
                    </li>
                  ) : null,
                )}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </TaskPage>
  );
}
