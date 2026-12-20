import { useState } from 'react';
import { TaskPage } from '../../hub/Drill';
import { logChoice } from '../../lib/log';
import { fewestQuestions, has, makeGuessBoard, splits, stillPossible, TRAIT_QUESTIONS, TRAITS, type Thing, type Trait } from '../../lib/reasonGames';
import { useSettings } from '../../lib/settings';
import { speak } from '../../lib/speech';

/**
 * The app thinks of one picture. Ask yes/no questions to narrow it down, then guess.
 * Levels 1–2 cross out the pictures for you. Levels 3–4: you cross them out yourself.
 */
export default function GuessWho() {
  const { settings } = useSettings();
  const level = settings.reasoningLevel;
  const autoCross = level <= 2;
  const deal = () => {
    const g = makeGuessBoard(level);
    return { ...g, goal: fewestQuestions(g.board), startAt: Date.now() };
  };
  const [game, setGame] = useState(deal);
  const [answers, setAnswers] = useState<Partial<Record<Trait, boolean>>>({});
  const [crossed, setCrossed] = useState<Set<string>>(new Set());
  const [guessing, setGuessing] = useState(false);
  const [wrong, setWrong] = useState<string[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [won, setWon] = useState(false);

  const asked = TRAITS.filter((q) => answers[q] !== undefined);
  const left = stillPossible(game.board, answers).filter((t) => !wrong.includes(t.word));
  const isOut = (t: Thing) => wrong.includes(t.word) || (autoCross ? !left.includes(t) : crossed.has(t.word));

  function newGame() {
    setGame(deal());
    setAnswers({});
    setCrossed(new Set());
    setGuessing(false);
    setWrong([]);
    setNote(null);
    setWon(false);
  }

  function ask(q: Trait) {
    const yes = has(game.secret, q);
    const helped = splits(left, q);
    setAnswers({ ...answers, [q]: yes });
    const reply = `${yes ? 'Yes' : 'No'}.`;
    setNote(
      helped
        ? `${TRAIT_QUESTIONS[q]} ${reply}${autoCross ? '' : ` Now cross out every picture where the answer is ${yes ? 'no' : 'yes'}.`}`
        : `${TRAIT_QUESTIONS[q]} ${reply} That question didn’t help: every picture left has the same answer.`,
    );
    speak(reply);
  }

  function tapCard(t: Thing) {
    if (won || wrong.includes(t.word)) return;
    if (!autoCross && !guessing) {
      setCrossed((c) => {
        const next = new Set(c);
        if (next.has(t.word)) next.delete(t.word);
        else next.add(t.word);
        return next;
      });
      return;
    }
    // A guess.
    if (t === game.secret) {
      setWon(true);
      setGuessing(false);
      const q = asked.length;
      setNote(`Yes! It’s the ${t.word}. You used ${q} ${q === 1 ? 'question' : 'questions'}${q <= game.goal ? ', right on target.' : `. It can be done in ${game.goal}.`}`);
      speak(`Yes! It's the ${t.word}.`);
      logChoice({
        nickname: settings.nickname,
        module: 'guess-who',
        skill: 'questioning',
        level: `L${level}, ${game.board.length} pictures`,
        question: `Find the ${t.word} with yes/no questions (goal ${game.goal})`,
        answer: `${q} questions, ${wrong.length} wrong ${wrong.length === 1 ? 'guess' : 'guesses'}`,
        correct: true,
        independent: q <= game.goal + 1 && wrong.length === 0,
        attempts: wrong.length + 1,
        seconds: Math.round((Date.now() - game.startAt) / 1000),
      });
    } else {
      setWrong([...wrong, t.word]);
      setGuessing(false);
      setNote(`No, it’s not the ${t.word}. Ask another question.`);
      speak(`No, it's not the ${t.word}.`);
    }
  }

  const intro = autoCross
    ? 'I’m thinking of one of these pictures. Ask yes/no questions to find it. Pictures that don’t fit are crossed out.'
    : 'I’m thinking of one of these pictures. Ask yes/no questions. Tap the pictures that don’t fit to cross them out.';
  const onlyOne = left.length === 1 && !won;

  return (
    <TaskPage id="guess-who" intro={intro}>
      <p className="set-progress" aria-live="polite">
        Questions: {asked.length} · Goal: {game.goal} or fewer{wrong.length ? ` · Wrong guesses: ${wrong.length}` : ''}
      </p>

      <div className={`guess-board n-${game.board.length} ${guessing ? 'guessing' : ''}`}>
        {game.board.map((t) => {
          const out = isOut(t);
          return (
            <button
              key={t.word}
              type="button"
              className={`guess-card ${out ? 'out' : ''} ${won && t === game.secret ? 'found' : ''}`}
              onClick={() => tapCard(t)}
              aria-pressed={out}
              aria-label={`${t.word}${out ? ', crossed out' : ''}`}
            >
              <span className="guess-emoji" aria-hidden="true">
                {t.emoji}
              </span>
              <span className="guess-word">{t.word}</span>
            </button>
          );
        })}
      </div>

      {note && <p className={`feedback ${won ? 'good' : 'info'}`}>{note}</p>}
      {onlyOne && autoCross && <p className="feedback info">Only one picture left. Tap it to guess.</p>}

      {!won && (
        <>
          {!autoCross && (
            <div className="button-row">
              <button type="button" className={guessing ? 'button' : 'primary'} onClick={() => setGuessing(!guessing)}>
                {guessing ? 'Cancel guess' : 'I know it! Make a guess'}
              </button>
            </div>
          )}
          {guessing && <p className="feedback info">Tap the picture you think it is.</p>}
          <h2 className="guess-h">Ask a question</h2>
          <div className="guess-questions">
            {TRAITS.map((q) => (
              <button key={q} type="button" className="button guess-q" disabled={answers[q] !== undefined} onClick={() => ask(q)}>
                {TRAIT_QUESTIONS[q]}
                {answers[q] !== undefined && <b> {answers[q] ? 'Yes' : 'No'}</b>}
              </button>
            ))}
          </div>
        </>
      )}

      {won && (
        <button className="primary next-btn" onClick={newGame} autoFocus>
          New game →
        </button>
      )}
    </TaskPage>
  );
}
