# Vision

Everything here is **deliberately out of V1**. This file exists so the ideas stay
recorded without leaking into scope. Nothing below should be built until V1 ships.

## Architectural bet

V1 has three primitives:

1. **Components** — JSON: what a node accepts and emits, cost (bps + fixed), time,
   capacity, compliance risk, failure modes, plus editorial card copy.
2. **Evaluator** — a pure function: route in → cost, time, capacity, risk, failure
   points out, each with a plain-language reason.
3. **Missions** — JSON: constraints plus the available component palette.

Almost every item below is either a **view over the evaluator** or a **content
pack**. That is the bet: breadth becomes a publishing schedule, not a rewrite.
New corridors ship like issues of a magazine.

## Parked

### Content packs (no new code)
- More corridors and countries beyond Nigeria → China.
- The company directory — real firms mapped onto component roles.

### Views over the evaluator
- **X-ray mode** — expose the evaluator's intermediate reasoning per hop.
- **Shocks** — the failure-injection mechanic, generalised beyond V1's scripted case.
- **Economics view** — who captures the spread at each hop.
- **Counterfactual worlds** — re-run a route with one rule of the system changed.
- **Strategy trees** — branching consequences across multiple missions.
- **Power map** — who can block or price a corridor, and why.

### Genuinely new systems
- **Competitive mode** — routes scored against other players' routes.
- **Geography layer** — a map view of corridors. Future home for the D3 map work.
- **Accounts and saved progress** — this is V2, and it is the reason V2 exists.
  Accounts need a database, a database needs a server, and a server is what
  Next.js adds over Vite. Migrating at that moment is the point: the migration
  itself teaches what the framework is for.
