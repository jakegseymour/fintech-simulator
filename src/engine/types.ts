/**
 * The vocabulary of the simulator.
 *
 * Everything here is data-shape only — no logic, no React. The evaluator in
 * `evaluate.ts` is a pure function over these types, which is what makes it
 * testable on its own and reusable by any future view.
 */

/* ------------------------------------------------------------------ *
 * Money and assets
 * ------------------------------------------------------------------ */

/**
 * Currencies in play for corridor 01 (Nigeria → China). Stablecoins are listed
 * as currencies rather than as a separate concept on purpose: to a route, USDT
 * is just another unit of account that some components accept and others don't.
 * What makes it different is captured by `AssetForm` below.
 */
export type CurrencyCode = 'NGN' | 'USD' | 'USDT' | 'USDC' | 'HKD' | 'CNY'

/**
 * The *form* value takes at a point in the route. This is the field that stops
 * the simulator from being a toy: 10,000 USD as a bank balance in Hong Kong and
 * 10,000 USDT as a token on Tron are the same number and not the same thing.
 * You cannot wire a token, and you cannot send a bank balance to a wallet
 * address — something has to convert it, and that something charges.
 */
export type AssetForm =
  | 'bank-balance' // sits in an account, moves by transfer message
  | 'cash' // physical notes, moves by hand
  | 'token' // on-chain balance, moves by signed transaction
  | 'card-payment' // an authorised card charge, not yet settled funds

/**
 * Where the value sits. Two components only connect if the value is in the same
 * place as well as the same currency and form — this is what makes "get it to
 * Hong Kong" an actual problem rather than a label.
 */
export type Venue =
  | 'NG' // in the Nigerian banking system
  | 'US' // in the US banking system — USD clears through New York
  | 'HK' // in the Hong Kong banking system
  | 'CN' // in the mainland Chinese banking system
  | 'TRON' // on the Tron chain
  | 'SOLANA' // on the Solana chain

/** A currency amount. Never a bare number — the unit is half the meaning. */
export type Money = {
  amount: number
  currency: CurrencyCode
}

/**
 * A complete description of value at rest: how much, in what form, and where.
 * Route validity is an adjacency check on this shape — one component's `emits`
 * must match the next one's `accepts` on all three axes.
 */
export type Asset = {
  currency: CurrencyCode
  form: AssetForm
  venue: Venue
}

/* ------------------------------------------------------------------ *
 * What a component charges
 * ------------------------------------------------------------------ */

/**
 * A fee, in the two shapes fees actually come in — and usually both at once.
 *
 * `fixed` is denominated in the component's `accepts.currency`, so the
 * evaluator never needs a global rate table to apply a fee. Keeping that
 * invariant in the authoring rather than the code is a deliberate trade: it
 * costs discipline in the JSON and saves a whole conversion layer in the engine.
 */
export type Fee = {
  /** Proportional part, in basis points. 150 bps = 1.5%. */
  percentBps: number
  /** Flat part, in the component's accepted currency. A SWIFT lifting fee is this. */
  fixed: number
  /** Floor on the total fee, if the component has one. */
  minimum?: number
}

/**
 * The exchange rate a component quotes, when it changes currency.
 *
 * Split into mid-market rate and spread rather than one blended "the rate you
 * get", because the spread is the part that is a cost and the part that is
 * invisible on a receipt. The evaluator prices it as a cost explicitly.
 *
 * `midRate` is emitted currency per one accepted currency.
 */
export type FxQuote = {
  midRate: number
  spreadBps: number
}

/* ------------------------------------------------------------------ *
 * What a component costs you in time, and what it can carry
 * ------------------------------------------------------------------ */

/**
 * Settlement time as a range, because it is never a single number, plus when
 * the component is actually open. A chain settles in minutes at 3am on a
 * Sunday; a correspondent bank does not. Missions with deadlines depend on the
 * difference.
 */
export type SettlementTime = {
  minMinutes: number
  maxMinutes: number
  availability: '24/7' | 'business-hours'
}

/**
 * The ceiling on a single transaction through this component. Liquidity is the
 * constraint that turns a working $10k route into a broken $5M one, so it is a
 * first-class field rather than a note.
 */
export type Capacity = {
  maxPerTransaction: number
  /** Currency of `maxPerTransaction`; matches `accepts.currency`. */
  currency: CurrencyCode
  /** Why the ceiling is where it is, in words. Shown to the player. */
  reason: string
}

/**
 * What can go wrong here. `trigger` is prose for now — the mid-route shock
 * mechanic in later sessions will need it to become machine-readable, and that
 * change is deliberately deferred rather than guessed at.
 */
export type FailureMode = {
  id: string
  label: string
  trigger: string
  consequence: string
}

/* ------------------------------------------------------------------ *
 * The component itself
 * ------------------------------------------------------------------ */

/** The job a component does in a route. */
export type ComponentRole =
  | 'collection' // takes money from the sender
  | 'fx' // changes one currency into another
  | 'transfer' // moves value between venues
  | 'settlement' // finalises value in the destination system
  | 'payout' // delivers to the recipient

/**
 * A node in a route.
 *
 * `justification` exists because of a rule the product is built on: every node
 * has to justify itself. If a component cannot say in one sentence why a route
 * needs it, it should not be in the palette.
 */
