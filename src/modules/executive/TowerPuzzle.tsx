import { useState } from 'react';
import { TaskPage } from '../../hub/Drill';
import { logChoice } from '../../lib/log';
import { BALLS, canMove, makeTower, move, PEG_ROOM, towerKey, type Pegs } from '../../lib/planGames';
import { useSettings } from '../../lib/settings';

function Tower({ pegs, lifted, onPeg, small }: { pegs: Pegs; lifted?: number | null; onPeg?: (i: number) => void; small?: boolean }) {
  return (
    <div className={`tower ${small ? 'small' : ''}`}>
      {pegs.map((balls, i) => {
        const inner = (
          <>
            <span className="tower-pole" style={{ height: `${PEG_ROOM[i] * (small ? 1.9 : 3.4) + 0.6}rem` }} aria-hidden="true" />
            <span className="tower-balls">
              {balls.map((b, k) => (
                <span key={b} className={`tower-ball ${lifted === i && k === balls.length - 1 ? 'lifted' : ''}`} style={{ background: BALLS[b].color }}>
                  {BALLS[b].letter}
                </span>
              ))}
            </span>
          </>
        );
        const label = `Peg ${i + 1} (holds ${PEG_ROOM[i]}): ${balls.length ? balls.map((b) => BALLS[b].name).join(', ') + ', from the bottom' : 'empty'}`;
        return onPeg ? (
          <button key={i} type="button" className={`tower-peg ${lifted === i ? 'from' : ''}`} onClick={() => onPeg(i)} aria-label={label}>
            {inner}
          </button>
        ) : (
          <span key={i} className="tower-peg" role="img" aria-label={label}>
            {inner}
          </span>
        );
      })}
    </div>
  );
}

/** Tower of London style: move the balls to match the picture, in as few moves as you can. */
export default function TowerPuzzle() {
  const { settings } = useSettings();
  const level = settings.executiveLevel;
  const [game, setGame] = useState(() => ({ ...makeTower(level), shownAt: Date.now() }));
  const [pegs, setPegs] = useState<Pegs>(game.start);
  const [lifted, setLifted] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);
  const [restarts, setRestarts] = useState(0);
  const [firstMoveAt, setFirstMoveAt] = useState<number | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const solved = towerKey(pegs) === towerKey(game.goal);

  function newGame() {
    const g = { ...makeTower(level), shownAt: Date.now() };
    setGame(g);
    setPegs(g.start);
    setLifted(null);
    setMoves(0);
    setRestarts(0);
    setFirstMoveAt(null);
    setNote(null);
  }

  function startOver() {
    setPegs(game.start);
    setLifted(null);
    setMoves(0);
    setRestarts(restarts + 1);
    setNote(null);
  }

  function tapPeg(i: number) {
    if (solved) return;
    if (lifted === null) {
      if (!pegs[i].length) return setNote('That peg is empty. Tap a peg with a ball on it.');
      setNote(null);
      return setLifted(i);
    }
    if (i === lifted) return setLifted(null);
    if (!canMove(pegs, lifted, i)) return setNote(`That peg is full. It holds ${PEG_ROOM[i]}.`);
    const next = move(pegs, lifted, i);
    const n = moves + 1;
    const first = firstMoveAt ?? Date.now();
    if (firstMoveAt === null) setFirstMoveAt(first);
    setPegs(next);
    setLifted(null);
    setMoves(n);
    setNote(null);
    if (towerKey(next) === towerKey(game.goal)) {
      const planSecs = Math.round((first - game.shownAt) / 1000);
      logChoice({
        nickname: settings.nickname,
        module: 'tower',
        skill: 'towerPlanning',
        level: `L${level}, ${game.fewest}-move puzzle`,
        question: `Match the picture in ${game.fewest} moves`,
        answer: `${n} moves${restarts ? `, ${restarts} ${restarts === 1 ? 'restart' : 'restarts'}` : ''}, ${planSecs} s to plan`,
        correct: true,
        independent: n === game.fewest && restarts === 0,
        attempts: restarts + 1,
        seconds: Math.round((Date.now() - game.shownAt) / 1000),
      });
    }
  }

  const over = moves > game.fewest && !solved;

  return (
    <TaskPage id="tower" intro="Move the balls so yours look like the picture. Tap a peg to pick up its top ball, then tap where it goes. Plan your moves before you start.">
      <div className="tower-goal">
        <p className="muted">Make it look like this:</p>
        <Tower pegs={game.goal} small />
      </div>
      <p className="set-progress" aria-live="polite">
        Moves: {moves} · Goal: {game.fewest} {game.fewest === 1 ? 'move' : 'moves'}
      </p>
      <Tower pegs={pegs} lifted={lifted} onPeg={tapPeg} />
      {lifted !== null && <p className="feedback info">Now tap the peg to put the {BALLS[pegs[lifted][pegs[lifted].length - 1]].name} ball on.</p>}
      {note && <p className="feedback bad">{note}</p>}
      {over && <p className="feedback info">That’s more than {game.fewest} moves. You can keep going, or start over and plan it first.</p>}

      {solved ? (
        <>
          <p className="feedback good">
            {moves === game.fewest ? `Perfect! ${moves} moves, the fewest possible.` : `Done in ${moves} moves. It can be done in ${game.fewest}.`}
          </p>
          <button className="primary next-btn" onClick={newGame} autoFocus>
            New puzzle →
          </button>
        </>
      ) : (
        <div className="button-row">
          <button type="button" className="button" onClick={startOver} disabled={moves === 0}>
            Start over
          </button>
        </div>
      )}
    </TaskPage>
  );
}
