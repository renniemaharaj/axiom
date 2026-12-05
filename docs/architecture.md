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

## Audit findings and resolved regressions

The existing AST, rational arithmetic, contextual rule registry, branch model and connection identities were sound foundations. The audit found separate graph and tile evaluation paths, repeated polynomial comparison and quadratic formulas, repeated substitution and normalization logic, arithmetic in the rectangle and normalization controls, and connection and playback update logic embedded in App event handlers.

- Graph samples now reject exact decimal zero denominators and undefined inner roots that could previously produce finite points through floating-point rounding or exponentiation.
- Agreeing named bindings retain the exact rational regardless of link order. A differing exact value still reports a conflict.
- Recorded domain conditions apply to truth-valued results. The summary and evaluator agree when a nonzero predicate evaluates to approximate zero.
- Undefined fractions are ineligible for normalization. The control can keep rendering other eligible actions.
- Browsing a step now supplies the same expression snapshot to the base notation scene and the signal graph.
- Prospective algebra consumers and older operation entry points can build and transform trees without formatting and parsing intermediate expressions.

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
