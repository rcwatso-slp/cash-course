import { useState } from 'react';
import { TaskPage } from '../../hub/Drill';
import { logChoice } from '../../lib/log';
import { randInt } from '../../lib/random';
import { CARD_COLORS, CARD_SHAPES, cardName, KEY_CARDS, keyFor, makeSortDeck, nextRule, SORT_LEVELS, type SortCard, type SortRule } from '../../lib/planGames';
import { useSettings } from '../../lib/settings';

const RULE_WORD: Record<SortRule, string> = { color: 'color', shape: 'shape', count: 'number' };

function Shape({ shape, color }: { shape: number; color: string }) {
  const name = CARD_SHAPES[shape];
  return (
    <svg viewBox="0 0 24 24" className="sort-shape" aria-hidden="true">
      {name === 'triangle' && <polygon points="12,2 22,21 2,21" fill={color} />}
      {name === 'star' && <polygon points="12,1.5 14.9,8.6 22.5,9.2 16.7,14.1 18.5,21.6 12,17.6 5.5,21.6 7.3,14.1 1.5,9.2 9.1,8.6" fill={color} />}
      {name === 'cross' && <path d="M8.5 2h7v6.5H22v7h-6.5V22h-7v-6.5H2v-7h6.5z" fill={color} />}
      {name === 'circle' && <circle cx="12" cy="12" r="10" fill={color} />}
    </svg>
  );
}

function Card({ card }: { card: SortCard }) {
  return (
    <span className={`sort-card n-${card.count + 1}`}>
      {Array.from({ length: card.count + 1 }, (_, i) => (
        <Shape key={i} shape={card.shape} color={CARD_COLORS[card.color].hex} />
      ))}
    </span>
  );
}

/** Card sorting with a secret rule (color, shape or number) that changes. */
export default function SortByRule() {
  const { settings } = useSettings();
  const level = settings.executiveLevel;
  const cfg = SORT_LEVELS[level];
  const deal = () => ({ deck: makeSortDeck(cfg.cards), startAt: Date.now() });
  const [game, setGame] = useState(deal);
  const [i, setI] = useState(0);
  const [rule, setRule] = useState<SortRule>('color');
  const [lastRule, setLastRule] = useState<SortRule | null>(null);
  const [run, setRun] = useState(0);
  const [need, setNeed] = useState(() => randInt(...cfg.run));
  const [stats, setStats] = useState({ right: 0, wrong: 0, stuck: 0, rules: 0 });
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [changed, setChanged] = useState(false);
  // Has the patient been told "Not right" (or told the rule changed) since the last change?
  const [warned, setWarned] = useState(false);

  const done = i >= game.deck.length;
  const card = game.deck[i];

  function choose(k: number) {
    if (done) return;
    const ok = keyFor(card, rule) === k;
    // Still sorting by the old rule after it changed. The first miss after a change nobody was told about
    // doesn't count: there was no way to know yet.
    const stuck = !ok && warned && lastRule !== null && keyFor(card, lastRule) === k;
    let nowWarned = warned || !ok;
    let nextRun = ok ? run + 1 : 0;
    let s = { ...stats, right: stats.right + (ok ? 1 : 0), wrong: stats.wrong + (ok ? 0 : 1), stuck: stats.stuck + (stuck ? 1 : 0) };
    let ruleNow = rule;
    let switched = false;
    if (nextRun >= need) {
      s = { ...s, rules: s.rules + 1 };
      setLastRule(rule);
      ruleNow = nextRule(rule);
      setRule(ruleNow);
      setNeed(randInt(...cfg.run));
      nextRun = 0;
      switched = true;
      nowWarned = cfg.sayChange;
    }
    setWarned(nowWarned);
    setRun(nextRun);
    setStats(s);
    setChanged(switched && cfg.sayChange);
    setFeedback({ ok, text: ok ? '✓ Right' : '✗ Not right' });
    const next = i + 1;
    setI(next);
    if (next >= game.deck.length)
      logChoice({
        nickname: settings.nickname,
        module: 'sort-rule',
        skill: 'ruleSwitching',
        level: `L${level}, ${game.deck.length} cards${cfg.sayChange ? ', changes told' : ', changes not told'}`,
        question: 'Sort by the secret rule (color, shape, number)',
        answer: `${s.rules} rules found, ${s.wrong} wrong, ${s.stuck} stuck on the old rule`,
        correct: s.rules >= 2,
        independent: s.rules >= 3 && s.stuck <= 2,
        attempts: 1,
        seconds: Math.round((Date.now() - game.startAt) / 1000),
      });
  }

  function again() {
    setGame(deal());
    setI(0);
    setRule('color');
    setLastRule(null);
    setRun(0);
    setNeed(randInt(...cfg.run));
    setStats({ right: 0, wrong: 0, stuck: 0, rules: 0 });
    setFeedback(null);
    setChanged(false);
    setWarned(false);
  }

  const intro = cfg.tellRule
    ? 'Put each card under the key card it matches. I’ll tell you the rule.'
    : 'Put each card under the key card it matches: by color, shape or number. The rule is a secret. Use “Right” and “Not right” to figure it out. The rule will change.';

  return (
    <TaskPage id="sort-rule" intro={intro}>
      {!done && (
        <>
          <p className="set-progress">
            Card {i + 1} of {game.deck.length}
            {cfg.tellRule && (
              <>
                {' '}
                · Rule: <b>sort by {RULE_WORD[rule]}</b>
              </>
            )}
          </p>
          {changed && <p className="feedback info">The rule just changed! {cfg.tellRule ? `Now sort by ${RULE_WORD[rule]}.` : 'Find the new rule.'}</p>}
          <div className="sort-keys" role="group" aria-label="Key cards. Tap one.">
            {KEY_CARDS.map((k, ki) => (
              <button key={ki} type="button" className="sort-key" onClick={() => choose(ki)} aria-label={`Put it with ${cardName(k)}`}>
                <Card card={k} />
              </button>
            ))}
          </div>
          <div className="sort-now">
            <span className="muted">Where does this card go?</span>
            <span aria-label={cardName(card)}>
              <Card card={card} />
            </span>
          </div>
          {feedback && <p className={`feedback ${feedback.ok ? 'good' : 'bad'}`}>{feedback.text}</p>}
        </>
      )}

      {done && (
        <div className="question">
          <p className="q-text">All {game.deck.length} cards sorted.</p>
          <ul className="go-results">
            <li>
              Rules figured out: <b>{stats.rules}</b>
            </li>
            <li>
              Right: <b>{stats.right}</b> · Not right: <b>{stats.wrong}</b>
            </li>
            <li>
              Kept using the old rule after being told “Not right”: <b>{stats.stuck}</b> {stats.stuck === 1 ? 'time' : 'times'}
            </li>
          </ul>
          <button className="primary next-btn" onClick={again} autoFocus>
            Play again →
          </button>
        </div>
      )}
    </TaskPage>
  );
}
