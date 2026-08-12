# Payment Routing Simulator

A simulation of cross-border payment routing. You are given a mission — move money
from A to B under constraints — and you construct the route from components. The
app evaluates the route live and explains, in words, why it works, what it costs,
and what breaks.

The point is to **operate** the financial system, not inspect it.

**Live:** https://fintech-simulator-vert.vercel.app

> All figures in this simulator are authored estimates, labelled illustrative
> in-app. They are not quoted rates and should not be used to price anything.

## Status

**Session 5 complete.** The world is populated: 14 components covering every
role, giving three genuinely different ways across the corridor — the
traditional path (bank FX window → SWIFT → US correspondent → HK inbound),
the stablecoin paths (USDT/Tron and USDC/Solana with issuer redemption), and
an orchestrator bundle — plus the pieces to mix them. Figures are authored
from corridor research and labelled illustrative in-app. The JSON boundary
is now validated at load (every field, every enum, the cross-field
invariants), not cast. Missions are the remaining piece.

| File | What it is |
| ---- | ---------- |
| [`src/engine/types.ts`](src/engine/types.ts) | The vocabulary — components, assets, routes, results |
| [`src/engine/evaluate.ts`](src/engine/evaluate.ts) | `evaluate(route)`, the pure function |
| [`src/data/components.json`](src/data/components.json) | 14 components, researched, illustrative figures |
| [`src/engine/validate.ts`](src/engine/validate.ts) | Runtime validation at the JSON boundary |
| [`src/ui/RouteBuilder.tsx`](src/ui/RouteBuilder.tsx) | The click-to-add builder — stateless; state lives in `App` |
| [`src/ui/EvaluationView.tsx`](src/ui/EvaluationView.tsx) | The view — a pure function of the engine's output |
| [`src/ui/format.ts`](src/ui/format.ts) | Money / time / bps display helpers |

## Architecture

Three primitives, and everything else is a view over them:

| Primitive      | Shape                | Role                                                            |
| -------------- | -------------------- | --------------------------------------------------------------- |
| **Components** | JSON                 | What a node accepts/emits, cost, time, capacity, risk, failures. |
| **Evaluator**  | Pure function        | `evaluate(route)` → cost, time, capacity, risk, failure points.  |
| **Missions**   | JSON                 | Constraints plus the available component palette.                |

The evaluator is a pure function on purpose: it has no React in it, no fetching,
no state. That makes it testable in isolation and reusable by every future view.

See [VISION.md](./VISION.md) for what is deliberately out of scope.

## V1 scope

- One corridor: **Nigeria → China**. Sender holds NGN; recipient wants USD in Hong Kong.
- ~15 components covering every role once — collection PSP, local bank, OTC desk,
  USDT, USDC, issuer, chains (Tron, Solana), orchestrator, SWIFT, correspondent
  bank, HK bank, payout partner.
- 6 missions, as an arc: $10k traditional → $10k via stablecoins → cost-capped
  comparison → $5M (capacity bites) → a 30-minute deadline → a mid-route shock
  forcing a reroute.
- Two mechanics that must survive V1: every node has to justify itself, and
  failures inject mid-route with reasons stated in words.
- Click-to-add route building. No drag-and-drop.

## Stack

Vite + React + TypeScript, client-only, deployed on Vercel. No server, no database,
no accounts in V1 — every calculation runs in the browser. Next.js is deferred to
V2, when accounts and a database make a server necessary.

## Running it

```sh
npm install
npm run dev      # dev server with hot reload
npm run build    # typecheck + production build to dist/
npm run preview  # serve the built dist/ locally
npm run lint
```

## Deploying

Push to `main`. Vercel builds and deploys automatically. Any other branch gets a
preview URL instead. The footer shows the build timestamp, so you can confirm a
deploy actually landed rather than reading a cached page.
