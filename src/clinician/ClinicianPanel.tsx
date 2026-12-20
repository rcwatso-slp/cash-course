import { useEffect, useState, type FormEvent } from 'react';
import {
  SKILL_LABELS, clearTrials, getTrials, percent, replaceTrials, sessionTrials, startNewSession,
  getSessionStart, moduleLabel, summarize, toCSV, type Skill, type Trial,
} from '../lib/log';
import { CHANGE_LEVELS, PRICE_LEVELS, type ChangeLevel, type PriceLevel } from '../lib/problems';
import { getOverrides, replaceOverrides, type Overrides } from '../lib/overrides';
import { ALL_AREAS } from '../hub/types';
import { allSeen, mergeSeen, replaceSeen } from '../lib/seen';
import { AreaSettings } from './AreaSettings';
import { Field, Select, Toggle } from './fields';
import { HomeworkTab } from './HomeworkTab';
import { OrientationTab } from './OrientationTab';
import { VisitTimer, VisitsTab } from './Visits';
import { download, today } from './download';
import { clearVisits, getVisits, mergeVisits, replaceVisits, type Visit } from '../lib/visits';
import { clearChecks, getChecks, mergeChecks, replaceChecks, type OrientCheck } from '../lib/orientation';
import { allPeople, clearPeople, mergePeople, savePeopleStore, type PeopleStore } from '../lib/people';
import { PatientsTab } from './PatientsTab';
import { PricesTab } from './PricesTab';
import { ProgressTab } from './ProgressTab';
import { DEFAULT_SETTINGS, useSettings, type HelpLevel, type PayWith, type ProfileStore, type Settings } from '../lib/settings';

export function ClinicianGate({ onClose, startTab }: { onClose: () => void; startTab?: Tab }) {
  const { settings, update } = useSettings();
  const [unlocked, setUnlocked] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (unlocked) return <ClinicianPanel onClose={onClose} startTab={startTab} />;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal pin-modal" role="dialog" aria-modal="true" aria-labelledby="pin-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="pin-title">🔒 Clinician settings</h2>
        {settings.pin ? (
          <PinForm
            label="Enter your 4-digit PIN"
            submitLabel="Unlock"
            onSubmit={(pin) => (pin === settings.pin ? (setUnlocked(true), null) : "That PIN isn't right.")}
          />
        ) : (
          <>
            <p>Create a 4-digit PIN. Your client won't be able to change settings without it.</p>
            <PinForm
              label="New PIN"
              submitLabel="Create PIN"
              onSubmit={(pin) => {
                update({ pin });
                setUnlocked(true);
                return null;
              }}
            />
          </>
        )}
        <button className="button" onClick={onClose}>
          Cancel
        </button>
      </div>
    </div>
  );
}

function PinForm({ label, submitLabel, onSubmit }: { label: string; submitLabel: string; onSubmit: (pin: string) => string | null }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pin)) return setError('Use exactly 4 numbers.');
    setError(onSubmit(pin));
    setPin('');
  };
  return (
    <form onSubmit={submit} className="pin-form">
      <label htmlFor="pin">{label}</label>
      <input id="pin" type="password" inputMode="numeric" autoComplete="off" maxLength={4} autoFocus value={pin} onChange={(e) => setPin(e.target.value)} />
      {error && <p className="feedback bad">{error}</p>}
      <button type="submit" className="primary">
        {submitLabel}
      </button>
    </form>
  );
}

export type Tab = 'patients' | 'settings' | 'session' | 'visits' | 'orientation' | 'progress' | 'homework' | 'prices' | 'data';

const TAB_LABELS: Record<Tab, string> = {
  patients: 'Patients',
  settings: 'Settings',
  session: 'This visit',
  visits: 'Visit times',
  orientation: 'Orientation',
  progress: 'Progress',
  homework: 'Homework',
  prices: 'Prices',
  data: 'Data',
};

