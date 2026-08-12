import type { AssetForm, Component, ComponentRole, CurrencyCode, Mission, Venue } from './types.ts'

/**
 * Runtime validation for component data.
 *
 * The JSON boundary used to be a bare `as Component[]` — a promise with no
 * check behind it. Now that the component set is authored in volume (and will
 * arrive from outside this repo), a malformed entry should fail loudly at load
 * with a message naming the component and the field, not surface later as a
 * NaN three hops into an evaluation.
 *
 * Every problem is collected before throwing, so one bad data drop reads as
 * one complete list of fixes rather than a whack-a-mole of single errors.
 */

const CURRENCIES = ['NGN', 'USD', 'USDT', 'USDC', 'HKD', 'CNY'] as const
const FORMS = ['bank-balance', 'cash', 'token', 'card-payment'] as const
const VENUES = ['NG', 'US', 'HK', 'CN', 'TRON', 'SOLANA'] as const
const ROLES = ['collection', 'fx', 'transfer', 'settlement', 'payout'] as const
const AVAILABILITIES = ['24/7', 'business-hours'] as const

// Drift guards: if a union in types.ts gains a member missing from the lists
// above, these stop compiling. The validator can never silently fall behind
// the type it validates.
type Assert<T extends true> = T
type Covers<Union extends string, List extends readonly string[]> =
  Exclude<Union, List[number]> extends never ? true : false
export type _CurrenciesCovered = Assert<Covers<CurrencyCode, typeof CURRENCIES>>
export type _FormsCovered = Assert<Covers<AssetForm, typeof FORMS>>
export type _VenuesCovered = Assert<Covers<Venue, typeof VENUES>>
export type _RolesCovered = Assert<Covers<ComponentRole, typeof ROLES>>

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0
}

function isNumberAtLeast(v: unknown, floor: number): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= floor
}

function oneOf(v: unknown, list: readonly string[]): boolean {
  return typeof v === 'string' && list.includes(v)
}

/** Validate one asset triple; report problems through `bad` under `label.*`. */
function checkAsset(asset: unknown, label: string, bad: (message: string) => void): void {
  if (!isRecord(asset)) {
    bad(`${label} must be an asset object`)
    return
  }
  if (!oneOf(asset.currency, CURRENCIES)) bad(`${label}.currency must be one of ${CURRENCIES.join(', ')}`)
  if (!oneOf(asset.form, FORMS)) bad(`${label}.form must be one of ${FORMS.join(', ')}`)
  if (!oneOf(asset.venue, VENUES)) bad(`${label}.venue must be one of ${VENUES.join(', ')}`)
}

