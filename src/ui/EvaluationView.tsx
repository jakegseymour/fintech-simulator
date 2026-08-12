import type { Asset, Evaluation, HopResult } from '../engine/types.ts'
import { componentById } from '../engine/components.ts'
import { formatBps, formatMinutesRange, formatMoney } from './format.ts'

/**
 * Renders an Evaluation.
 *
 * Everything in this file is a pure function of the engine's output — no
 * state, no effects, no fetching. That is the deal struck in session 2: the
 * engine knows, the view says. If the view can't say something, the fix is a
 * field on `Evaluation`, not a calculation in here.
 */

const VENUE_LABEL: Record<Asset['venue'], string> = {
  NG: 'Nigeria',
  US: 'United States',
  HK: 'Hong Kong',
  CN: 'China',
  TRON: 'Tron',
  SOLANA: 'Solana',
}

function assetLabel(a: Asset): string {
  return `${a.currency} ${a.form.replace(/-/g, ' ')} · ${VENUE_LABEL[a.venue]}`
}

function lowerFirst(s: string): string {
  return s.charAt(0).toLowerCase() + s.slice(1)
}

/** The four headline figures. A KPI row, not a chart — the numbers are the point. */
function Outcome({ evaluation }: { evaluation: Evaluation }) {
  const { sent, received, idealReceived, totalCostBps } = evaluation
  const lost =
    received && idealReceived
      ? { amount: idealReceived.amount - received.amount, currency: received.currency }
      : null

  return (
    <section aria-label="Outcome">
      <dl className="outcome">
        <div>
          <dt>Sent</dt>
          <dd>{formatMoney(sent)}</dd>
        </div>
        <div>
          <dt>Received</dt>
          <dd>
            {received ? formatMoney(received) : '—'}
            {!received && <span className="sub">the route breaks before the money arrives</span>}
          </dd>
        </div>
        <div>
          <dt>Route cost</dt>
          <dd>
            {totalCostBps !== null ? formatBps(totalCostBps) : '—'}
            {lost && <span className="sub">{formatMoney(lost)} lost to fees and FX spread</span>}
          </dd>
        </div>
        <div>
          <dt>Time</dt>
          <dd>
            {/* A route that never started has no time to report. A route that
                broke mid-way does: the hours already burned are part of the loss. */}
            {evaluation.hops.length === 0
              ? '—'
              : formatMinutesRange(evaluation.minMinutes, evaluation.maxMinutes)}
            {evaluation.dependsOnBusinessHours && (
              <span className="sub">assumes the business-hours desks are open when the money reaches them</span>
            )}
          </dd>
        </div>
      </dl>
    </section>
  )
}

function Breaks({ evaluation }: { evaluation: Evaluation }) {
  if (evaluation.valid) return null
  return (
    <section className="breaks">
      <h2>Where it stops</h2>
      {evaluation.breaks.map((b) => (
        <p key={`${b.hopIndex}-${b.kind}`}>{b.explanation}</p>
      ))}
    </section>
  )
}

function Hop({ hop, index }: { hop: HopResult; index: number }) {
  const component = componentById(hop.componentId)
  const changesAsset =
    component.accepts.currency !== component.emits.currency ||
    component.accepts.form !== component.emits.form ||
    component.accepts.venue !== component.emits.venue

  return (
    <li className="hop">
      <div className="hop-head">
        <span className="hop-n">{index + 1}</span>
        <h3>{hop.componentName}</h3>
        <span className="hop-role">{component.role}</span>
      </div>
      <p className="hop-why">{component.justification}</p>
      {changesAsset && (
        <p className="hop-shift">
          {assetLabel(component.accepts)} → {assetLabel(component.emits)}
        </p>
      )}
      <p className="hop-money">
        {formatMoney(hop.in)} in → <strong>{formatMoney(hop.out)}</strong> out
      </p>
      <p className="hop-costs">
        fee {formatMoney({ amount: hop.fee, currency: hop.in.currency })}
        {hop.spreadCost > 0 && component.fx && (
          <>
            {' · '}
            {formatMoney({ amount: hop.spreadCost, currency: hop.in.currency })} lost to FX
            spread ({formatBps(component.fx.spreadBps)})
          </>
        )}
        {' · '}
        {formatMinutesRange(hop.minMinutes, hop.maxMinutes)}
        {component.time.availability === 'business-hours' && ' · business hours only'}
      </p>
    </li>
  )
}

function Headroom({ evaluation }: { evaluation: Evaluation }) {
  const cap = evaluation.bindingCapacity
  if (!cap) return null
  return (
    <section className="note">
      <h2>The tightest pipe</h2>
      <p>
        Every hop has a ceiling, and the lowest one caps the route. Here that is{' '}
        <strong>{componentById(cap.componentId).name}</strong> at {formatMoney(cap.limit)} per
        transaction. {cap.reason}
      </p>
    </section>
  )
}

function Risk({ evaluation }: { evaluation: Evaluation }) {
  if (evaluation.hops.length === 0) return null

  const riskiest = evaluation.hops
    .map((h) => componentById(h.componentId))
    .find((c) => c.riskScore === evaluation.riskScore)

  // Group the flat factor list by component, preserving route order.
  const byComponent = new Map<string, string[]>()
  for (const { componentId, factor } of evaluation.riskFactors) {
    byComponent.set(componentId, [...(byComponent.get(componentId) ?? []), factor])
  }

  return (
    <section>
      <h2>Where the risk sits</h2>
      <p>
        {evaluation.riskScore}/5 — a route is as risky as its riskiest node
        {riskiest && `, and here that is ${riskiest.name}`}.
      </p>
      <ul className="risk-groups">
        {[...byComponent.entries()].map(([componentId, factors]) => (
          <li key={componentId}>
            <h3>{componentById(componentId).name}</h3>
            <ul>
              {factors.map((factor) => (
                <li key={factor}>{factor}</li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Failures({ evaluation }: { evaluation: Evaluation }) {
  if (evaluation.failurePoints.length === 0) return null
  return (
    <section>
      <h2>What can go wrong</h2>
      <ul className="failures">
        {evaluation.failurePoints.map(({ componentId, failure }) => (
          <li key={`${componentId}-${failure.id}`}>
            <p className="failure-head">
              <strong>{failure.label}</strong> — {componentById(componentId).name}
            </p>
            <p className="failure-body">
              If {lowerFirst(failure.trigger)} — {lowerFirst(failure.consequence)}
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function EvaluationView({ evaluation }: { evaluation: Evaluation }) {
  return (
    <>
      <Outcome evaluation={evaluation} />
      <Breaks evaluation={evaluation} />
      {evaluation.hops.length > 0 && (
        <section>
          <h2>The route, hop by hop</h2>
          <ol className="hops">
            {evaluation.hops.map((hop, i) => (
              <Hop key={`${hop.componentId}-${i}`} hop={hop} index={i} />
            ))}
          </ol>
        </section>
      )}
      <Headroom evaluation={evaluation} />
      <Risk evaluation={evaluation} />
      <Failures evaluation={evaluation} />
    </>
  )
}