function ClinicianPanel({ onClose, startTab }: { onClose: () => void; startTab?: Tab }) {
  const { settings, patients } = useSettings();
  const [tab, setTab] = useState<Tab>(startTab ?? (patients.length > 1 ? 'patients' : 'settings'));
  // Homework and prices are Cash Course tools; hide them when the patient doesn't use money skills.
  const tabs = (Object.keys(TAB_LABELS) as Tab[]).filter((t) => (t !== 'homework' && t !== 'prices') || settings.areas.includes('money'));
  return (
    <div className="panel" role="dialog" aria-modal="true" aria-label="Clinician settings">
      <header className="panel-head">
        <h2>Clinician{settings.nickname ? ` · ${settings.nickname}` : ''}</h2>
        <nav className="panel-tabs">
          {tabs.map((t) => (
            <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
              {TAB_LABELS[t]}
            </button>
          ))}
        </nav>
        <button className="primary" onClick={onClose}>
          Done
        </button>
      </header>
      <div className="panel-body">
        {(tab === 'settings' || tab === 'patients') && <MoneyOnlyNote onPatients={() => setTab('patients')} showPatientsLink={tab !== 'patients'} />}
        {tab === 'patients' && <PatientsTab onPicked={() => setTab('settings')} onVisit={() => setTab('session')} />}
        {tab === 'settings' && <SettingsTab />}
        {tab === 'session' && <SessionTab onAllVisits={() => setTab('visits')} />}
        {tab === 'visits' && <VisitsTab />}
        {tab === 'orientation' && <OrientationTab />}
        {tab === 'progress' && <ProgressTab />}
        {tab === 'homework' && <HomeworkTab onClose={onClose} />}
        {tab === 'prices' && <PricesTab />}
        {tab === 'data' && <DataTab />}
      </div>
    </div>
  );
}

/**
 * A patient with only Money turned on sees just Cash Course (that's how existing
 * Cash Course users were carried over). Tell the clinician where the rest of the hub is.
 */
function MoneyOnlyNote({ onPatients, showPatientsLink }: { onPatients: () => void; showPatientsLink: boolean }) {
  const { settings, update } = useSettings();
  if (settings.areas.length !== 1 || settings.areas[0] !== 'money') return null;
  const who = settings.nickname || 'This patient';
  return (
    <div className="notice money-only-note">
      <p>
        <b>{who} only sees Money &amp; Community (Cash Course).</b> The other therapy areas (memory, language, speech, swallowing,
        reasoning, thinking &amp; planning) are turned off for them. Turn areas on under <b>Settings → Areas</b>, or add a new patient,
        who starts with every area on.
      </p>
      <div className="button-row">
        <button className="button" onClick={() => update({ areas: ALL_AREAS })}>
          Turn on all areas for {settings.nickname || 'this patient'}
        </button>
        {showPatientsLink && (
          <button className="button" onClick={onPatients}>
            Add a patient
          </button>
        )}
      </div>
    </div>
  );
}

// ---------- Settings ----------