export function validateComponents(raw: unknown): Component[] {
  if (!Array.isArray(raw)) {
    throw new Error('Component data must be a JSON array.')
  }

  const errors: string[] = []
  const seenIds = new Set<string>()

  raw.forEach((c, index) => {
    const id = isRecord(c) && isNonEmptyString(c.id) ? c.id : `#${index}`
    const bad = (message: string) => errors.push(`components[${index}] (${id}): ${message}`)

    if (!isRecord(c)) {
      bad('must be an object')
      return
    }

    if (!isNonEmptyString(c.id)) bad('id must be a non-empty string')
    else if (seenIds.has(c.id)) bad('duplicate id')
    else seenIds.add(c.id)

    if (!isNonEmptyString(c.name)) bad('name must be a non-empty string')
    if (!oneOf(c.role, ROLES)) bad(`role must be one of ${ROLES.join(', ')}`)
    if (!isNonEmptyString(c.justification)) bad('justification must be a non-empty string — every node has to justify itself')

    checkAsset(c.accepts, 'accepts', bad)
    checkAsset(c.emits, 'emits', bad)

    if (!isRecord(c.fee)) {
      bad('fee must be an object')
    } else {
      if (!isNumberAtLeast(c.fee.percentBps, 0)) bad('fee.percentBps must be a number ≥ 0')
      if (!isNumberAtLeast(c.fee.fixed, 0)) bad('fee.fixed must be a number ≥ 0')
      if (c.fee.minimum !== undefined && !isNumberAtLeast(c.fee.minimum, 0))
        bad('fee.minimum, when present, must be a number ≥ 0')
    }

    // fx must exist exactly when the component changes currency. Both halves
    // of the rule matter: a converter with no quote can't be priced, and a
    // quote on a non-converter would be silently ignored by the evaluator.
    const acceptsCurrency = isRecord(c.accepts) ? c.accepts.currency : undefined
    const emitsCurrency = isRecord(c.emits) ? c.emits.currency : undefined
    const changesCurrency = acceptsCurrency !== emitsCurrency
    if (changesCurrency && !isRecord(c.fx)) {
      bad('fx is required when accepts.currency differs from emits.currency')
    }
    if (!changesCurrency && c.fx !== undefined) {
      bad('fx must be absent when the component does not change currency')
    }
    if (isRecord(c.fx)) {
      if (!(typeof c.fx.midRate === 'number' && Number.isFinite(c.fx.midRate) && c.fx.midRate > 0))
        bad('fx.midRate must be a number > 0')
      if (!isNumberAtLeast(c.fx.spreadBps, 0)) bad('fx.spreadBps must be a number ≥ 0')
    }

    if (!isRecord(c.time)) {
      bad('time must be an object')
    } else {
      if (!isNumberAtLeast(c.time.minMinutes, 0)) bad('time.minMinutes must be a number ≥ 0')
      if (!isNumberAtLeast(c.time.maxMinutes, 0)) bad('time.maxMinutes must be a number ≥ 0')
      if (
        isNumberAtLeast(c.time.minMinutes, 0) &&
        isNumberAtLeast(c.time.maxMinutes, 0) &&
        c.time.maxMinutes < c.time.minMinutes
      )
        bad('time.maxMinutes must be ≥ time.minMinutes')
      if (!oneOf(c.time.availability, AVAILABILITIES))
        bad(`time.availability must be one of ${AVAILABILITIES.join(', ')}`)
    }

    if (!isRecord(c.capacity)) {
      bad('capacity must be an object')
    } else {
      if (!(typeof c.capacity.maxPerTransaction === 'number' && c.capacity.maxPerTransaction > 0))
        bad('capacity.maxPerTransaction must be a number > 0')
      if (!oneOf(c.capacity.currency, CURRENCIES))
        bad(`capacity.currency must be one of ${CURRENCIES.join(', ')}`)
      else if (acceptsCurrency !== undefined && c.capacity.currency !== acceptsCurrency)
        bad(
          'capacity.currency must equal accepts.currency — the ceiling is checked against the amount arriving, so they must share a unit',
        )
      if (!isNonEmptyString(c.capacity.reason)) bad('capacity.reason must be a non-empty string')
    }

    if (!(typeof c.riskScore === 'number' && Number.isInteger(c.riskScore) && c.riskScore >= 1 && c.riskScore <= 5))
      bad('riskScore must be an integer from 1 to 5')

    if (!Array.isArray(c.riskFactors) || c.riskFactors.some((f) => !isNonEmptyString(f)))
      bad('riskFactors must be an array of non-empty strings')

    if (!Array.isArray(c.failureModes)) {
      bad('failureModes must be an array')
    } else {
      const failureIds = new Set<string>()
      c.failureModes.forEach((f, fi) => {
        if (!isRecord(f)) {
          bad(`failureModes[${fi}] must be an object`)
          return
        }
        for (const field of ['id', 'label', 'trigger', 'consequence'] as const) {
          if (!isNonEmptyString(f[field])) bad(`failureModes[${fi}].${field} must be a non-empty string`)
        }
        if (isNonEmptyString(f.id)) {
          if (failureIds.has(f.id)) bad(`failureModes[${fi}].id "${f.id}" is duplicated within the component`)
          failureIds.add(f.id)
        }
      })
    }
  })

  if (errors.length > 0) {
    throw new Error(`Component data failed validation:\n- ${errors.join('\n- ')}`)
  }

  // The checks above are exactly the Component contract, so this cast is now
  // a conclusion rather than a promise.
  return raw as Component[]
}

