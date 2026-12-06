# Axiom Math Studio

- Keep every handwritten Svelte component under `src/` at 150 lines or fewer, including script, markup, styles, comments, and blank lines. Run `npm run check:ui` after formatting. Split by responsibility and keep formatting readable.
- Compose new controls from `src/lib/components/` and canvas tiles from the renderer's tile, notation, connector, output, and resize components. Add a primitive when consumers share semantics and behavior.
- Use the roles and semantic tokens in `src/styles/tokens.css` and `src/styles/typography.css`. Define theme colors for both palettes and keep component styling in terms of tokens.
- Keep authored expressions and results in the shared engine tree and notation renderer. Keep business rules in the engine or workspace, document and interaction state in studio or renderer modules, and markup in Svelte views.
- Update the development showcase when a shared component acquires a new meaningful state. Add targeted browser coverage when changing keyboard navigation, focus, selection, or interactive structure.
- Run `npm run quality` before handing off a broad change. See [UI architecture](docs/ui-architecture.md) for organization and conventions.
