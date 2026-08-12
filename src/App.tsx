import { useState } from 'react'
import './App.css'
import { evaluate } from './engine/evaluate.ts'
import { judgeMission } from './engine/judge.ts'
import { componentById, components } from './engine/components.ts'
import { missionById, missions } from './engine/missions.ts'
import type { Route } from './engine/types.ts'
import { EvaluationView } from './ui/EvaluationView.tsx'
import { MissionPanel } from './ui/MissionPanel.tsx'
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
  // All the state in the app: what the player is sending, the hops they've
  // clicked together, and which mission (if any) frames the work. The amount
  // is kept as a digit string because that is what the input field actually
  // holds; it becomes a number at the moment the Route is assembled.
  const [principalDigits, setPrincipalDigits] = useState('16500000')
  const [hopIds, setHopIds] = useState(INITIAL_HOP_IDS)
  const [missionId, setMissionId] = useState<string | null>(null)

  // Everything else is derived during render, not stored. A mission fixes the
  // principal and restricts the palette; free play is the absence of one.
  const mission = missionId === null ? null : missionById(missionId)
  const route: Route = {
    principal: mission
      ? mission.principal
      : { amount: Number(principalDigits || '0'), currency: 'NGN' },
    hops: hopIds.map(componentById),
  }
  const result = evaluate(route)
  const verdict = mission ? judgeMission(mission, result) : null

  // Switching context resets the board: a mission starts from an empty route,
  // free play starts from the known-good stablecoin path.
  const selectMission = (id: string | null) => {
    setMissionId(id)
    setHopIds(id === null ? INITIAL_HOP_IDS : [])
  }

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
        Pick a mission and build a route that satisfies it — or stay in free
        play and tinker. The evaluator re-judges on every change.
      </p>

      <MissionPanel
        missions={missions}
        selectedId={missionId}
        verdict={verdict}
        onSelect={selectMission}
      />

      <RouteBuilder
        palette={mission ? mission.palette.map(componentById) : components}
        route={route}
        principalLocked={mission !== null}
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
