import { useState } from 'react'
import './App.css'
import { evaluate } from './engine/evaluate.ts'
import { componentById, components } from './engine/components.ts'
import type { Route } from './engine/types.ts'
import { EvaluationView } from './ui/EvaluationView.tsx'
import { RouteBuilder } from './ui/RouteBuilder.tsx'

const buildDate = new Date(__BUILD_TIME__)

/** The known-good starting point: the stablecoin path from session 2. */
const INITIAL_HOP_IDS = [
  'psp-ng-collection',
  'otc-ng-usdt',
  'chain-tron',
  'otc-hk-usd',
  'bank-hk-payout',
]

function App() {
  // The only state in the app: what the player is sending, and the hops
  // they've clicked together. The amount is kept as a digit string because
  // that is what the input field actually holds; it becomes a number at the
  // moment the Route is assembled.
  const [principalDigits, setPrincipalDigits] = useState('16500000')
  const [hopIds, setHopIds] = useState(INITIAL_HOP_IDS)

  // Everything else is derived during render, not stored. evaluate() is pure
  // and the route is five hops, so recomputing on every keystroke costs
  // nothing and there is no second copy of the truth to keep in sync.
  const route: Route = {
    principal: { amount: Number(principalDigits || '0'), currency: 'NGN' },
    hops: hopIds.map(componentById),
  }
  const result = evaluate(route)

  return (
    <main>
      <header>
        <p className="eyebrow">Corridor 01 — Nigeria → China</p>
        <h1>Payment Routing Simulator</h1>
        <p className="lede">
          Move money from A to B under constraints. Build the route yourself,
          and find out what it costs, how long it takes, and where it breaks.
        </p>
      </header>

      <p className="route-note">
        It starts on the stablecoin path. Change the amount, remove a hop, or
        clear it and click a route together yourself — the evaluator re-judges
        on every change.
      </p>

      <RouteBuilder
        palette={components}
        route={route}
        onPrincipalChange={setPrincipalDigits}
        onAdd={(id) => setHopIds((prev) => [...prev, id])}
        onRemove={(index) => setHopIds((prev) => prev.filter((_, i) => i !== index))}
        onClear={() => setHopIds([])}
      />

      <EvaluationView evaluation={result} />

      <details className="raw-wrap">
        <summary>Engine output, raw</summary>
        <pre className="raw">{JSON.stringify(result, null, 2)}</pre>
      </details>

      <footer>
        <p className="disclaimer">
          All figures in this simulator are illustrative estimates, not
          quoted rates.
        </p>
        <p className="build">
          Build{' '}
          <time dateTime={__BUILD_TIME__}>
            {buildDate.toISOString().replace('T', ' ').slice(0, 16)} UTC
          </time>
        </p>
      </footer>
    </main>
  )
}

export default App
