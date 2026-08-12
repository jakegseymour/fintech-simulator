import { useState } from 'react'
import './App.css'
import { evaluate } from './engine/evaluate.ts'
import { judgeMission } from './engine/judge.ts'
import { applyShock } from './engine/shock.ts'
import { componentById, components } from './engine/components.ts'
import { missionById, missions } from './engine/missions.ts'
import type { Asset, Route, ShockResult } from './engine/types.ts'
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

/** Free play always starts where corridor 01 starts: naira in a Nigerian bank. */
const FREE_PLAY_ORIGIN: Asset = { currency: 'NGN', form: 'bank-balance', venue: 'NG' }

function App() {
  // All the state in the app: the amount being sent, the hops clicked
  // together, which mission frames the work, and — for shock missions — the
  // moment of commitment: whether the route was sent, and what the shock did
  // to it. Everything else is derived during render.
  const [principalDigits, setPrincipalDigits] = useState('16500000')
  const [hopIds, setHopIds] = useState(INITIAL_HOP_IDS)
  const [missionId, setMissionId] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const [firedShock, setFiredShock] = useState<ShockResult | null>(null)

  const mission = missionId === null ? null : missionById(missionId)
  const route: Route = {
    amount: mission ? mission.amount : Number(principalDigits || '0'),
    origin: mission ? mission.origin : FREE_PLAY_ORIGIN,
    hops: hopIds.map(componentById),
  }

  // Hops before the strike point are committed history. If the player re-adds
  // the shocked component after the strike, the shock still holds — the door
  // stays closed, and the evaluation is truncated at the re-entry.
  const lockedCount = firedShock ? firedShock.atHopIndex : 0
  const reEntryIndex = firedShock
    ? hopIds.slice(lockedCount).indexOf(firedShock.componentId)
    : -1
  const truncateAt = reEntryIndex >= 0 ? lockedCount + reEntryIndex : null
  const result =
    truncateAt !== null
      ? evaluate({ ...route, hops: route.hops.slice(0, truncateAt) })
      : evaluate(route)
  const verdict = mission ? judgeMission(mission, result) : null

  // A shock mission's route is a plan until it is sent; the banner and the
  // shock both wait for that moment.
  const awaitingSend = mission?.shock !== undefined && !sent

  const send = () => {
    setSent(true)
    if (!mission?.shock) return
    const struck = applyShock(route, mission.shock)
    if (struck) {
      setFiredShock(struck)
      // The plan beyond the strike point is dead; the committed hops stay.
      setHopIds((prev) => prev.slice(0, struck.atHopIndex))
    }
  }

  // Switching context resets the board: a mission starts from an empty route,
  // free play starts from the known-good stablecoin path.
  const selectMission = (id: string | null) => {
    setMissionId(id)
    setHopIds(id === null ? INITIAL_HOP_IDS : [])
    setSent(false)
    setFiredShock(null)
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
        awaitingSend={awaitingSend}
        canSend={awaitingSend && result.valid}
        shock={firedShock}
        onSelect={selectMission}
        onSend={send}
      />

      <RouteBuilder
        palette={mission ? mission.palette.map(componentById) : components}
        route={route}
        principalLocked={mission !== null}
        lockedCount={lockedCount}
        closedComponentId={firedShock ? firedShock.componentId : null}
        onPrincipalChange={setPrincipalDigits}
        onAdd={(id) => setHopIds((prev) => [...prev, id])}
        onRemove={(index) => setHopIds((prev) => prev.filter((_, i) => i !== index))}
        onClear={() => setHopIds((prev) => prev.slice(0, lockedCount))}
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
