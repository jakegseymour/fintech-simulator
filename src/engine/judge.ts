import type { ConstraintVerdict, Evaluation, Mission, MissionVerdict } from './types.ts'
import { assetsMatch, describeAsset } from './evaluate.ts'

/**
 * Judge a route's evaluation against a mission's constraints.
 *
 * Pure, like evaluate(): same inputs, same verdict, no side effects. Each
 * constraint is judged separately and explained in words — the mission panel
 * renders these verdicts verbatim, because the explanation is the product.
 *
 * A constraint can be met, failed, or not judgeable yet (`met: null`) — an
 * incomplete route has no cost to cap and nothing arriving to count. The
 * exception is the deadline: a route can be over the clock before it is even
 * finished, and that is a real verdict, not a pending one.
 */

/** Engine-side duration words. Deliberately not imported from the UI —
    the engine owns its own prose, the way RouteBreak explanations already do.
    One decimal of precision above the minute scale: verdicts compare two
    durations in one sentence, and rounding both to "2 days" would make a
    correct failure read as a contradiction. */
function duration(minutes: number): string {
  if (minutes < 90) return `${Math.round(minutes)} minutes`
  if (minutes < 48 * 60) return `${parseFloat((minutes / 60).toFixed(1))} hours`
  return `${parseFloat((minutes / (24 * 60)).toFixed(1))} days`
}

function percent(bps: number): string {
  return `${parseFloat((bps / 100).toFixed(2))}%`
}

export function judgeMission(mission: Mission, evaluation: Evaluation): MissionVerdict {
  const c = mission.constraints
  const verdicts: ConstraintVerdict[] = []

  // Cost and amount are meaningless until the route delivers the arrival
  // asset: a stranded route "receives" whatever currency it stopped in, and
  // comparing that against a USD threshold would be the exact category error
  // the asset triple exists to prevent. Deadline is the one constraint that
  // can fail early — time already spent is spent in any currency.
  const delivered =
    evaluation.valid &&
    evaluation.finalAsset !== null &&
    assetsMatch(evaluation.finalAsset, c.arrival)

  // Arrival — always judged. An invalid route delivers nothing, which is a
  // failure, not a pending state.
  {
    const label = `Arrives as ${describeAsset(c.arrival)}`
    if (!evaluation.valid || !evaluation.finalAsset) {
      verdicts.push({
        id: 'arrival',
        label,
        met: false,
        explanation: 'Nothing arrives — the route does not complete.',
      })
    } else if (assetsMatch(evaluation.finalAsset, c.arrival)) {
      verdicts.push({
        id: 'arrival',
        label,
        met: true,
        explanation: `The money lands as ${describeAsset(evaluation.finalAsset)}.`,
      })
    } else {
      verdicts.push({
        id: 'arrival',
        label,
        met: false,
        explanation: `The route ends holding ${describeAsset(evaluation.finalAsset)} — not what the recipient needs.`,
      })
    }
  }

  if (c.deadlineMinutes !== undefined) {
    const label = `Lands within ${duration(c.deadlineMinutes)}, guaranteed`
    if (evaluation.maxMinutes > c.deadlineMinutes) {
      verdicts.push({
        id: 'deadline',
        label,
        met: false,
        explanation: evaluation.valid
          ? `Worst case is ${duration(evaluation.maxMinutes)} against a ${duration(c.deadlineMinutes)} window. Best case is ${duration(evaluation.minMinutes)} — but possible is not guaranteed, and the mission says guaranteed.`
          : `The hops so far already carry ${duration(evaluation.maxMinutes)} of worst-case time. Over the clock before the route even completes.`,
      })
    } else if (!delivered) {
      verdicts.push({
        id: 'deadline',
        label,
        met: null,
        explanation:
          evaluation.maxMinutes > 0
            ? `${duration(evaluation.maxMinutes)} of worst-case time spent so far — judged in full when the route reaches the destination.`
            : 'Judged when the route reaches the destination.',
      })
    } else {
      verdicts.push({
        id: 'deadline',
        label,
        met: true,
        explanation: `Worst case ${duration(evaluation.maxMinutes)} fits the ${duration(c.deadlineMinutes)} window${
          evaluation.dependsOnBusinessHours
            ? ' — assuming its business-hours legs are open when the money reaches them'
            : ''
        }.`,
      })
    }
  }

  if (c.maxCostBps !== undefined) {
    const label = `All-in cost under ${percent(c.maxCostBps)}`
    if (!delivered || evaluation.totalCostBps === null) {
      verdicts.push({
        id: 'cost',
        label,
        met: null,
        explanation: 'Judged when the route reaches the destination.',
      })
    } else if (evaluation.totalCostBps <= c.maxCostBps) {
      verdicts.push({
        id: 'cost',
        label,
        met: true,
        explanation: `${percent(evaluation.totalCostBps)} against a ${percent(c.maxCostBps)} ceiling.`,
      })
    } else {
      verdicts.push({
        id: 'cost',
        label,
        met: false,
        explanation: `${percent(evaluation.totalCostBps)} blows the ${percent(c.maxCostBps)} ceiling.`,
      })
    }
  }

  if (c.minReceived !== undefined) {
    const label = `At least ${c.minReceived.toLocaleString('en-US')} ${c.arrival.currency} received`
    if (!delivered || !evaluation.received) {
      verdicts.push({
        id: 'amount',
        label,
        met: null,
        explanation: 'Judged when the route reaches the destination.',
      })
    } else if (evaluation.received.amount >= c.minReceived) {
      verdicts.push({
        id: 'amount',
        label,
        met: true,
        explanation: `${evaluation.received.amount.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${evaluation.received.currency} arrives.`,
      })
    } else {
      verdicts.push({
        id: 'amount',
        label,
        met: false,
        explanation: `Only ${evaluation.received.amount.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${evaluation.received.currency} survives the fees and the spread.`,
      })
    }
  }

  return {
    accomplished: verdicts.every((v) => v.met === true),
    verdicts,
  }
}
