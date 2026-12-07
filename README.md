# <img src="public/favicon.svg" alt="" width="32" height="32"> Axiom Math Studio

Axiom is a browser-based workspace for exploring algebra and geometry. Arrange expressions, shapes, and graphs on a canvas, link equations to plots, and replay algebraic transformations on a timeline. Workspaces save locally and can be exported and reopened as JSON.

![Axiom workspace with a quadratic expression linked to its graph, alongside the inspector and timeline](docs/axiom-studio.png)

## Run locally

Use Node.js 22.12 or later.

```sh
npm ci
npm run dev
```

## Embed a workspace

Select **Export embed** beside **Save**. Adjust the workspace controls, appearance and playback in the live preview, then copy **Embed HTML** into an external page. **Embed URL** fits smaller workspaces into an iframe URL. **Workspace instructions** contains the versioned JSON for custom integrations.

The [external HTML fixture](tests/fixtures/embed.html) shows the actual Axiom parabola linked to its expression. Serve the fixture over HTTP or HTTPS. The Chromium integration tests serve the fixture and Axiom on separate origins.

The runtime at `/embed` reconstructs the workspace in memory. A URL embed carries its instructions in `#workspace=` followed by URI-encoded JSON. A script embed sets the runtime's `parent` query parameter to the embedding page's exact origin. It waits for `ready`, sends `initialize` with the same `requestId` and an `instructions` JSON string, then receives `initialized` or `error`. Every message carries `channel: "axiom.embed"` and `version: 1`. The generated HTML handles this exchange.

Production hosts should serve `embed.html` at `/embed` and apply the route-specific framing policy in [public/_headers](public/_headers). Keep the main studio protected from framing.

## Verify changes

Install the Playwright browser once after installing the dependencies.

```sh
npx playwright install chromium
npm run quality
```

`npm run quality` checks formatting, lint, lint fixtures, strict types, runtime imports, Vitest coverage, Chromium regressions, the production build and npm advisories. Open `coverage/index.html` for the detailed coverage report. The GitHub Actions workflow runs the same command.

| Command | Scope |
| --- | --- |
| `npm test` | All Vitest tests without coverage |
| `npm test -- tests/engine.test.ts tests/math-reliability.test.ts` | Engine regressions and seeded mathematical invariants |
| `npm test -- tests/expression-tile.test.ts tests/reactive-signals.test.ts` | Contextual rules, dependencies, history and playback |
| `npm test -- tests/arithmetic-layout.test.ts` | Arithmetic scene layout |
| `npm run test:browser` | All browser workflows |
| `npm run test:coverage` | V8 coverage without running Playwright |
| `npm run test:all` | Vitest coverage and Chromium workflows |
| `npm run format:check` | Prettier verification for source, tests and tooling |
| `npm run format` | Apply repository formatting |
| `npm run lint` | Type-aware TypeScript and Svelte linting and import boundaries |
| `npm run test:lint` | Verify lint rules against deliberately invalid and valid fixtures |
| `npm run check` | Strict TypeScript and Svelte type checking |
| `npm run check:architecture` | Detect runtime import cycles in library TypeScript modules |
| `npm run build` | Create the production bundle |
| `npm run audit` | Check the lockfile against npm advisories |

The [engine architecture and verification report](docs/architecture.md) describes the shared contracts and geometry integration points.

See the [UI architecture and component showcase](docs/ui-architecture.md) for frontend development conventions.
