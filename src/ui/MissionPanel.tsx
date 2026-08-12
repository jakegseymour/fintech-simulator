import type { Mission, MissionVerdict, ShockResult } from '../engine/types.ts'
import { describeAsset } from '../engine/evaluate.ts'
import { formatMinutesRange, formatMoney } from './format.ts'

/**
 * Mission picker and brief. Stateless, like everything else in ui/ — the
 * selected mission id lives in App, and the verdict arrives fully judged from
 * the engine. This component's whole job is to say it.
 */

type Props = {
  missions: Mission[]
  selectedId: string | null
  verdict: MissionVerdict | null
  /** Shock missions have a commitment moment: the route is a plan until sent. */
  awaitingSend: boolean
  canSend: boolean
  /** The shock that has fired, if one has. */
  shock: ShockResult | null
  onSelect: (id: string | null) => void
  onSend: () => void
}

/** ✓ / ✗ / ○ — the words beside them carry the meaning; the mark is a glance. */
function verdictMark(met: boolean | null): string {
  if (met === true) return '✓'
  if (met === false) return '✗'
  return '○'
}

function verdictClass(met: boolean | null): string {
  if (met === true) return 'verdict verdict-met'
  if (met === false) return 'verdict verdict-unmet'
  return 'verdict verdict-pending'
}

export function MissionPanel({
  missions,
  selectedId,
  verdict,
  awaitingSend,
  canSend,
  shock,
  onSelect,
  onSend,
}: Props) {
  const mission = missions.find((m) => m.id === selectedId) ?? null

  return (
    <section className="missions">
      <h2>Missions</h2>

      <div className="mission-picker" role="group" aria-label="Choose a mission">
        <button
          type="button"
          className="mission-btn"
          aria-pressed={mission === null}
          onClick={() => onSelect(null)}
        >
          Free play
        </button>
        {missions.map((m, i) => (
          <button
            type="button"
            className="mission-btn"
            key={m.id}
            aria-pressed={m.id === selectedId}
            onClick={() => onSelect(m.id)}
          >
            <span className="mission-btn-n">{i + 1}</span> {m.title}
          </button>
        ))}
      </div>

      {mission && (
        <div className="mission-card">
          <h3>{mission.title}</h3>
          <p className="mission-brief">{mission.brief}</p>
          <p className="mission-ask">
            {formatMoney({ amount: mission.amount, currency: mission.origin.currency })} →{' '}
            {describeAsset(mission.constraints.arrival)}
          </p>

          {shock && (
            <div className="shock" role="alert">
              <p className="shock-head">
                The world hits back — <strong>{shock.failure.label}</strong> at{' '}
                {shock.componentName}
              </p>
              <p className="shock-body">
                {shock.failure.trigger}. {shock.failure.consequence}
              </p>
              <p className="shock-stranded">
                Stranded: {formatMoney({ amount: shock.stranded.amount, currency: shock.stranded.asset.currency })}{' '}
                as {describeAsset(shock.stranded.asset)}
                {shock.elapsedMaxMinutes > 0 &&
                  ` · ${formatMinutesRange(shock.elapsedMinMinutes, shock.elapsedMaxMinutes)} already spent`}
                . The route continues from here — the door you planned on is closed today.
              </p>
            </div>
          )}

          {verdict && (
            <ul className="verdicts">
              {verdict.verdicts.map((v) => (
                <li key={v.id} className={verdictClass(v.met)}>
                  <span className="verdict-mark" aria-hidden="true">
                    {verdictMark(v.met)}
                  </span>
                  <span>
                    <strong>{v.label}.</strong> {v.explanation}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {awaitingSend ? (
            <div className="send-row">
              <button type="button" className="send-btn" disabled={!canSend} onClick={onSend}>
                Send it
              </button>
              <span className="send-note">
                {canSend
                  ? 'Looks good on paper. Routes are plans until the money moves.'
                  : 'Complete the route first — nothing to send yet.'}
              </span>
            </div>
          ) : (
            verdict?.accomplished && <p className="mission-done">Mission accomplished.</p>
          )}
        </div>
      )}
    </section>
  )
}
