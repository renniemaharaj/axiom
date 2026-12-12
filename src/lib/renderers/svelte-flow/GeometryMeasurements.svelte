<script lang="ts">
  import Input from '../../components/ui/Input.svelte';
  import type { InputChange } from '../../components/ui/callbacks';
  import InspectorRow from '../../components/inspector/InspectorRow.svelte';
  import InspectorSection from '../../components/inspector/InspectorSection.svelte';
  import GeometryUnitOverrides from './GeometryUnitOverrides.svelte';
  import SelectFrame from '../../components/ui/SelectFrame.svelte';
  import type { GeometryProjection } from '../../engine/geometry/geometry';
  import type { GeometryPresentation } from '../../engine/geometry/presentation';
  import type { GeometryEdit } from '../../engine/geometry/state';
  import { findUnit, units, type Dimension } from '../../engine/measurement/units';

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
    if (written === 'automatic') {
      onEdit({ kind: 'automatic-units' });
      return;
    }
    const unit = findUnit(written);
    if (unit?.dimension === 1 && unit.base) onEdit({ kind: 'base-unit', unit: unit.base });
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
      <SelectFrame>
        <select
          {id}
          aria-label="Default measurement unit"
          value={geometry.state.automaticUnits ? 'automatic' : geometry.state.baseUnit}
          disabled={playing}
          onchange={(event) => baseUnit(event.currentTarget.value)}
        >
          {#if geometry.triangle}<option value="automatic">Automatic from inputs</option>{/if}
          {#each units.filter((unit) => unit.dimension === 1) as unit (unit.id)}
            <option value={unit.id}>{unit.label}</option>
          {/each}
        </select>
      </SelectFrame>
    {/snippet}
  </InspectorRow>
  <InspectorRow label="Precision">
    {#snippet children(id)}
      <SelectFrame>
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
      </SelectFrame>
    {/snippet}
  </InspectorRow>
  <InspectorRow label="Format">
    {#snippet children(id)}
      <SelectFrame>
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
      </SelectFrame>
    {/snippet}
  </InspectorRow>
  <GeometryUnitOverrides {geometry} {measurements} {playing} {onEdit} />
  {#if fields.length}
    <InspectorSection title="Dimension symbols" expanded={false} nested>
      {#each fields as field (field.key)}
        <InspectorRow label={field.label}>
          {#snippet children(id)}
            <Input
              {id}
              aria-label={field.label + ' symbol'}
              value={geometry.state.symbols?.[field.key] ?? field.key}
              disabled={playing}
              onchange={(event: InputChange) =>
                onEdit({ kind: 'rename-dimension', key: field.key, name: event.currentTarget.value })}
            />
          {/snippet}
        </InspectorRow>
      {/each}
    </InspectorSection>
  {/if}
</InspectorSection>