function SettingsTab() {
  const { settings: s, update } = useSettings();
  const set = <K extends keyof Settings>(key: K) => (value: Settings[K]) => update({ [key]: value } as Partial<Settings>);
  const [changingPin, setChangingPin] = useState(false);

  return (
    <div className="settings">
      <section>
        <h3>Patient</h3>
        <Field label="Nickname" hint="Initials or a nickname only. No full names. Switch or add patients in the Patients tab.">
          <input aria-label="Nickname" value={s.nickname} maxLength={20} onChange={(e) => update({ nickname: e.target.value })} />
        </Field>
        <Field label="Problems per set" hint="How many items in a practice set, in every area.">
          <Select label="Problems per set" value={s.setLength} options={[[5, '5'], [10, '10'], [15, '15'], [20, '20'], [0, 'No limit']]} onChange={set('setLength')} />
        </Field>
      </section>

      <AreaSettings />

      {s.areas.includes('money') && (
      <>
      <section>
        <h3>💵 Money: ordering, shopping and totals</h3>
        <Field label="Price difficulty" hint="Applies to the next new order.">
          <Select<PriceLevel>
            label="Price difficulty"
            value={s.priceLevel}
            options={([1, 2, 3, 4, 5] as PriceLevel[]).map((l) => [l, PRICE_LEVELS[l].label])}
            onChange={set('priceLevel')}
          />
        </Field>
        <Field label="Order type" hint="Restaurants use an order card. Stores use a shopping list.">
          <Select
            label="Order type"
            value={s.orderMode}
            options={[['free', 'Free choice: he picks what to buy'], ['task', 'Task: order card / shopping list']]}
            onChange={set('orderMode')}
          />
        </Field>
        <Field label="Restaurant menu style" hint="A menu board is text only and harder to scan, like a real counter.">
          <Select label="Restaurant menu style" value={s.menuStyle} options={[['kiosk', 'Kiosk with pictures'], ['board', 'Menu board (text only)']]} onChange={set('menuStyle')} />
        </Field>
        <Field label="Show running total" hint="Off means he works out the total himself.">
          <Toggle label="Show running total" checked={s.showRunningTotal} onChange={set('showRunningTotal')} />
        </Field>
        <Field label="Sales tax">
          <Toggle label="Sales tax" checked={s.taxOn} onChange={set('taxOn')} />
        </Field>
        {s.taxOn && (
          <>
            <Field label="Tax rate (%)">
              <input
                aria-label="Tax rate percent"
                type="number"
                min={0}
                max={20}
                step={0.01}
                value={s.taxRate}
                onChange={(e) => update({ taxRate: Math.max(0, Math.min(20, Number(e.target.value) || 0)) })}
              />
            </Field>
            <Field label="Who figures out the tax?">
              <Select label="Who figures out the tax" value={s.taxMode} options={[['app', 'The app shows the tax; he adds it'], ['client', 'He calculates the tax himself']]} onChange={set('taxMode')} />
            </Field>
          </>
        )}
        <Field label="Tip at Grapplebee's" hint="Tips are figured on the food total before tax.">
          <Select
            label="Tip mode"
            value={s.tipMode}
            options={[['choose', 'He picks 15%, 18% or 20% (amounts shown)'], ['calculate', 'He works out the tip himself']]}
            onChange={set('tipMode')}
          />
        </Field>
        {s.tipMode === 'calculate' && (
          <Field label="Tip percent">
            <Select label="Tip percent" value={s.tipPct} options={[[20, '20% (10% doubled)'], [15, '15% (10% plus half)']]} onChange={set('tipPct')} />
          </Field>
        )}
        <Field label="Say your order" hint="Restaurants: after ordering, he practices saying the order out loud.">
          <Toggle label="Say your order" checked={s.sayOrder} onChange={set('sayOrder')} />
        </Field>
        <Field label="Scam pop-ups in stores" hint="Once per visit, a fake pop-up appears. Closing it is the right move. It's logged either way.">
          <Toggle label="Scam pop-ups" checked={s.scamPopups} onChange={set('scamPopups')} />
        </Field>
        <Field label="Calculator" hint="Shows a phone-style calculator. Its use is recorded with each problem.">
          <Toggle label="Calculator" checked={s.calculator} onChange={set('calculator')} />
        </Field>
      </section>

      <section>
        <h3>💵 Money: paying and change</h3>
        <Field label="How he pays at restaurants" hint="Applies to the next new order.">
          <Select<PayWith>
            label="How he pays"
            value={s.payWith}
            options={[
              ['nextBill', 'App picks the next bill up ($10 for $7.39)'],
              ['twenty', 'App pays with a $20'],
              ['nextDollar', 'He pays the next dollar up ($8 for $7.39)'],
              ['choose', 'He picks bills from his wallet'],
            ]}
            onChange={set('payWith')}
          />
        </Field>
        <Field label="Change help (level 2)">
          <Select label="Change help style" value={s.changeHelpStyle} options={[['countUp', 'Count up like a cashier (number line)'], ['column', 'Column subtraction with borrowing shown']]} onChange={set('changeHelpStyle')} />
        </Field>
        <Field label="Quick Change and Check the Change level">
          <Select<ChangeLevel>
            label="Change level"
            value={s.changeLevel}
            options={([1, 2, 3, 4, 5] as ChangeLevel[]).map((l) => [l, CHANGE_LEVELS[l]])}
            onChange={set('changeLevel')}
          />
        </Field>
        <Field label="How often the cashier makes a mistake" hint="Check the Change only.">
          <Select label="Cashier mistake rate" value={s.wrongChangeRate} options={[[0, 'Never'], [0.25, '1 in 4'], [0.5, 'Half the time'], [0.75, '3 in 4']]} onChange={set('wrongChangeRate')} />
        </Field>
        <Field label="Budget" hint="He must keep his order within it, or put something back. In stores, the gift card becomes the budget. Free choice only (not with order cards).">
          <Select
            label="Budget"
            value={s.budget}
            options={[[0, 'Off'], [1000, '$10'], [1500, '$15'], [2000, '$20'], [2500, '$25'], [3000, '$30'], [-1, 'Different each order ($10–$30)']]}
            onChange={set('budget')}
          />
        </Field>
        <Field label="Gift card for online stores" hint="With budget off, an order that costs more bumps the card up to the next $25.">
          <Select label="Gift card amount" value={s.giftCard} options={[[2500, '$25'], [5000, '$50'], [7500, '$75'], [10000, '$100'], [20000, '$200']]} onChange={set('giftCard')} />
        </Field>
        <Field label="Wallet" hint="Used when he picks bills himself. Extra $20s are added if needed.">
          <div className="wallet-edit">
            {[100, 500, 1000, 2000].map((bill) => (
              <label key={bill}>
                ${bill / 100}s
                <input
                  type="number"
                  min={0}
                  max={20}
                  value={s.wallet[bill] ?? 0}
                  onChange={(e) => update({ wallet: { ...s.wallet, [bill]: Math.max(0, Math.min(20, Number(e.target.value) || 0)) } })}
                />
              </label>
            ))}
          </div>
        </Field>
      </section>
      </>
      )}

      <section>
        <h3>Help (all areas)</h3>
        <Field label="Help levels available">
          <Select<HelpLevel>
            label="Help levels available"
            value={s.maxHelp}
            options={[[0, 'Off: no help button'], [1, 'Hint only'], [2, 'Hint and more help'], [3, 'All 3 (hint, more help, answer)']]}
            onChange={set('maxHelp')}
          />
        </Field>
        <Field label="Start with help showing" hint="For errorless teaching. Fade back to None across sessions.">
          <Select<HelpLevel> label="Start with help showing" value={s.startHelp} options={[[0, 'None (they try first)'], [1, 'Hint / first cue'], [2, 'More help / second cue'], [3, 'Answer / model']]} onChange={set('startHelp')} />
        </Field>
        <Field label="Wait before help" hint="The help button unlocks after this many seconds, so they try first.">
          <Select label="Wait before help" value={s.helpDelay} options={[[0, 'No wait'], [5, '5 seconds'], [10, '10 seconds'], [20, '20 seconds'], [30, '30 seconds']]} onChange={set('helpDelay')} />
        </Field>
        <Field label="Show a hint after a wrong answer">
          <Toggle label="Hint after wrong answer" checked={s.autoHintOnWrong} onChange={set('autoHintOnWrong')} />
        </Field>
      </section>

      <section>
        <h3>Mastery rule</h3>
        <Field label="Independent at least">
          <Select label="Mastery percent" value={s.masteryPct} options={[[70, '70%'], [80, '80%'], [90, '90%'], [100, '100%']]} onChange={set('masteryPct')} />
        </Field>
        <Field label="Sessions in a row">
          <Select label="Mastery sessions" value={s.masterySessions} options={[[2, '2'], [3, '3'], [4, '4'], [5, '5']]} onChange={set('masterySessions')} />
        </Field>
        <Field label="Problems needed for a session to count" hint="Per skill. Short sessions don't count toward mastery.">
          <Select label="Minimum problems" value={s.masteryMin} options={[[3, '3'], [5, '5'], [8, '8'], [10, '10']]} onChange={set('masteryMin')} />
        </Field>
      </section>

      <section>
        <h3>Display</h3>
        <Field label="Read-aloud buttons">
          <Toggle label="Read-aloud buttons" checked={s.readAloud} onChange={set('readAloud')} />
        </Field>
        <Field label="Large text">
          <Toggle label="Large text" checked={s.largeText} onChange={set('largeText')} />
        </Field>
        <Field label="High contrast">
          <Toggle label="High contrast" checked={s.highContrast} onChange={set('highContrast')} />
        </Field>
      </section>

      <section>
        <h3>Security</h3>
        <Field label="Clinician PIN" hint="One PIN for this device, for every patient. It keeps settings away from patients. It is not a password for sensitive data.">
          {changingPin ? (
            <PinForm
              label="New PIN"
              submitLabel="Save PIN"
              onSubmit={(pin) => {
                update({ pin });
                setChangingPin(false);
                return null;
              }}
            />
          ) : (
            <button className="button" onClick={() => setChangingPin(true)}>
              Change PIN
            </button>
          )}
        </Field>
        <Field label="Reset settings" hint="Puts this patient's settings back to the default. Keeps their data, nickname, targets, swallow plan and your PIN.">
          <button
            className="button"
            onClick={() =>
              update({
                ...DEFAULT_SETTINGS,
                pin: s.pin,
                nickname: s.nickname,
                areas: s.areas,
                srtTargets: s.srtTargets,
                exercises: s.exercises,
                strategies: s.strategies,
                dietSolids: s.dietSolids,
                dietLiquids: s.dietLiquids,
                swallowNotes: s.swallowNotes,
              })
            }
          >
            Reset to defaults
          </button>
        </Field>
      </section>
    </div>
  );
}

