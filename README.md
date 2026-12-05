# <img src="public/favicon.svg" alt="" width="32" height="32"> Axiom Math Studio

Axiom is a browser-based workspace for exploring algebra and geometry. Arrange expressions, shapes, and graphs on a canvas, link equations to plots, and replay algebraic transformations on a timeline. Workspaces save locally and can be exported and reopened as JSON.

![Axiom workspace with a quadratic expression linked to its graph, alongside the inspector and timeline](docs/axiom-studio.png)

## Run locally

Use Node.js 22.12 or later.

```sh
npm ci
npm run dev
```

## Run the tests

Install the Playwright browser once after installing the dependencies.

```sh
npx playwright install chromium
npm run test:all
```

`npm run test:all` runs the Vitest suite with coverage, then the Playwright browser suite. Open `coverage/index.html` for the detailed report.

| Command | Scope |
| --- | --- |
| `npm test` | All Vitest tests without coverage |
| `npm test -- tests/engine.test.ts tests/math-reliability.test.ts` | Engine regressions and seeded mathematical invariants |
| `npm test -- tests/expression-tile.test.ts tests/reactive-signals.test.ts` | Contextual rules, dependencies, history and playback |
| `npm test -- tests/arithmetic-layout.test.ts` | Arithmetic scene layout |
| `npm run test:browser` | All browser workflows |
| `npm run test:coverage` | V8 coverage without running Playwright |
| `npm run check && npm run build` | Type checking and production build |

The [engine architecture and verification report](docs/architecture.md) describes the shared contracts and geometry integration points.
