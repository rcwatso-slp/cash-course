import { Question } from '../../components/Question';
import { SetFrame, TaskPage, useSet } from '../../hub/Drill';
import { choiceHelps, makeOptions } from '../../hub/helps';
import { makePattern } from '../../lib/reasonGames';
import { useSettings } from '../../lib/settings';

/** Find the pattern, then pick what comes next. */
export default function WhatComesNext() {
  const { settings } = useSettings();
  const level = settings.reasoningLevel;
  const set = useSet(() => {
    const p = makePattern(level);
    const o = makeOptions([p.answer, ...p.foils]);
    return { ...p, options: o.options, answerId: o.answer };
  });
  const p = set.item;
  const words = p.shown.some((x) => /[a-z]/.test(x));

  return (
    <TaskPage id="what-comes-next" intro="Find the pattern. What comes next?">
      <SetFrame set={set} noun="patterns">
        <Question
          key={set.n}
          module="what-comes-next"
          skill="patterns"
          level={`L${level}`}
          prompt={
            <div>
              <div className={`pattern-row ${words ? 'words' : ''}`} aria-label={`${p.shown.join(', ')}, then what?`}>
                {p.shown.map((x, i) => (
                  <span key={i} className="pattern-item">
                    {x}
                  </span>
                ))}
                <span className="pattern-item next">?</span>
              </div>
              <p className="q-text">What comes next?</p>
            </div>
          }
          say={`${p.shown.join(', ')}. What comes next?`}
          logText={`${p.shown.join(' ')} → ?`}
          answerLabel={p.answer}
          helps={choiceHelps({ hint: p.hint, options: p.options, answer: p.answerId, why: p.why })}
          kind="choice"
          options={p.options}
          answer={p.answerId}
          onLogged={set.onLogged}
          onNext={set.next}
        />
      </SetFrame>
    </TaskPage>
  );
}
