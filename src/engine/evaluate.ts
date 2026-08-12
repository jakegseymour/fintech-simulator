import type {
  Asset,
  Component,
  Evaluation,
  FailureMode,
  HopResult,
  Money,
  Route,
  RouteBreak,
} from './types.ts'

/**
 * Two assets connect only if they agree on all three axes. Same currency in a
 * different form (USD in a bank vs USDT in a wallet) does not connect, and
 * neither does the same currency in the same form in a different country.
 *
 * Exported because the mission judge asks the same question of the arrival
 * constraint — one definition of "the same asset", used everywhere.
 */
export function assetsMatch(a: Asset, b: Asset): boolean {
  return a.currency === b.currency && a.form === b.form && a.venue === b.venue
}

export function describeAsset(a: Asset): string {
  return `${a.currency} as ${a.form} in ${a.venue}`
}

/**
 * Would `next` connect if appended to this route? Same rules evaluate()
 * enforces: an empty route needs the principal's currency; otherwise the
 * previous hop's emitted asset must match on all three axes.
 *
 * The palette uses this for hints only — clicks are never blocked. The UI
 * asking the engine, rather than re-implementing the rule, is the point: one
 * definition of "connects", used everywhere.
 */
export function canAppend(route: Route, next: Component): boolean {
  const tail = route.hops.at(-1)
  if (!tail) return assetsMatch(route.origin, next.accepts)
  return assetsMatch(tail.emits, next.accepts)
}

/**
 * Apply one component's fee to an amount. Returns the fee itself, not the net,
 * so the caller can report it.
 */
function feeFor(component: Component, amount: number): number {
  const { percentBps, fixed, minimum } = component.fee
  const raw = (amount * percentBps) / 10000 + fixed
  return minimum === undefined ? raw : Math.max(raw, minimum)
}

/**
 * Evaluate a route.
 *
 * Pure: same route in, same result out, no side effects, no React, no I/O.
 *
 * The money is walked forward one hop at a time, because that is how it really
 * works — each component takes its cut from what reaches it, not from what the
 * sender originally sent. A route with five 1% fees does not cost 5%.
 *
 * The same walk is run twice: once for real, and once with every fee and spread
 * set to zero. The gap between the two is the true cost of the route, which is
 * the only figure that survives crossing currencies.
 */
