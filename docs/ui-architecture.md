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

Use `SegmentedControl` for mutually exclusive commands (not tab panels). Supply `options`, `value`, and `onSelect`; the owner decides what a selection changes. The compact joined presentation fits settings and formula overlays. The optional `graphic` snippet adds an icon, or supplies the entire visible content in the `icons` presentation; always supply a descriptive option label. Arrow keys, Home, and End move focus, while Enter or Space activates the focused choice. Keep `SelectFrame` around the native `select`, with labels, values, disabled state and change handlers on the select itself.

In an inspector, use `InspectorRow`'s generated id for the input and `stacked` for full-width fields. `InspectorChoice` handles boolean properties. Compose written math fields with `InspectorExpressionSource`: it associates the hint or error with the editor and routes Apply and keyboard commit through the same callback. Use `StatusMessage` for dynamic validation and `Button` with `tone="field"` for compact field actions. `IconButton`'s `size` changes its glyph; `compact` changes its footprint.

Timeline and proof transports compose `ActionGroup` and labeled `IconButton`s. The timeline owns seeking, direction and branch participation; a `sequence` owns its local progress unless the reference supplies progress. Share presentation, not clocks. Keep native elements where their interaction is the component: tablist tabs, pointer/keyboard resize handles and positioned canvas/timeline surfaces.

## Learning references

Author curriculum in `workspace/learning/` and `workspace/references/`, not in new topic-specific Svelte views. For a lesson, register its concept and progression entry, then compose `theory`, `demonstration` and `experiment` in `lesson-content.ts`. Use static `ReferenceBlock[]` for fixed content or an experiment function when options affect the blocks. `ReferenceContent` and `ReferenceBlockView` dispatch those blocks to the same renderers in documents, standalone tiles, and help spaces.

Choose `formula` for an identity, `workpad` for a manipulable expression, `numbers` for bounded parameters, `sequence` for stepped scenes, `notation` for registry entries, and `proof` for a note and ordered steps. Use concept ids for prerequisites and related ideas; `ConceptList` renders both dependencies and recap key ideas. `LearningDisclosure` provides native summary navigation for prerequisites, proofs, practice hints and recap notation. Recaps use the same notation block as lessons. Add a block renderer only when an existing kind cannot express the teaching interaction.

Mark self-contained references with `standalonePresentation: 'document'`. Standalone tabs render those references in a scrolling `ReferenceArticle`, using the same `StandaloneReference` item renderer as canvas nodes. References that need another object (such as a guided exercise on a linked number line) use `'canvas'`. A reference pinned to a canvas stays there, regardless of its standalone preference. Older tabs with no presentation override use the definition preference only if the project contains nothing but the matching independent reference. The version 1 `referenceCanvases` envelope still stores the item, selection, and assessment data; the optional `presentation` field records the chosen host. View on canvas switches hosts in place, so the item, options, and session are not copied or reset.

Keep a section review on its reference item. Recap links a key idea to its lesson, Practice offers hints and retries, and Knowledge test records answers. Render the assessment only in the selected mode; store submissions on the reference item rather than creating a separate practice canvas.

A demonstration should show a worked example. An experiment should ask the learner to predict something, change an input, and inspect the consequence. For example, the parity demonstration pairs seven counters, then eight; its experiment changes the integer without introducing unrelated classifications. Use `NumberStepper` for bounded numeric entry and keep a slider when dragging directly represents the mathematical action. Group fields by content width so they can wrap as the reference tile narrows.

For symbolic experiments, author a `workpad` block with an engine expression. It composes `ExpressionWorkspace`, the same symbol selection, toolbar, previews, drag rules, animation, and branch history used in an expression tile. Both hosts use `workspace/expression-commands.ts` to plan and record transformations. A reference owns scratch history per activity for its open session; reset returns only that example to its starting expression. Canvas-only actions such as wiring a pinned output are not offered there. Keep explanatory identities as notation rather than creating a new editable document for each line of a proof.

## Typography and tokens

