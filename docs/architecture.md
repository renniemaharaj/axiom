# Axiom engine architecture

Axiom uses one expression tree from authoring through algebra, connections, history and rendering. A workspace tile supplies a tree, parameters, or a selected output to the engines. The engines return values, changes or scenes that the UI can display.

## Contracts

| Boundary | Responsibility |
| --- | --- |
| Expression and operator registry | `expression.ts` parses the written syntax into `Expr` nodes for literals, symbols and operations. Relations, roots, fractions, powers and pending shifts use the same operation nodes. IDs identify written elements for selection, animation and connections. Operators register their precedence, form, glyph and exact or approximate arithmetic. |
| Values and evaluation | `Rational` provides reduced BigInt fractions. `evaluateValue` and `evaluateStructure` use the same operator dispatch, scope and error rules. The latter attaches values to nodes for structural consumers. Values carry an exact rational where available, a finite numeric projection, or an explicit truth, unresolved or undefined status. |
| Symbolic math and solving | `polynomial.ts` provides rational-polynomial normalization, monomial construction, expansion and domain-aware comparison. `solve.ts` owns the quadratic discriminant and rational roots used by solving and factorization. `semantics.ts` supplies mathematical summaries and equivalence for reactive projections. |
| Transformations and notation | `registry.ts` applies contextual rules and records before and after trees, proof status, restrictions and element correspondence. Contextual simplify and expand keep their intermediate teaching steps. The legacy operation API uses shared exact and symbolic primitives and constructs its results as trees. Percent translation, compensation and consumption preserve pending shifts as operations. |
| Constraints and substitution | The constraint engine keeps a parsed nonzero predicate with each live condition array. Version 1 history retains the written condition for display and compatibility. Reloaded conditions are decoded on first use. Substitution transforms both the result tree and the associated predicate trees. Dragging a value from another tile passes a tree directly. |
| Connections and state | `connections.ts` applies link and port edits to workspace snapshots. `signals.ts` resolves named values and exposes structural and component outputs through the same link model. It resolves dependencies for the selected branch or pinned step, detects cycles and keeps unused or temporarily unavailable links attached. Manual values act as the fallback when a required name has no compatible source. |
| History and playback | `derivations.ts` records immutable step snapshots and branches. `timeline.ts` schedules their transitions and samples visible and branch-specific frames. `project.ts` uses the selected snapshot for both notation and signals. App-level undo and redo restore workspace snapshots, including edited links and history. |
| Rendering and graphing | `graph.ts` adapts a relation to a curve and evaluates samples and guards through the shared evaluator. The layout, spatial and animation modules turn values or structured changes into scenes. Svelte renders those scenes and sends input to the engines. |

Treat an expression tree as immutable after passing it to an engine. Several indexes and projection caches use tree identity. Use `operation`, `rationalTree`, `copyTree` and `freshIdentities` to construct or insert trees. A copied subtree needs fresh IDs, including when the same dimension is used twice. Parse at written input boundaries. Use `format` for written notation, labels and compatibility fields.

## Earlier engine consolidation

The existing AST, rational arithmetic, contextual rule registry, branch model and connection identities were sound foundations. The audit found separate graph and tile evaluation paths, repeated polynomial comparison and quadratic formulas, repeated substitution and normalization logic, arithmetic in the rectangle and normalization controls, and connection and playback update logic embedded in App event handlers.

- Graph samples now reject exact decimal zero denominators and undefined inner roots that could previously produce finite points through floating-point rounding or exponentiation.
- Agreeing named bindings retain the exact rational regardless of link order. A differing exact value still reports a conflict.
- Recorded domain conditions apply to truth-valued results. The summary and evaluator agree when a nonzero predicate evaluates to approximate zero.
- Undefined fractions are ineligible for normalization. The control can keep rendering other eligible actions.
- Browsing a step now supplies the same expression snapshot to the base notation scene and the signal graph.
- Prospective algebra consumers and older operation entry points can build and transform trees without formatting and parsing intermediate expressions.

## Code quality pass

