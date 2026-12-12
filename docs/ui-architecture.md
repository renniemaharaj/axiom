# Axiom UI architecture

## Audit and consolidation plan

The frontend audit covered the studio shell, both side panels, timeline and playback settings, canvas adapter, canvas tiles, formula and expression workflows, scene rendering, and scoped and global styles. Nine Svelte files exceeded 150 lines. The main concentration was in the 2,592-line app shell, the 1,376-line expression workspace, and the 514-line timeline. Those files mixed workspace commands, browser lifecycle, interaction state, layout, and markup. Geometry formula operations and the SVG renderer also combined several independent presentation responsibilities.

Panels repeated headings and empty states. File actions and playback settings independently implemented popover behavior. Contextual mathematics had separate arrow-key focus handlers and inline previews built directly from scenes. Canvas tile connectors exposed the same flow-library API in five features. The stylesheet combined per-feature dimensions, typography, colors, state selectors, and layout rules in one global file.

The consolidation first separated views at workspace, inspector, timeline, and contextual-expression boundaries. It then grouped commands and state by responsibility, extracted flow and scene adapters, and migrated repeated controls and notation to shared primitives. The existing regression suites provided the baseline for the structural moves.

## Component organization

| Location | Responsibility |
| --- | --- |
| `src/App.svelte` | Provides studio state and registers application shortcuts. |
| `src/lib/studio/` | Workspace shell, library, inspector, and timeline. Studio state modules own document history and persistence, playback, selection, presentation, canvas object commands, expression editing, and geometry interactions. |
| `src/lib/components/ui/` | General purpose controls and layout primitives. These components receive native attributes or snippets and have no dependency on workspace state. |
| `src/lib/components/` | Common math controls, expression entry, pane resizing, and inspector field composition. |
| `src/lib/renderers/svelte-flow/` | Projects workspace items and links into flow nodes and edges, then renders shared tile structure and type-specific content. |
| `src/lib/renderers/svelte-flow/expression/` | Per-tile selection, actions, notation controls, history, animation, and drag interaction. |
| `src/lib/engine/`, `src/lib/workspace/` | Framework-independent expressions, layouts, evaluation, transformations, measurements, history, and project or connection rules. |

The studio model and per-tile expression interaction use Svelte context at the owning boundary. Prefer props and snippets for general components. Keep transient focus and gestures near the view that owns them and send authored changes through the workspace commands so they participate in persistence and history.

## Shared primitives

- Use `Button` for text and labeled actions and `IconButton` for icon-only actions with accessible labels. `ActionGroup` and `MathActionToolbar` compose related controls. Native disabled actions leave the tab sequence. Contextual mathematical actions may stay focusable with `aria-disabled` to explain why they are unavailable.
- Use `Popover` for anchored content and `Dropdown` for an action list. Outside pointer presses dismiss a popover, and Escape dismisses it and returns focus to its trigger. Use `Tooltip` for additional descriptions. Use `Dialog` for modal focus containment and `ConfirmationActions` for confirm and cancel actions in either an inline or modal view.
- Compose `Input`, `SelectFrame`, and `Checkbox` with native labels. Use `InspectorRow` for labeled property fields, `InspectorSection` for flat or collapsible groups, and `PanelHeading` for pane titles. `Tabs` connects a tab list to panels and supports arrow keys, Home, and End.
- Use `ScrollArea` for bounded scroll regions and `PaneResizer` for workspace separators. `TileResizer` and pane separators share pointer tracking while applying their own domain-specific constraints.
- Use `EmptyState` and `StatusMessage` for empty views and feedback. Use `ExpressionSource` for written math entry with shared Enter, Escape, and keypad behavior, and `ExpressionNotation` to render an expression tree.
- Compose `TileSurface`, `TileHeader`, `NodeConnector`, and `NodeOutputRow` inside the flow adapter. The existing tile body, footer, branch outputs, and resize controls provide common canvas behavior. Geometry can lay out measurements in pairs, expressions can expose branch strips, and spatial or graph tiles can supply their own scene.

## Learning references

Keep a section review on its reference tile so the canvas, inspector, and timeline keep their usual roles. Recap links a key idea to its lesson, Practice offers hints and retries, and Knowledge test records answers. Render the assessment only in the selected mode; store submissions on the reference item rather than creating a separate practice canvas.

A demonstration should show a worked example. An experiment should ask the learner to predict something, change an input, and inspect the consequence. For example, the parity demonstration pairs seven counters, then eight; its experiment changes the integer without introducing unrelated classifications. Use `NumberStepper` for bounded numeric entry and keep a slider when dragging directly represents the mathematical action. Group fields by content width so they can wrap as the reference tile narrows.

For symbolic experiments, author a `workpad` block with an engine expression. It composes `ExpressionWorkspace`, the same symbol selection, toolbar, previews, drag rules, animation, and branch history used in an expression tile. Both hosts use `workspace/expression-commands.ts` to plan and record transformations. A reference owns scratch history per activity for its open session; reset returns only that example to its starting expression. Canvas-only actions such as wiring a pinned output are not offered there. Keep explanatory identities as notation rather than creating a new editable document for each line of a proof.

## Typography and tokens

Both themes supply the same surface, foreground, border, accent, focus, and validation roles from `src/styles/tokens.css`. The file also defines the spacing scale, radii, row and control sizes, icon sizes, shadows, disabled opacity, motion durations, and stacking layers. Use local dimensions for spatial coordinates and content-driven layout such as graph proportions and minimum tile sizes.

| Role | Application |
| --- | --- |
| Application title, workspace title | Product identity and editable document title. |
| Panel and section headings | Workspace, Inspector, Timeline, and labeled subdivisions. |
| Tile title | Shared tile header name. |
| Body and control | Default interface copy and field labels. |
| Description, metadata, caption | Hints and secondary copy, state details, and compact labels. |
| Mathematical source and result | Monospace authored syntax and typeset mathematical values. |

`src/styles/typography.css` connects these roles to the interface. Application text uses Inter and scene notation uses STIX Two Text. `notation-typography.ts` defines sizes for connectors, inline expressions, previews, and tile notation, plus the scale for scripts and fractions. The layout engine positions fraction bars, exponent and subscript boxes, variable italics, and operator spacing. Preserve units as distinct parts of the mathematical result when rendering measurements. Use text formatting for labels, source editing, and accessibility descriptions.

## Development and verification

Run `npm run dev` and open `/_ui` on the local Vite server. The showcase mounts only in development. Its tabs demonstrate controls, focus, tooltip explanations, validation, dialogs, typography, and tile composition. The theme button applies the same palette definitions as the application.

Keep a component at 150 lines or fewer after formatting. Count its markup, script, styles, comments, and blank lines. Extract a feature view or a focused behavior module when responsibilities diverge. Keep a reusable implementation only where its consumers share the interaction or presentation contract. Run `npm run check:ui` for the size check and `npm run quality` for formatting, lint, typing, architecture checks, unit and Chromium suites, build, and audit. The quality workflow runs these commands in CI.

Keep automated coverage proportional to complexity, risk, and regression potential. Prefer engine or workspace tests for mathematical and state contracts, and browser tests for meaningful integration workflows, accessibility behaviors, or known regressions. Do not add dedicated tests for routine button clicks, menu toggles, panel visibility, or opening and closing tabs.
