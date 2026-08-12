import type { Route, Shock, ShockResult } from './types.ts'
import { evaluate } from './evaluate.ts'

/**
 * Apply an authored shock to a sent route.
 *
 * Pure, like everything else in the engine. Returns where the failure caught
 * the money — or null when the shock has nothing to strike: the route never
 * visits the shocked component (the player dodged, deliberately or not), or
 * it was already broken before reaching it (that break speaks for itself).
 *
 * The strike lands on arrival: the money reaches the hop and the hop's
 * service fails, so the stranded state is exactly what the previous hops
 * handed over — no fee taken, no time spent at the failed hop. What the
 * failure costs beyond that is said in its own words.
 *
 * Implementation is a truncated evaluation, not new math: the money's state
 * on arrival at hop N is by definition the result of hops 0..N-1.
 */
export function applyShock(route: Route, shock: Shock): ShockResult | null {
  const atHopIndex = route.hops.findIndex((c) => c.id === shock.componentId)
  if (atHopIndex === -1) return null

  const component = route.hops[atHopIndex]
  const failure = component.failureModes.find((f) => f.id === shock.failureId)
  if (!failure) return null // unreachable behind the validator, but never invent a failure

  if (atHopIndex === 0) {
    return {
      atHopIndex,
      componentId: component.id,
      componentName: component.name,
      failure,
      stranded: { amount: route.amount, asset: route.origin },
      elapsedMinMinutes: 0,
      elapsedMaxMinutes: 0,
    }
  }

  const prefix = evaluate({ ...route, hops: route.hops.slice(0, atHopIndex) })
  if (!prefix.valid || !prefix.received || !prefix.finalAsset) return null

  return {
    atHopIndex,
    componentId: component.id,
    componentName: component.name,
    failure,
    stranded: { amount: prefix.received.amount, asset: prefix.finalAsset },
    elapsedMinMinutes: prefix.minMinutes,
    elapsedMaxMinutes: prefix.maxMinutes,
  }
}