| Severity | Finding | Resolution |
| --- | --- | --- |
| High | An asserted project type admitted malformed clip easing, connection flags, and nested transformation requests. Top-level expression snapshots could also admit duplicate element IDs. | `workspace-schema.ts` validates every admitted field before `storage.ts` checks cross-record invariants. The two modules preserve version 1 restoration and graph binding migration. |
| High | Repeated addition could stop advancing a graph tick at large coordinates. Number-line coordinate scaling could overflow before division. | Graph ticks use a bounded loop and deduplicate rounded positions. Invalid axis spans produce a diagnostic. Number-line coordinates scale after dividing by the range. |
| Medium | Fixed operand counts, optional fields, and nullable lookups depended on unchecked indexing and type assertions. | The shared operation factory enforces registered arity, expression nodes carry unary or binary operand tuples, and consumers handle absent values explicitly. |
| Medium | The browser adapter inherited a broad data type, and browser fixtures bypassed workspace validation. | Svelte Flow data exposes the named visual fields and typed event callbacks. Browser fixtures decode the same saved workspace format as the application. |
| Medium | Cross-tile substitution resolution lived in the root component and a second numeric evaluator remained in the parser module. | `workspace/substitution.ts` resolves the source and target snapshots and delegates the rewrite to the shared transformation registry. Scalar clients use the shared evaluator. |
| Medium | The baseline had no formatting, type-aware lint or CI quality gate. | Prettier, ESLint, strict Svelte checking, lint fixtures and runtime TypeScript import checks run under `npm run quality` in CI. |
| Low | Registry, expression tile, and root component mix several responsibilities. Unit coverage is concentrated in mathematics and workspace logic. | This pass moved persistence and cross-tile substitution into focused modules. These larger files remain candidates for focused changes when their workflows evolve. |

The schema uses Zod Mini at the JSON boundary. TypeScript's standard library types `JSON.parse` as `any`, so the decoder passes its result directly into runtime validation and admits only the validated project. JavaScript can throw arbitrary values. TypeScript infers `unknown` for caught values under strict mode and application code narrows them at the point of use. Svelte Flow exposes an untyped node discriminator in its upstream props declaration. Axiom consumes the explicitly typed data and selected props without reading that discriminator. The linter rejects explicit prohibited types, suppression directives, non-null assertions and unsafe assignments, arguments, members, calls, returns and assertions. These checks run on first-party TypeScript and Svelte, including tests and scripts.

The TypeScript configuration enables all requested strict checks. Existing public engine contracts have explicit return types enforced by lint. Architecture checks cover static runtime imports among first-party library TypeScript files and enforce the direction from renderers and workspace adapters toward engines. They do not attempt to model dynamic imports or Svelte template cycles.

The strict baseline probe reported 651 TypeScript diagnostics under the requested options before Svelte templates. A syntax-tree inventory found 10 explicit `unknown` types, 132 non-null assertions and 41 other assertions excluding const assertions. All three counts are now zero. The inventory found zero explicit `any` types and zero TypeScript suppression comments in both revisions. The baseline probe found one implicit parameter diagnostic. Type-aware checks also exposed unresolved generic types and third-party values in Svelte handlers and tests.

### Verification for this pass

| Check | Baseline | Quality pass |
| --- | ---: | ---: |
| Vitest tests | 111 passed | 117 passed |
| Chromium scenarios | 35 passed | 35 passed |
| Core math line / branch coverage | 94.18% / 81.80% | 93.97% / 82.30% |
| Signal resolution line / branch coverage | 99.37% / 88.66% | 98.85% / 87.19% |
| Timeline line / branch coverage | 99.27% / 77.35% | 96.59% / 76.19% |
| Persistence line / branch coverage | 77.90% / 76.53% | 84.48% / 76.53% |
| Overall line / branch coverage | 86.39% / 74.92% | 84.78% / 73.86% |
| Overall statement / function coverage | 82.53% / 82.85% | 81.95% / 81.96% |
| npm advisories | 0 | 0 |