Both themes supply the same surface, foreground, border, accent, focus, and validation roles from `src/styles/tokens.css`. The file also defines the spacing scale, radii, row and control sizes, icon sizes, shadows, disabled opacity, motion durations, and stacking layers. Use local dimensions for spatial coordinates and content-driven layout such as graph proportions and minimum tile sizes.

| Role | Application |
| --- | --- |
| Application title, workspace title | Product identity and editable document title. |
| Reading title and body | Reference document titles and prose. |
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

### Composing a reference surface

- Start with the host, not a topic stylesheet. `WorkspacePresentation` owns the active panel and its scrolling; `ReferenceArticle` supplies a category, a reading title and an optional host action. Tabs, disclosures, diagrams, tables, workpads and reviews come from the reference content renderer. Do not put canvas tools or a second timeline in the article.
- Align the title, navigation and first content block. Use the article’s 68ch prose measure, bounded workpads and content-sized numeric fields. A table can take more horizontal space than prose. Keep mathematical glyphs and diagram coordinates on the notation/scene scale; do not enlarge the entire page to make math prominent.
- Reading title, section and subheading roles are 24/600, 18/600 and 15/500. Use the 14px reading body with extra leading for instruction; use the compact tile, panel, control, description and metadata roles for the surrounding studio. Set host defaults through `--reference-body`, `--reference-heading` and `--reference-subheading`, not per lesson.
- Give the current task one dominant action when needed (e.g. **Check answer**, then **Next**). Use secondary buttons for alternatives or routine commands such as Save, text buttons for navigation, plain buttons for rows, and labeled icon buttons for toolbar utilities. Selection uses a current row, underline or pressed state; keyboard focus gets its own outline. Neither needs a primary button.
- Keep tab-local reading position, workpad histories, review mode and unsubmitted answers in the open session. Only authored options and graded submissions belong on the persisted reference item. Navigating to another tab or changing hosts must not clone the reference or grade a draft.

In `/_ui`, **Document and tile** demonstrates a single live experiment in both hosts. **Typography** pairs educational copy with a real source field and typeset result; **Controls** contrasts a secondary dialog trigger with its primary confirmation.

### Authoring illustrated lessons and knowledge gap walls

Start by naming the prerequisite and the misreading the lesson is intended to resolve. Keep the explanation in Theory. Introduce a concrete example, place the picture beside the sentence that describes it, and tell the reader what to follow (a row, a boundary, a change of direction). Then connect that feature to a word and a typeset expression. Define the whole, unit, variable or reference angle before comparing examples. A caption or list of symbols is not a substitute for the reasoning. For overloaded marks show the same writing with two different object types or contexts.

- Compose diagrams, tables and formulae as `Illustration` blocks. Use `learning/illustrations.ts` and existing engine scenes for paired counters, number lines, repeated unit strips, split arrays, machines and graphs. Give each diagram an accessible description of the evidence available visually. Keep formulae in the expression tree. Label units and distinguish measured values, exact values and estimates.
- Use Demonstration for a worked reading or procedure. For an investigation, use `vary` for continuous observation or `prediction` for a bounded input with a comparison the learner can reveal. Change one relationship at a time; test a boundary or counterexample as well as the typical case. A lesson's prediction uses its own option keys, separate from its original experiment. Each recap activity has a separate option scope.
- Use `wall(id, title, concept, first, second)` for a short, unscored reading before a dependent task. Supply a picture, a correct interpretation with a reason, and a hint for **each** distractor. Point `concept` to a reference that teaches the missing idea. Retry should vary the evidence while assessing the same relationship; neither a mistake nor a skipped wall locks other content.
- In `learning/preparation/activities.ts`, connect a group of practice tasks to an investigation in a **different context** and the checks it needs. Use Prepare for diagnosis, Practice for independent application and Knowledge test for a separate recorded result. Graded questions can also carry an `illustration`; do not change an existing question ID to stand for a different skill. Open recap preparation state is session-local, never a graded submission.
- Verify that subdivisions, area, length, labels and expected answers agree for the full selectable range. Exercise a wrong reading, its feedback, navigation and equivalent retry in the real reference host, not only the happy path in a standalone component.