/**
 * Validate mission data. Takes the component set so a mission cannot
 * reference a palette entry, shock target, or failure mode that does not
 * exist — the cross-file invariants a type system can't see.
 */
export function validateMissions(raw: unknown, componentSet: readonly Component[]): Mission[] {
  const knownComponentIds = new Set(componentSet.map((c) => c.id))
  if (!Array.isArray(raw)) {
    throw new Error('Mission data must be a JSON array.')
  }

  const errors: string[] = []
  const seenIds = new Set<string>()

  raw.forEach((m, index) => {
    const id = isRecord(m) && isNonEmptyString(m.id) ? m.id : `#${index}`
    const bad = (message: string) => errors.push(`missions[${index}] (${id}): ${message}`)

    if (!isRecord(m)) {
      bad('must be an object')
      return
    }

    if (!isNonEmptyString(m.id)) bad('id must be a non-empty string')
    else if (seenIds.has(m.id)) bad('duplicate id')
    else seenIds.add(m.id)

    if (!isNonEmptyString(m.title)) bad('title must be a non-empty string')
    if (!isNonEmptyString(m.brief)) bad('brief must be a non-empty string — the situation is the mission')

    if (!(typeof m.amount === 'number' && m.amount > 0)) bad('amount must be a number > 0')
    checkAsset(m.origin, 'origin', bad)

    if (!Array.isArray(m.palette) || m.palette.length === 0 || m.palette.some((p) => !isNonEmptyString(p))) {
      bad('palette must be a non-empty array of component ids')
    } else {
      const seen = new Set<string>()
      for (const componentId of m.palette) {
        if (!knownComponentIds.has(componentId)) bad(`palette references unknown component "${componentId}"`)
        if (seen.has(componentId)) bad(`palette lists "${componentId}" twice`)
        seen.add(componentId)
      }
    }

    if (!isRecord(m.constraints)) {
      bad('constraints must be an object')
    } else {
      checkAsset(m.constraints.arrival, 'constraints.arrival', bad)
      if (m.constraints.deadlineMinutes !== undefined && !isNumberAtLeast(m.constraints.deadlineMinutes, 1))
        bad('constraints.deadlineMinutes, when present, must be a number ≥ 1')
      if (m.constraints.maxCostBps !== undefined && !isNumberAtLeast(m.constraints.maxCostBps, 0))
        bad('constraints.maxCostBps, when present, must be a number ≥ 0')
      if (m.constraints.minReceived !== undefined && !isNumberAtLeast(m.constraints.minReceived, 0))
        bad('constraints.minReceived, when present, must be a number ≥ 0')
    }

    if (m.shock !== undefined) {
      if (!isRecord(m.shock)) {
        bad('shock, when present, must be an object')
      } else if (!isNonEmptyString(m.shock.componentId) || !isNonEmptyString(m.shock.failureId)) {
        bad('shock.componentId and shock.failureId must be non-empty strings')
      } else {
        const shock = m.shock
        const struck = componentSet.find((c) => c.id === shock.componentId)
        if (!struck) {
          bad(`shock.componentId references unknown component "${shock.componentId}"`)
        } else {
          if (!struck.failureModes.some((f) => f.id === shock.failureId))
            bad(`shock.failureId "${shock.failureId}" is not a failure mode of "${struck.id}"`)
          if (Array.isArray(m.palette) && !m.palette.includes(struck.id))
            bad('shock.componentId must be in the mission palette — a shock the player cannot walk into never fires')
        }
      }
    }
  })

  if (errors.length > 0) {
    throw new Error(`Mission data failed validation:\n- ${errors.join('\n- ')}`)
  }

  return raw as Mission[]
}