// ---------- Session ----------

const HELP_NAMES = ['None', 'Hint', 'More help', 'Answer'];

function SummaryCards({ trials }: { trials: Trial[] }) {
  const s = summarize(trials);
  const cards: [string, number | string, string?][] = [
    ['Problems', s.total],
    ['Independent', s.independent, percent(s.independent, s.total)],
    ['No help, 2+ tries', s.noHelpMoreTries, percent(s.noHelpMoreTries, s.total)],
    ['Used a hint', s.byHelp[1], percent(s.byHelp[1], s.total)],
    ['Used more help', s.byHelp[2], percent(s.byHelp[2], s.total)],
    ['Answer shown', s.byHelp[3], percent(s.byHelp[3], s.total)],
  ];
  return (
    <div className="summary-cards">
      {cards.map(([label, value, pct]) => (
        <div key={label} className="summary-card">
          <span className="summary-value">{value}</span>
          <span className="summary-label">{label}</span>
          {pct && <span className="summary-pct">{pct}</span>}
        </div>
      ))}
    </div>
  );
}

const timeOf = (ms: number) => new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

function SessionTab({ onAllVisits }: { onAllVisits: () => void }) {
  const { settings } = useSettings();
  const [started, setStarted] = useState<number | null>(null);
  const start = getSessionStart();
  const trials = sessionTrials(settings.nickname);
  const skills = [...new Set(trials.map((t) => t.skill))] as Skill[];

  return (
    <div className="session">
      <VisitTimer onAllVisits={onAllVisits} />
      <div className="session-head">
        <div>
          <p className="session-start">
            Practice numbers below start <b>today at {timeOf(start)}</b>
            {settings.nickname ? ` for ${settings.nickname}` : ''}.
          </p>
          <p className="muted">"Independent" means right on the first try with no help or cue.</p>
        </div>
        <button
          className="button"
          onClick={() => {
            startNewSession();
            setStarted(getSessionStart());
          }}
        >
          Start the numbers over
        </button>
      </div>

      {started && (
        <p className="feedback good" role="status">
          ✓ New session started at {timeOf(started)}. The numbers below start over from here. Earlier problems are still saved and can
          be exported from the Data tab.
        </p>
      )}

      {trials.length === 0 ? (
        <p className="muted">No problems yet this session.</p>
      ) : (
        <>
          <SummaryCards trials={trials} />

          <h3>By skill</h3>
          <table className="data-table">
            <thead>
              <tr>
                <th>Skill</th>
                <th>Problems</th>
                <th>Independent</th>
                <th>Hint</th>
                <th>More help</th>
                <th>Answer</th>
              </tr>
            </thead>
            <tbody>
              {skills.map((skill) => {
                const s = summarize(trials.filter((t) => t.skill === skill));
                return (
                  <tr key={skill}>
                    <td>{SKILL_LABELS[skill]}</td>
                    <td>{s.total}</td>
                    <td>
                      {s.independent} ({percent(s.independent, s.total)})
                    </td>
                    <td>{s.byHelp[1]}</td>
                    <td>{s.byHelp[2]}</td>
                    <td>{s.byHelp[3]}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <h3>Every problem</h3>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Activity</th>
                  <th>Skill</th>
                  <th>Level</th>
                  <th>Question</th>
                  <th>Tries</th>
                  <th>Help</th>
                  <th>Secs</th>
                  <th>Calc</th>
                </tr>
              </thead>
              <tbody>
                {[...trials].reverse().map((t) => (
                  <tr key={t.id} className={t.independent ? 'row-independent' : ''}>
                    <td>{new Date(t.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</td>
                    <td>{moduleLabel(t.module)}</td>
                    <td>{SKILL_LABELS[t.skill]}</td>
                    <td>{t.level}</td>
                    <td>{t.question}</td>
                    <td>{t.attempts}</td>
                    <td>{HELP_NAMES[t.helpLevel]}</td>
                    <td>{t.seconds}</td>
                    <td>{t.calculator ? 'Yes' : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

// ---------- Data ----------

function DataTab() {
  const { settings, update, store, replaceProfiles } = useSettings();
  const [message, setMessage] = useState<string | null>(null);
  const [, refresh] = useState(0);
  const all = getTrials();
  const mine = all.filter((t) => t.nickname === settings.nickname);
  const who = settings.nickname || 'patient';
  const nothingSaved = all.length === 0 && getVisits().length === 0 && getChecks().length === 0 && Object.keys(allPeople()).length === 0;

  async function importBackup(file: File) {
    try {
      const data = JSON.parse(await file.text()) as {
        app?: string; trials?: Trial[]; settings?: Partial<Settings>; prices?: Overrides; profiles?: ProfileStore; seen?: ReturnType<typeof allSeen>;
        visits?: Visit[]; orientation?: OrientCheck[]; people?: PeopleStore;
      };
      if (data.app !== 'cash-course' || !Array.isArray(data.trials)) throw new Error('not a backup');
      const known = new Set(all.map((t) => t.id));
      const added = data.trials.filter((t) => !known.has(t.id));
      replaceTrials([...all, ...added].sort((a, b) => a.at.localeCompare(b.at)));
      let newPatients = 0;
      if (data.profiles?.ids?.length) {
        // Add patients from the backup that aren't on this device. Existing patients are kept as they are.
        const add = data.profiles.ids.filter((id) => !store.profiles[id] && data.profiles!.profiles[id]);
        newPatients = add.length;
        if (add.length)
          replaceProfiles({
            activeId: store.activeId,
            ids: [...store.ids, ...add],
            profiles: { ...store.profiles, ...Object.fromEntries(add.map((id) => [id, data.profiles!.profiles[id]])) },
          });
      } else if (data.settings) update({ ...data.settings, pin: settings.pin });
      if (data.prices) replaceOverrides(data.prices);
      if (data.seen) replaceSeen(mergeSeen(allSeen(), data.seen));
      if (Array.isArray(data.visits)) replaceVisits(mergeVisits(getVisits(), data.visits));
      if (Array.isArray(data.orientation)) replaceChecks(mergeChecks(getChecks(), data.orientation));
      const photos = data.people ? savePeopleStore(mergePeople(allPeople(), data.people)) : 'ok';
      setMessage(
        `Imported ${added.length} new problems${newPatients ? ` and ${newPatients} new patient${newPatients === 1 ? '' : 's'}` : ''}.${photos === 'ok' ? '' : ' The photos of people they know did not fit on this device and were not imported.'}`,
      );
      refresh((x) => x + 1);
    } catch {
      setMessage("That file isn't a backup from this app.");
    }
  }

  return (
    <div className="data">
      <p>
        All data stays in this browser on this device. Nothing is sent anywhere. Export a copy for your notes, or a backup to move to another device.
        The backup has every patient on this device, with their visit times, orientation checks and any photos you added of people they know. Keep the file somewhere private.
      </p>
      <SummaryCards trials={mine} />
      <p className="muted">
        All-time totals{settings.nickname ? ` for ${settings.nickname}` : ''}. {all.length} problems saved on this device in total.
      </p>

      <div className="button-row">
        <button className="primary" disabled={mine.length === 0} onClick={() => download(`cash-course-${who}-${today()}.csv`, toCSV(mine), 'text/csv')}>
          Export {settings.nickname || 'this patient'}'s data (CSV)
        </button>
        <button
          className="button"
          disabled={nothingSaved}
          onClick={() => {
            const { pin: _pin, ...rest } = settings;
            void _pin;
            download(
              `cash-course-backup-${today()}.json`,
              JSON.stringify({ app: 'cash-course', version: 2, settings: rest, profiles: store, trials: all, prices: getOverrides(), seen: allSeen(), visits: getVisits(), orientation: getChecks(), people: allPeople() }, null, 2),
              'application/json',
            );
          }}
        >
          Download full backup (JSON)
        </button>
        <label className="button file-button">
          Import backup
          <input type="file" accept="application/json,.json" onChange={(e) => e.target.files?.[0] && importBackup(e.target.files[0])} />
        </label>
      </div>
      {message && <p className="feedback info">{message}</p>}

      <h3>Delete data</h3>
      <p className="muted">This can't be undone. Download a backup first.</p>
      <button
        className="button danger"
        disabled={nothingSaved}
        onClick={() => {
          if (window.confirm(`Delete all ${all.length} saved problems, every visit time, every orientation check and every photo you added on this device? This can't be undone.`)) {
            clearTrials();
            clearVisits();
            clearChecks();
            clearPeople();
            setMessage('All data deleted.');
            refresh((x) => x + 1);
          }
        }}
      >
        Delete all data on this device
      </button>
    </div>
  );
}
