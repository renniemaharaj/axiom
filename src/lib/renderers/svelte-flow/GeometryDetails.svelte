<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { GeometryProjection } from '../../engine/geometry/geometry';
  import type { GeometryPresentation } from '../../engine/geometry/presentation';
  import { geometryVisible } from '../../engine/geometry/presentation';
  import {
    geometryDisplayValue,
    illustrationText,
    type GeometryDiagram,
    type GeometryMode,
  } from '../../engine/geometry/visualization';
  import ExpressionNotation from './ExpressionNotation.svelte';

  let {
    geometry,
    mode,
    diagram,
    presentation,
    dimensionLabel,
    section = $bindable(),
  }: {
    geometry: GeometryProjection;
    mode: GeometryMode;
    diagram: GeometryDiagram;
    presentation: GeometryPresentation;
    dimensionLabel: Snippet<[string]>;
    section: number;
  } = $props();
  const selectedEdge = $derived(diagram.edgeKey && geometry.dimensions.get(diagram.edgeKey));
  const diagramKeys = $derived(new Set(diagram.labels.map(({ key }) => key)));
  const extraLabels = $derived(
    !geometry.triangle && geometryVisible(presentation, 'labels')
      ? geometry.definition.fields.filter(({ key }) => !diagramKeys.has(key))
      : [],
  );
</script>

{#if extraLabels.length}
  <div class="dimension-dock" aria-label="Additional dimensions">
    {#each extraLabels as { key } (key)}{@render dimensionLabel(key)}{/each}
  </div>
{/if}
{#if mode === 'volume'}
  <label class="cross-section"
    >Cross section
    <input type="range" min="0.05" max="0.95" step="0.05" bind:value={section} />
  </label>
{/if}
{#if selectedEdge}
  {@const expression = geometryDisplayValue(selectedEdge, presentation)}
  {#if expression}<div class="dimension-dock" aria-label="Highlighted edge measurement">
      <ExpressionNotation {expression} role="compact" />
      <small>{selectedEdge.measurement?.unit}</small>
    </div>{/if}
{/if}
{#if geometry.state.illustration}
  <div class="derivation">
    <p>{illustrationText[geometry.state.illustration]}</p>
    {#each geometry.derivation as equation (equation.id)}
      {#if !geometry.triangle?.settings.explore}
        <ExpressionNotation expression={equation} role="detail" />
      {/if}
    {/each}
  </div>
{/if}
