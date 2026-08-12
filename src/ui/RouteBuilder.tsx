import type { Component, Route } from '../engine/types.ts'
import { canAppend } from '../engine/evaluate.ts'
import { formatMoney } from './format.ts'

/**
 * The click-to-add builder.
 *
 * Deliberately stateless: the route and the amount live in App, and this
 * component only renders them and reports clicks upward through callbacks.
 * "Lifting state up" is the pattern — the builder and the evaluation view are
 * siblings, so their shared truth has to live in the parent above both.
 *
 * Clicks are never blocked. The palette hints at what connects — asking the
 * engine via canAppend(), not re-deriving the rule — but a component that
 * won't connect still appends, and the evaluation below explains the break.
 * The UI never gatekeeps; the engine judges.
 */

type Props = {
  palette: Component[]
  route: Route
  /** True when a mission fixes the principal — the ask is not the player's to edit. */
  principalLocked: boolean
  /** Hops below this index are committed: the money already moved through them. */
  lockedCount: number
  /** A component a shock has closed for the rest of the mission, if any. */
  closedComponentId: string | null
  onPrincipalChange: (digits: string) => void
  onAdd: (id: string) => void
  onRemove: (index: number) => void
  onClear: () => void
}

export function RouteBuilder({
  palette,
  route,
  principalLocked,
  lockedCount,
  closedComponentId,
  onPrincipalChange,
  onAdd,
  onRemove,
  onClear,
}: Props) {
  const amount = route.amount

  return (
    <section className="builder">
      <h2>Build the route</h2>

      <label className="principal">
        <span className="principal-label">Sending</span>
        {principalLocked ? (
          <span className="principal-fixed">
            {formatMoney({ amount: route.amount, currency: route.origin.currency })}
          </span>
        ) : (
          <span className="principal-field">
            <span aria-hidden="true">₦</span>
            <input
              inputMode="numeric"
              placeholder="0"
              aria-label="Amount to send, in naira"
              // The state is a digit string; the commas are display only.
              value={amount > 0 ? amount.toLocaleString('en-US') : ''}
              onChange={(e) => onPrincipalChange(e.target.value.replace(/[^0-9]/g, '').slice(0, 12))}
            />
          </span>
        )}
      </label>

      <div className="route-line">
        {route.hops.length === 0 ? (
          <p className="route-empty">No hops yet — click components below to add them.</p>
        ) : (
          <ol className="route-chips" aria-label="Route so far">
            {route.hops.map((hop, i) => {
              // Committed hops are history: the money already moved through
              // them, so there is nothing to remove.
              const locked = i < lockedCount
              return (
                <li className={locked ? 'route-chip route-chip-locked' : 'route-chip'} key={`${hop.id}-${i}`}>
                  <span className="route-chip-n">{locked ? '✓' : i + 1}</span>
                  {hop.name}
                  {!locked && (
                    <button
                      type="button"
                      className="route-chip-x"
                      onClick={() => onRemove(i)}
                      aria-label={`Remove ${hop.name}`}
                    >
                      ×
                    </button>
                  )}
                </li>
              )
            })}
          </ol>
        )}
        {route.hops.length > lockedCount && (
          <button type="button" className="route-clear" onClick={onClear}>
            clear
          </button>
        )}
      </div>

      <ul className="palette">
        {palette.map((c) => {
          const closed = c.id === closedComponentId
          const fits = canAppend(route, c)
          return (
            <li key={c.id}>
              <button type="button" className="palette-item" onClick={() => onAdd(c.id)}>
                <span className="palette-name">{c.name}</span>
                <span className="palette-role">{c.role}</span>
                <span
                  className={
                    closed
                      ? 'palette-fit palette-fit-closed'
                      : fits
                        ? 'palette-fit'
                        : 'palette-fit palette-fit-no'
                  }
                >
                  {closed ? '✗ closed today' : fits ? '✓ connects' : 'won’t connect'}
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      <p className="builder-hint">
        Anything can be clicked. A component that won’t connect is added anyway — the
        evaluation below says where the route stops and why.
      </p>
    </section>
  )
}
