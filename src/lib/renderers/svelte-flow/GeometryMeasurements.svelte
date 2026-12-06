<script lang="ts">
  import InspectorRow from '../../components/inspector/InspectorRow.svelte';
  import InspectorSection from '../../components/inspector/InspectorSection.svelte';
  import InspectorSelect from '../../components/inspector/InspectorSelect.svelte';
  import type { GeometryProjection } from '../../engine/geometry/geometry';
  import type { GeometryPresentation } from '../../engine/geometry/presentation';
  import type { GeometryEdit } from '../../engine/geometry/state';
  import { findUnit, units, unitFor, type Dimension } from '../../engine/measurement/units';

  const {
    geometry,
    measurements,
    settings,
    playing,
    onEdit,
    onSettings,
  }: {
    geometry: GeometryProjection;
    measurements: { key: string; label: string; dimension: Dimension }[];
    settings?: GeometryPresentation | undefined;
    playing: boolean;
    onEdit: (edit: GeometryEdit) => void;
    onSettings: (settings: GeometryPresentation) => void;
  } = $props();

  const fields = $derived(geometry.definition.fields);

  function baseUnit(written: string) {
    const unit = findUnit(written);
    if (unit?.dimension === 1 && unit.base) onEdit({ kind: 'base-unit', unit: unit.base });
  }

  function measurementUnit(key: string, written: string, dimension: boolean) {
    const unit = findUnit(written);
    if (!unit) return;

    if (dimension) onEdit({ kind: 'unit', key, unit: unit.id });
    else onEdit({ kind: 'output-unit', key, unit: unit.id });
  }

  function format(written: string) {
    if (written === 'exact' || written === 'decimal' || written === 'scientific') {
      onSettings({ ...settings, format: written });
    }
  }
</script>

<InspectorSection title="Measurements" expanded>
  <InspectorRow label="Default unit">
    {#snippet children(id)}
      <InspectorSelect>
        <select
          {id}
          aria-label="Default measurement unit"
          value={geometry.state.baseUnit}
          disabled={playing}
          onchange={(event) => baseUnit(event.currentTarget.value)}
        >
          {#each units.filter((unit) => unit.dimension === 1) as unit (unit.id)}
            <option value={unit.id}>{unit.label}</option>
          {/each}
        </select>
      </InspectorSelect>
    {/snippet}
  </InspectorRow>
  <InspectorRow label="Precision">
    {#snippet children(id)}
      <InspectorSelect>
        <select
          {id}
          aria-label="Measurement precision"
          value={settings?.precision ?? ''}
          onchange={(event) => {
            const written = event.currentTarget.value;
            onSettings({ ...settings, precision: written ? Number(written) : undefined });
          }}
        >
          <option value="">Automatic</option>
          {#each [2, 3, 4, 6, 8, 10, 12, 15] as digits (digits)}
            <option value={digits}>{digits} significant digits</option>
          {/each}
        </select>
      </InspectorSelect>
    {/snippet}
  </InspectorRow>
  <InspectorRow label="Format">
    {#snippet children(id)}
      <InspectorSelect>
        <select
          {id}
          aria-label="Measurement formatting"
          value={settings?.format ?? 'exact'}
          onchange={(event) => format(event.currentTarget.value)}
        >
          <option value="exact">Exact when available</option>
          <option value="decimal">Decimal</option>
          <option value="scientific">Scientific</option>
        </select>
      </InspectorSelect>
    {/snippet}
  </InspectorRow>
  <InspectorSection title="Unit overrides" expanded={false} nested>
    {#each measurements.filter((entry) => entry.dimension > 0) as measurement (measurement.key)}
      {@const dimension = fields.some((field) => field.key === measurement.key)}
      <InspectorRow label={measurement.label}>
        {#snippet children(id)}
          <InspectorSelect>
            <select
              {id}
              aria-label={measurement.label + ' unit'}
              value={dimension
                ? geometry.state.dimensions[measurement.key]?.unit
                : (geometry.state.outputUnits[measurement.key] ??
                  unitFor(geometry.state.baseUnit, measurement.dimension))}
              disabled={playing}
              onchange={(event) =>
                measurementUnit(measurement.key, event.currentTarget.value, dimension)}
            >
              {#each units.filter((unit) => unit.dimension === measurement.dimension) as unit (unit.id)}
                <option value={unit.id}>{unit.label}</option>
              {/each}
            </select>
          </InspectorSelect>
        {/snippet}
      </InspectorRow>
    {/each}
  </InspectorSection>
  {#if fields.length}
    <InspectorSection title="Dimension symbols" expanded={false} nested>
      {#each fields as field (field.key)}
        <InspectorRow label={field.label}>
          {#snippet children(id)}
            <input
              {id}
              class="inspector-control"
              aria-label={field.label + ' symbol'}
              value={geometry.state.symbols?.[field.key] ?? field.key}
              disabled={playing}
              onchange={(event) =>
                onEdit({ kind: 'rename-dimension', key: field.key, name: event.currentTarget.value })}
            />
          {/snippet}
        </InspectorRow>
      {/each}
    </InspectorSection>
  {/if}
</InspectorSection>
