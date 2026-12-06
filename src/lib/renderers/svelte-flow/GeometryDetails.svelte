<script lang="ts">
  import type { GeometryProjection, GeometryReading } from '../../engine/geometry/geometry';
  import type { GeometryPresentation } from '../../engine/geometry/presentation';
  import {
    geometryDisplayValue,
    illustrationText,
    type GeometryMode,
  } from '../../engine/geometry/visualization';
  import ExpressionNotation from './ExpressionNotation.svelte';

  let {
    geometry,
    mode,
    selectedEdge,
    presentation,
    section = $bindable(),
  }: {
    geometry: GeometryProjection;
    mode: GeometryMode;
    selectedEdge: GeometryReading | undefined | '';
    presentation: GeometryPresentation;
    section: number;
  } = $props();
</script>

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
      <ExpressionNotation expression={equation} role="detail" />
    {/each}
  </div>
{/if}