The added regressions cover malformed persisted timing and links, nested rule requests, duplicate expression IDs, extreme graph ticks and sampling, and finite number-line coordinates. Coverage includes the new schema and workspace adapter. The cross-tile substitution path runs in Chromium and is outside the Vitest coverage exercised by the current suite.

The production JavaScript bundle grew from 507.22 kB to 541.30 kB minified, and from 172.87 kB to 183.37 kB gzipped. Rollup still reports the chunk-size warning and also reports two upstream Zod annotation comments. The lockfile comparison found no version changes or removals among existing packages. This pass added Zod for runtime decoding and added only development dependencies for formatting and linting.

## Geometry integration

A future shape can construct expressions using the shared tree factories. A rectangle can create a product of two dimension subtrees, use the symbolic engine to expand it, and evaluate it against dimension bindings. The same pattern applies to sums for perimeter, products for volume, and expressions involving powers and constants for circle mathematics. Transformations can write a normal mathematical change to the existing derivation and timeline. The contract test constructs dimensions with variables, expands the resulting product over seeded inputs, and passes the evaluated result through the existing workspace signal graph.

A new shape that publishes its own mathematical outputs will need a workspace adapter. The current signal producers and timeline tracks are expression items. Reuse their value, structure, conditions and changes contracts when adding that adapter. Measurement units, dimensional validation, positivity constraints, and geometry-specific transformations need their own domain rules over those shared mathematical values.

## Verification

The initial checkout passed 92 Vitest tests and 34 Playwright tests. The initial browser run used the cached Playwright Chromium because the lockfile's configured revision was missing. The final unified command uses the Chromium revision installed by Playwright.

| Suite | Baseline | Consolidated |
| --- | ---: | ---: |
| Engine, verification and scene contracts | 32 | 32 |
| Contextual transformations, derivations and pending operations | 22 | 22 |
| Arithmetic layout | 30 | 30 |
| Dependency, connection and playback integration | 8 | 13 |
| New engine regressions and seeded mathematical contracts | 0 | 14 |
| Browser arithmetic layout | 3 | 3 |
| Browser expression and timeline workflows | 16 | 16 |
| Browser signals and graph recovery | 2 | 3 |
| Browser studio workflows | 13 | 13 |
| **Total** | **126** | **146** |

The generated contracts use fixed seeds and exercise 48 cases each for dimension expressions, quadratic solutions and factorization, written and persisted tree round-trips, and pending percentages and normalization. A separate test repeatedly applies inverse rational scales. Existing assertions remain in place.

V8 coverage measures TypeScript engines, workspace logic and persistence during the 111 Vitest tests. Overall coverage is **86.39% lines**, **74.92% branches**, **82.53% statements**, and **82.85% functions**. Playwright behavior is verified separately.

| Area | Lines | Branches |
| --- | ---: | ---: |
| Core mathematics | 94.18% | 81.80% |
| Transformations | 87.01% | 74.08% |
| Signal resolution | 99.37% | 88.66% |
| Connection lifecycle | 93.33% | 70.58% |
| Derivation history | 82.97% | 65.51% |
| Playback scheduling and sampling | 99.27% | 77.35% |
| Persistence | 77.90% | 76.53% |

## Remaining limits

- The solver supports unrestricted single-variable equations through degree two. Inequality summaries cover supported linear intervals. Equivalence is conservative for radicals, transcendental expressions and differently written domain predicates.
- The parser, exact exponentiation, and symbolic expansion have size bounds. Approximate graph samples use finite floating-point coordinates. Extremely large intermediate values can exceed the scalar evaluator's finite numeric projection even when exact arithmetic can represent them.
- Version 1 saves encode recorded nonzero conditions as text. Malformed or descriptive legacy annotations remain display text. General constraint types and units will need an expanded persistence contract.
- Browser coverage is Chromium. The V8 report leaves animation interpolation, keyboard mapping, legacy import validation, and less common transformation branches as the largest remaining coverage gaps. It excludes Svelte components and real-time browser coverage.
