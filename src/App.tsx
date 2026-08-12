import './App.css'
import { evaluate } from './engine/evaluate.ts'
import { hardcodedRoute } from './routes/hardcoded.ts'

const buildDate = new Date(__BUILD_TIME__)

// Evaluated once at module load. The route is a constant and evaluate() is
// pure, so there is nothing here for React to re-run.
const result = evaluate(hardcodedRoute)

function App() {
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

      <section className="status">
        <h2>Evaluator output — raw</h2>
        <p>
          One hardcoded route through five components, evaluated by a pure
          function. No route builder and no formatting yet: this is the engine's
          actual return value, printed as-is.
        </p>
        <pre className="raw">{JSON.stringify(result, null, 2)}</pre>
      </section>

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
