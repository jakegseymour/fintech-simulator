import type { Mission, MissionVerdict } from '../engine/types.ts'
import { describeAsset } from '../engine/evaluate.ts'
import { formatMoney } from './format.ts'

/**
 * Mission picker and brief. Stateless, like everything else in ui/ — the
 * selected mission id lives in App, and the verdict arrives fully judged from
 * the engine. This component's whole job is to say it.
 */

type Props = {
  missions: Mission[]
  selectedId: string | null
  verdict: MissionVerdict | null
  onSelect: (id: string | null) => void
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

export function MissionPanel({ missions, selectedId, verdict, onSelect }: Props) {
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
            {formatMoney(mission.principal)} → {describeAsset(mission.constraints.arrival)}
          </p>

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

          {verdict?.accomplished && <p className="mission-done">Mission accomplished.</p>}
        </div>
      )}
    </section>
  )
}
