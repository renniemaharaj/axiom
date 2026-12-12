# <img src="public/favicon.svg" alt="" width="32" height="32"> Axiom Math Studio

Axiom is a browser-based math workspace for exploring arithmetic, symbolic algebra, graphing, geometry, and trigonometry. Arrange expressions, graphs, and diagrams on a shared canvas, connect them so changes flow between tiles, and replay your work step by step.

[Open Axiom Math Studio](https://axiom.thewriterco.com/)

![Axiom workspace with a quadratic expression linked to its graph, alongside the inspector and timeline](docs/axiom-studio.png)

## What you can do

- **Work through algebra.** Simplify, expand, factor, substitute, and balance expressions and equations. Solve real single-variable linear and quadratic equations, and keep alternate derivations in separate branches.
- **Graph live equations.** Link equations and functions to a coordinate plane. Edit the expression or its inputs and watch the plot update. Plot trigonometric functions in degrees or radians.
- **Follow the mathematical progression.** Read notation in context, connect fractions with decimals and percentages, compare rates, and explore data and probability. Change class counts to see how a histogram or cumulative frequency curve responds, then try the section’s practice and knowledge test.
- **Visualize arithmetic.** Use number lines, arithmetic blocks, fraction bars and circles, and algebraic area models. Explore multiplication with an interactive chart and rectangular arrays.
- **Measure shapes and solids.** Explore polygons, composite regions, prisms, and pyramids. Work with symbolic dimensions, inspect formulas for perimeter, area, surface area, and volume, and convert compatible units.
- **Solve triangles.** Find missing sides and angles from known measurements using Pythagoras, the sine rule, and the cosine rule. Explore bearings and inclines, and compare both solutions when two triangles fit the given measurements.
- **Connect and replay your work.** Feed expression values and geometry measurements into other tiles. Scrub or replay algebraic and geometric changes on the timeline, or play derivation branches side by side.
- **Explore interactive references.** Open contextual help alongside a tile or pin a reference to the canvas. Explore triangle classifications and a visual proof of the Pythagorean theorem.
- **Save and share.** Save workspaces in the browser, export and reopen them as JSON, or [embed an interactive workspace](#embed-a-workspace) on another site.

Hold **Ctrl** and drag or scroll on the canvas to pan with a trackpad. Release **Ctrl** to return to your previous canvas tool.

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

## License

Axiom Math Studio is available under the [MIT License](LICENSE).
