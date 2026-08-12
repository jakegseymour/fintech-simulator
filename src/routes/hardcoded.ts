import type { Route } from '../engine/types.ts'
import { componentById } from '../engine/components.ts'

/**
 * One route, written by hand, so the evaluator has something to evaluate before
 * there is any UI to build routes with.
 *
 * The stablecoin path: naira out of a Nigerian bank, into USDT at a Lagos desk,
 * across on Tron, back into dollars at a Hong Kong desk, then into the
 * recipient's account. Roughly $10,000 at an illustrative 1,650 NGN/USD.
 *
 * This file is temporary by design — session 3's route builder replaces it.
 */
export const hardcodedRoute: Route = {
  principal: { amount: 16_500_000, currency: 'NGN' },
  hops: [
    componentById('psp-ng-collection'),
    componentById('otc-ng-usdt'),
    componentById('chain-tron'),
    componentById('otc-hk-usd'),
    componentById('bank-hk-payout'),
  ],
}
