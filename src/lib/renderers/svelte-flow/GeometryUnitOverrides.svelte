<script lang="ts">
  import InspectorRow from '../../components/inspector/InspectorRow.svelte';
  import InspectorSection from '../../components/inspector/InspectorSection.svelte';
  import SelectFrame from '../../components/ui/SelectFrame.svelte';
  import type { GeometryProjection } from '../../engine/geometry/geometry';
  import type { GeometryEdit } from '../../engine/geometry/state';
  import { findUnit, units, unitFor, type Dimension } from '../../engine/measurement/units';

  const {
    geometry,
    measurements,
    playing,
    onEdit,
  }: {
    geometry: GeometryProjection;
    measurements: { key: string; label: string; dimension: Dimension }[];
    playing: boolean;
    onEdit: (edit: GeometryEdit) => void;
  } = $props();
  const fields = $derived(geometry.definition.fields);

  function measurementUnit(key: string, written: string, dimension: boolean) {
    const unit = findUnit(written);
    if (!unit) return;

    if (dimension) onEdit({ kind: 'unit', key, unit: unit.id });
    else onEdit({ kind: 'output-unit', key, unit: unit.id });
  }
</script>

<InspectorSection title="Unit overrides" expanded={false} nested>
  {#each measurements.filter((entry) => entry.dimension > 0) as measurement (measurement.key)}
    {@const dimension = fields.some((field) => field.key === measurement.key)}
    <InspectorRow label={measurement.label}>
      {#snippet children(id)}
        <SelectFrame>
          <select
            {id}
            aria-label={measurement.label + ' unit'}
            value={dimension
              ? geometry.state.dimensions[measurement.key]?.unit
              : (geometry.state.outputUnits[measurement.key] ??
                (geometry.state.automaticUnits
                  ? '1'
                  : unitFor(geometry.state.baseUnit, measurement.dimension)))}
            disabled={playing}
            onchange={(event) => measurementUnit(measurement.key, event.currentTarget.value, dimension)}
          >
            {#if geometry.triangle && measurement.dimension !== 4}
              <option value="1">Automatic</option>
            {/if}
            {#each units.filter((unit) => unit.dimension === measurement.dimension) as unit (unit.id)}
              <option value={unit.id}>{unit.label}</option>
            {/each}
          </select>
        </SelectFrame>
      {/snippet}
    </InspectorRow>
  {/each}
</InspectorSection>
