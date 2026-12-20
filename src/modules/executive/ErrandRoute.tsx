import { useState } from 'react';
import { TaskPage } from '../../hub/Drill';
import { logChoice } from '../../lib/log';
import { BLOCK_MIN, brokenRules, clockText, makeErrands, MAP_COLS, MAP_ROWS, planTimes, ruleText, STOP_MIN, type ErrandMap } from '../../lib/planGames';
import { useSettings } from '../../lib/settings';

// Map drawing: one street every 100 units across and 90 down.
const W = MAP_COLS * 100;
const H = MAP_ROWS * 90;
const px = (x: number) => 50 + x * 100;
const py = (y: number) => 45 + y * 90;

/** The drive between places, along the streets: across first, then up or down. */
function routePoints(map: ErrandMap, order: string[]): string {
  const stops = [map.home, ...order.map((id) => map.places.find((p) => p.id === id)!), ...(order.length === map.places.length ? [map.home] : [])];
  const pts: string[] = [];
  stops.forEach((s, i) => {
    if (i > 0) pts.push(`${px(s.x)},${py(stops[i - 1].y)}`);
    pts.push(`${px(s.x)},${py(s.y)}`);
  });
  return pts.join(' ');
}

/** Plan the order of errands on a town map, keeping to the rules (closing times, cold food last …). */
export default function ErrandRoute() {
  const { settings } = useSettings();
  const level = settings.executiveLevel;
  const [map, setMap] = useState(() => makeErrands(level));
  const [order, setOrder] = useState<string[]>([]);
  const [checked, setChecked] = useState(false);
  const [tries, setTries] = useState(0);
  const [showedBest, setShowedBest] = useState(false);
  const [logged, setLogged] = useState(false);
  const [startAt, setStartAt] = useState(Date.now());

  const full = order.length === map.places.length;
  const times = full ? planTimes(map, order) : null;
  const broken = full ? brokenRules(map, order) : [];
  const works = checked && full && broken.length === 0;
  const fastest = works && times!.minutes === map.bestMinutes;

  function newMap() {
    setMap(makeErrands(level));
    setOrder([]);
    setChecked(false);
    setTries(0);
    setShowedBest(false);
    setLogged(false);
    setStartAt(Date.now());
  }

  function log(ok: boolean, minutes: number, help: boolean) {
    if (logged) return;
    setLogged(true);
    logChoice({
      nickname: settings.nickname,
      module: 'errand-route',
      skill: 'routePlanning',
      level: `L${level}, ${map.places.length} errands, ${map.rules.length} ${map.rules.length === 1 ? 'rule' : 'rules'}`,
      question: map.rules.map((r) => ruleText(map, r)).join(' ') || 'Plan the quickest route',
      answer: help ? 'Shown a plan that works' : `${ok ? 'Plan works' : 'Rule broken'}, ${minutes} min (quickest ${map.bestMinutes})`,
      correct: ok && !help,
      independent: ok && !help && tries === 0 && minutes === map.bestMinutes,
      helpLevel: help ? 3 : 0,
      attempts: tries + 1,
      seconds: Math.round((Date.now() - startAt) / 1000),
    });
  }

  function check() {
    if (!full) return;
    setChecked(true);
    const ok = brokenRules(map, order).length === 0;
    if (ok) log(true, planTimes(map, order).minutes, false);
  }

  function tryAgain() {
    setTries(tries + 1);
    setOrder([]);
    setChecked(false);
  }

  function showBest() {
    setShowedBest(true);
    setOrder(map.best);
    setChecked(true);
    log(false, map.bestMinutes, true);
  }

  function tapPlace(id: string) {
    if (checked) return;
    // Tapping the last stop again takes it back. Tapping an earlier stop does nothing.
    setOrder((o) => (!o.includes(id) ? [...o, id] : o[o.length - 1] === id ? o.slice(0, -1) : o));
  }

  return (
    <TaskPage
      id="errand-route"
      intro={`Plan your errands. Tap the places in the order you will go. You leave home at ${clockText(map.start)}. Each block takes ${BLOCK_MIN} minutes to drive, and each stop takes ${STOP_MIN} minutes.`}
    >
      <div className="errand-layout">
        <div className="errand-side">
          <h2 className="guess-h">Errands</h2>
          <ul className="errand-list">
            {map.places.map((p) => (
              <li key={p.id}>
                {p.emoji} <b>{p.name}:</b> {p.task}
              </li>
            ))}
          </ul>
          {map.rules.length > 0 && (
            <>
              <h2 className="guess-h">Rules</h2>
              <ul className="errand-rules">
                {map.rules.map((r, i) => (
                  <li key={i}>{ruleText(map, r)}</li>
                ))}
              </ul>
            </>
          )}
          {map.rules.length === 0 && <p className="muted">Find the quickest way, with the fewest blocks.</p>}
        </div>

        <div className="errand-map" style={{ aspectRatio: `${W} / ${H}` }}>
          <svg viewBox={`0 0 ${W} ${H}`} className="errand-streets" aria-hidden="true">
            {Array.from({ length: MAP_COLS }, (_, x) => (
              <line key={`v${x}`} x1={px(x)} y1={py(0)} x2={px(x)} y2={py(MAP_ROWS - 1)} />
            ))}
            {Array.from({ length: MAP_ROWS }, (_, y) => (
              <line key={`h${y}`} x1={px(0)} y1={py(y)} x2={px(MAP_COLS - 1)} y2={py(y)} />
            ))}
            {order.length > 0 && <polyline className="errand-route" points={routePoints(map, order)} />}
          </svg>
          {[map.home, ...map.places].map((p) => {
            const n = order.indexOf(p.id);
            const isHome = p.id === 'home';
            return (
              <button
                key={p.id}
                type="button"
                className={`errand-place ${isHome ? 'home' : ''} ${n >= 0 ? 'chosen' : ''}`}
                style={{ left: `${(px(p.x) / W) * 100}%`, top: `${(py(p.y) / H) * 100}%` }}
                onClick={() => !isHome && tapPlace(p.id)}
                disabled={isHome || checked}
                aria-label={isHome ? 'Home, where you start and finish' : `${p.name}${n >= 0 ? `, stop ${n + 1}` : ''}`}
              >
                <span aria-hidden="true">{p.emoji}</span>
                {n >= 0 && <span className="errand-num">{n + 1}</span>}
                <span className="errand-name">{p.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      <p className="errand-plan" aria-live="polite">
        <b>Your plan:</b> 🏠 Home → {order.map((id) => map.places.find((p) => p.id === id)!.emoji).join(' → ')}
        {full ? ' → 🏠 Home' : order.length ? ' → …' : ' tap the first stop'}
      </p>

      {!checked && (
        <div className="button-row">
          <button type="button" className="primary" onClick={check} disabled={!full}>
            Check my plan
          </button>
          <button type="button" className="button" onClick={() => setOrder(order.slice(0, -1))} disabled={!order.length}>
            Undo
          </button>
        </div>
      )}

      {checked && times && (
        <div className="question errand-result">
          <table className="data-table">
            <tbody>
              <tr>
                <td>🏠 Leave home</td>
                <td>{clockText(map.start)}</td>
              </tr>
              {times.stops.map((s) => (
                <tr key={s.place.id}>
                  <td>
                    {s.place.emoji} {s.place.name}
                  </td>
                  <td>{clockText(s.arrive)}</td>
                </tr>
              ))}
              <tr>
                <td>🏠 Back home</td>
                <td>{clockText(times.home)}</td>
              </tr>
            </tbody>
          </table>
          {showedBest ? (
            <p className="feedback info">
              Here is a plan that keeps every rule. It takes {times.minutes} minutes ({times.blocks} blocks).
            </p>
          ) : broken.length ? (
            <div className="feedback bad">
              <p>That plan breaks a rule:</p>
              <ul>
                {broken.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="feedback good">
              {fastest
                ? `Your plan works, and it’s the quickest: ${times.minutes} minutes (${times.blocks} blocks).`
                : `Your plan works! It takes ${times.minutes} minutes (${times.blocks} blocks). The quickest way takes ${map.bestMinutes} minutes.`}
            </p>
          )}
          <div className="button-row">
            {!showedBest && !fastest && (
              <button type="button" className={broken.length ? 'primary' : 'button'} onClick={tryAgain}>
                {broken.length ? 'Try again' : 'Try for a quicker way'}
              </button>
            )}
            {!showedBest && broken.length > 0 && (
              <button type="button" className="button" onClick={showBest}>
                Show me a plan that works
              </button>
            )}
            <button type="button" className={works || showedBest ? 'primary' : 'button'} onClick={newMap}>
              New map →
            </button>
          </div>
        </div>
      )}
    </TaskPage>
  );
}
