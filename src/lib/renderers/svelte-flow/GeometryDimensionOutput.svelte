<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { DimensionField } from '../../engine/geometry/definitions';
  import type { GeometryProjection } from '../../engine/geometry/geometry';
  import { geometryVisible, type GeometryPresentation } from '../../engine/geometry/presentation';
  import { geometryDisplayValue } from '../../engine/geometry/visualization';
  import { measurementRelationship } from '../../engine/geometry/triangle-summary';
  import GeometryNotation from './GeometryNotation.svelte';
  import NodeOutputRow from './NodeOutputRow.svelte';

  const {
    field,
    geometry,
    presentation,
    connector,
  }: {
    field: DimensionField;
    geometry: GeometryProjection;
    presentation: GeometryPresentation;
    connector: Snippet;
  } = $props();

  const reading = $derived(geometry.dimensions.get(field.key));
  const relationship = $derived(
    geometry.triangle && reading
      ? measurementRelationship(field.key, reading, geometry, presentation)
      : undefined,
  );
  const value = $derived(
    relationship?.value ?? (reading && geometryDisplayValue(reading, presentation)),
  );
  const unit = $derived(relationship?.unit ?? reading?.measurement?.unit);
</script>

<NodeOutputRow class="dimension-output" output={field.key} state={reading?.status} {connector}>
  <span class:output-heading={!!geometry.triangle}>{field.label}</span>
  {#if relationship && reading?.equation && geometryVisible(presentation, 'formulas')}
    <GeometryNotation expression={relationship.formula} role="detail" fit />
  {/if}
  {#if geometryVisible(presentation, 'results')}
    {#if value}
      <div class="result-value">
        {#if relationship?.approximate}<span>≈</span>{/if}
        <GeometryNotation expression={value} role="detail" fit />
        {#if unit && unit !== '1'}<small class="math-unit">{unit === 'deg' ? '°' : unit}</small>{/if}
      </div>
    {:else if reading && 'reason' in reading.result}
      <span class="feedback">{reading.result.reason}</span>
    {/if}
  {/if}
</NodeOutputRow>