export function evaluate(route: Route): Evaluation {
  const breaks: RouteBreak[] = []
  const hops: HopResult[] = []
  const riskFactors: { componentId: string; factor: string }[] = []
  const failurePoints: { componentId: string; failure: FailureMode }[] = []

  const sent: Money = { amount: route.amount, currency: route.origin.currency }

  // Empty route: nothing to say, and no pretending otherwise.
  if (route.hops.length === 0) {
    return {
      valid: false,
      breaks: [
        {
          hopIndex: -1,
          kind: 'no-hops',
          explanation: 'The route has no components in it, so the money has nowhere to go.',
        },
      ],
      hops: [],
      sent,
      received: null,
      finalAsset: null,
      idealReceived: null,
      totalCostBps: null,
      minMinutes: 0,
      maxMinutes: 0,
      dependsOnBusinessHours: false,
      bindingCapacity: null,
      riskScore: 0,
      riskFactors: [],
      failurePoints: [],
    }
  }

  // Sending nothing is not a route, and fixed fees on a zero amount would
  // otherwise walk the money negative — a nonsense the engine refuses to emit.
  if (route.amount <= 0) {
    breaks.push({
      hopIndex: -1,
      kind: 'nothing-to-send',
      explanation: 'There is nothing to send. Enter an amount and the route can be judged.',
    })
  }

  // The sender's money has to be exactly what the first component takes — the
  // same three-axis check every later hop faces. A route starting from USDT
  // on Tron cannot begin at a naira desk.
  const entry = route.hops[0]
  if (!assetsMatch(route.origin, entry.accepts)) {
    breaks.push({
      hopIndex: -1,
      kind: 'origin-mismatch',
      explanation:
        `The sender is holding ${describeAsset(route.origin)}, but ${entry.name} ` +
        `only accepts ${describeAsset(entry.accepts)}.`,
    })
  }

  let running: Money = { ...sent }
  // The counterfactual: the same journey with no fees and no spread.
  let ideal = route.amount

  let minMinutes = 0
  let maxMinutes = 0
  let dependsOnBusinessHours = false
  let riskScore = 0
  let bindingCapacity: Evaluation['bindingCapacity'] = null
  // Capacity headroom is tracked as a ratio so hops in different currencies
  // stay comparable — the tightest hop wins regardless of its unit.
  let tightestHeadroom = Infinity
  let broken = breaks.length > 0

  for (let i = 0; i < route.hops.length && !broken; i++) {
    const c = route.hops[i]

    // Does what arrived match what this component takes?
    const arriving: Asset =
      i === 0
        ? entry.accepts
        : route.hops[i - 1].emits
    if (!assetsMatch(arriving, c.accepts)) {
      breaks.push({
        hopIndex: i,
        kind: 'asset-mismatch',
        explanation:
          `${route.hops[i - 1].name} hands over ${describeAsset(arriving)}, but ` +
          `${c.name} takes ${describeAsset(c.accepts)}. Nothing bridges that gap, ` +
          `so the route stops here.`,
      })
      broken = true
      break
    }

    // Can it carry this much?
    if (running.amount > c.capacity.maxPerTransaction) {
      breaks.push({
        hopIndex: i,
        kind: 'over-capacity',
        explanation:
          `${c.name} can take at most ${c.capacity.maxPerTransaction.toLocaleString()} ` +
          `${c.capacity.currency} in one go, and ${running.amount.toLocaleString()} ` +
          `${running.currency} reaches it. ${c.capacity.reason}`,
      })
      broken = true
      break
    }

    const headroom = c.capacity.maxPerTransaction / running.amount
    if (headroom < tightestHeadroom) {
      tightestHeadroom = headroom
      bindingCapacity = {
        componentId: c.id,
        limit: { amount: c.capacity.maxPerTransaction, currency: c.capacity.currency },
        reason: c.capacity.reason,
      }
    }

    // Fee comes off first, in the currency that arrived.
    const fee = feeFor(c, running.amount)
    const net = running.amount - fee
    let idealNet = ideal

    // Then conversion, if this component changes currency. The spread is
    // charged against the mid-market rate and reported as its own cost, so it
    // cannot hide inside "the rate you got".
    let out = net
    let spreadCost = 0
    if (c.fx) {
      const atMid = net * c.fx.midRate
      const atQuoted = atMid * (1 - c.fx.spreadBps / 10000)
      // Expressed in the accepted currency so it sits alongside the fee.
      spreadCost = (atMid - atQuoted) / c.fx.midRate
      out = atQuoted
      idealNet = ideal * c.fx.midRate
    }

    hops.push({
      componentId: c.id,
      componentName: c.name,
      in: { ...running },
      fee,
      spreadCost,
      out: { amount: out, currency: c.emits.currency },
      minMinutes: c.time.minMinutes,
      maxMinutes: c.time.maxMinutes,
    })

    running = { amount: out, currency: c.emits.currency }
    ideal = idealNet

    minMinutes += c.time.minMinutes
    maxMinutes += c.time.maxMinutes
    if (c.time.availability === 'business-hours') dependsOnBusinessHours = true
    riskScore = Math.max(riskScore, c.riskScore)
    for (const factor of c.riskFactors) riskFactors.push({ componentId: c.id, factor })
    for (const failure of c.failureModes) failurePoints.push({ componentId: c.id, failure })
  }

  const valid = breaks.length === 0
  const received = valid ? running : null
  const idealReceived: Money | null = valid ? { amount: ideal, currency: running.currency } : null
  const totalCostBps =
    valid && idealReceived && idealReceived.amount > 0
      ? ((idealReceived.amount - running.amount) / idealReceived.amount) * 10000
      : null

  return {
    valid,
    breaks,
    hops,
    sent,
    received,
    finalAsset: valid ? route.hops[route.hops.length - 1].emits : null,
    idealReceived,
    totalCostBps,
    minMinutes,
    maxMinutes,
    dependsOnBusinessHours,
    bindingCapacity: valid ? bindingCapacity : null,
    riskScore,
    riskFactors,
    failurePoints,
  }
}