export type Component = {
  id: string
  name: string
  role: ComponentRole
  /** One sentence: why a route would include this. */
  justification: string

  accepts: Asset
  emits: Asset

  fee: Fee
  /** Present only when `accepts.currency` differs from `emits.currency`. */
  fx?: FxQuote

  time: SettlementTime
  capacity: Capacity

  /** 1 (boring and safe) to 5 (this is the part that will bite you). */
  riskScore: 1 | 2 | 3 | 4 | 5
  /** What drives that score, in words. */
  riskFactors: string[]

  failureModes: FailureMode[]
}

/* ------------------------------------------------------------------ *
 * Routes and results
 * ------------------------------------------------------------------ */

/**
 * What the player built: an amount, the asset it starts as, and an ordered
 * list of components.
 *
 * `origin` is a full asset triple, not just a currency — a route that begins
 * with "USDT on Tron" (pre-positioned treasury, or money stranded mid-journey
 * by a shock) starts from a real place, and the first hop has to accept
 * exactly that, the same way every later hop does.
 */
export type Route = {
  amount: number
  origin: Asset
  hops: Component[]
}

/* ------------------------------------------------------------------ *
 * Missions
 * ------------------------------------------------------------------ */

/**
 * What a mission demands. `arrival` is required — every mission knows where
 * the money must land, as a full asset triple, because "USD" arriving as
 * tokens in a wallet is not the mission accomplished.
 */
export type MissionConstraints = {
  arrival: Asset
  /** Worst-case route time must fit inside this. Guaranteed, not hopeful. */
  deadlineMinutes?: number
  /** Ceiling on totalCostBps. */
  maxCostBps?: number
  /** The recipient must receive at least this much, in the arrival currency. */
  minReceived?: number
}

/**
 * A mid-route shock: the world hitting back, as authored data. When a sent
 * route includes the named component, its named failure mode fires there —
 * deterministically, because a mission is a scenario, not a slot machine.
 */
export type Shock = {
  componentId: string
  failureId: string
}

/**
 * A mission: a situation in words, a fixed ask, a restricted palette, and
 * constraints. Pure data — the arc is authored as JSON and validated at load
 * exactly like components.
 */
export type Mission = {
  id: string
  title: string
  /** The situation. Prose, second person, no numbers the constraints don't back. */
  brief: string
  amount: number
  /** The asset the sender holds at the start. */
  origin: Asset
  /** Component ids available in this mission's palette. */
  palette: string[]
  constraints: MissionConstraints
  /** Present on missions where the plan is not the journey. */
  shock?: Shock
}

/** Where a shock left the money: the fact of the strike, in engine terms. */
export type ShockResult = {
  /** Index of the struck hop in the sent route. */
  atHopIndex: number
  componentId: string
  componentName: string
  failure: FailureMode
  /** The money as it stands, stranded where the failure caught it. */
  stranded: { amount: number; asset: Asset }
  /** Time already spent reaching the strike point. */
  elapsedMinMinutes: number
  elapsedMaxMinutes: number
}

/** One constraint, judged, with the verdict explained in words. */
export type ConstraintVerdict = {
  id: 'arrival' | 'deadline' | 'cost' | 'amount'
  label: string
  /** true = met, false = failed, null = not judgeable until the route completes. */
  met: boolean | null
  explanation: string
}

export type MissionVerdict = {
  accomplished: boolean
  verdicts: ConstraintVerdict[]
}

/** A reason the route does not work. */
export type RouteBreak = {
  /** Index of the hop where it breaks; -1 means the route's entry point. */
  hopIndex: number
  kind: 'no-hops' | 'nothing-to-send' | 'origin-mismatch' | 'asset-mismatch' | 'over-capacity'
  /** Plain-language explanation. The product is the explanation, not the number. */
  explanation: string
}

/** What one hop did to the money passing through it. */
export type HopResult = {
  componentId: string
  componentName: string
  in: Money
  /** Fee taken, in the accepted currency. */
  fee: number
  /** Cost of the FX spread, in the accepted currency. Zero if no conversion. */
  spreadCost: number
  out: Money
  minMinutes: number
  maxMinutes: number
}

/**
 * The result of evaluating a route.
 *
 * `totalCostBps` is measured the honest way: compare what actually arrives
 * against what would arrive at mid-market with no fees. Summing fees does not
 * work across currencies, and it also lets a route hide its spread.
 */
export type Evaluation = {
  valid: boolean
  breaks: RouteBreak[]
  hops: HopResult[]

  sent: Money
  /** What the recipient gets. Null if the route breaks before the end. */
  received: Money | null
  /** The asset the last hop hands over, when the route completes. What
      "received" *is*, not just how much of it. */
  finalAsset: Asset | null
  /** What the recipient would get at mid-market with no fees at all. */
  idealReceived: Money | null
  /** Total cost as basis points of the ideal. 250 = you lost 2.5% to the route. */
  totalCostBps: number | null

  minMinutes: number
  maxMinutes: number
  /** True if any hop only runs in business hours — the stated time assumes it's open. */
  dependsOnBusinessHours: boolean

  /** The hop that caps the route, and at what. */
  bindingCapacity: { componentId: string; limit: Money; reason: string } | null
  /** Highest risk score on the route, and every factor behind it. */
  riskScore: number
  riskFactors: { componentId: string; factor: string }[]
  failurePoints: { componentId: string; failure: FailureMode }[]
}
