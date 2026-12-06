<script lang="ts">
  import InspectorChoice from '../../components/inspector/InspectorChoice.svelte';
  import InspectorRow from '../../components/inspector/InspectorRow.svelte';
  import InspectorSection from '../../components/inspector/InspectorSection.svelte';
  import {
    defaultGeometryOutputs,
    geometryVisible,
    geometryVisibility,
    type GeometryPresentation,
    type GeometryVisibilityKey,
  } from '../../engine/geometry/presentation';
  import type { GeometryProjection } from '../../engine/geometry/geometry';
  import type { GeometryEdit } from '../../engine/geometry/state';
  import GeometryMeasurements from './GeometryMeasurements.svelte';
  import GeometryRegions from './GeometryRegions.svelte';
  import GeometryTransformations from './GeometryTransformations.svelte';

  const {
    geometry,
    settings,
    playing,
    onEdit,
    onSettings,
  }: {
    geometry: GeometryProjection;
    settings?: GeometryPresentation | undefined;
    playing: boolean;
    onEdit: (edit: GeometryEdit) => string | undefined;
    onSettings: (settings: GeometryPresentation) => void;
  } = $props();

  let error = $state('');

  const shown = $derived(settings?.outputs ?? defaultGeometryOutputs(geometry));
  const visibility = Object.entries(geometryVisibility).filter(
    (entry): entry is [GeometryVisibilityKey, string] => Object.hasOwn(geometryVisibility, entry[0]),
  );
  const measurements = $derived([
    ...geometry.outputs.map(({ definition }) => definition),
    ...geometry.definition.fields.map((field) => ({
      ...field,
      symbol: geometry.state.symbols?.[field.key] ?? field.key,
    })),
  ]);

  function edit(change: GeometryEdit) {
    error = onEdit(change) ?? '';
  }

  function showOutput(key: string, visible: boolean) {
    const outputs = visible ? [...shown, key] : shown.filter((entry) => entry !== key);
    onSettings({ ...settings, outputs });
  }

  function show(key: GeometryVisibilityKey, visible: boolean) {
    onSettings({ ...settings, visibility: { ...settings?.visibility, [key]: visible } });
  }
</script>

<InspectorSection title="Outputs" expanded>
  {#each measurements as measurement (measurement.key)}
    <InspectorChoice
      label={measurement.label + ' (' + measurement.symbol + ')'}
      name={'Show ' + measurement.label + ' output'}
      checked={shown.includes(measurement.key)}
      onChange={(checked: boolean) => showOutput(measurement.key, checked)}
    />
  {/each}
</InspectorSection>

<GeometryMeasurements {geometry} {measurements} {settings} {playing} onEdit={edit} {onSettings} />

{#if geometry.variables.length}
  <InspectorSection title="Variables" expanded>
    {#each geometry.variables as name (name)}
      <InspectorRow label={name}>
        {#snippet children(id)}
          <input
            {id}
            class="inspector-control"
            aria-label={'Assign ' + name}
            value={geometry.state.assignments[name] ?? ''}
            disabled={playing}
            placeholder="Unassigned"
            onchange={(event) => edit({ kind: 'assignment', name, text: event.currentTarget.value })}
          />
        {/snippet}
      </InspectorRow>
    {/each}
  </InspectorSection>
{/if}

<InspectorSection title="Visualization" expanded>
  {#each visibility as [key, label] (key)}
    <InspectorChoice
      {label}
      switchControl
      checked={geometryVisible(settings, key)}
      onChange={(checked: boolean) => show(key, checked)}
    />
  {/each}
</InspectorSection>

<GeometryTransformations
  {geometry}
  {playing}
  onEdit={edit}
  onError={(message: string) => (error = message)}
/>

{#if geometry.state.shape === 'composite'}
  <GeometryRegions state={geometry.state} {playing} onEdit={edit} />
{/if}
{#if error}
  <InspectorSection>
    <p class="inspector-error" role="alert">{error}</p>
  </InspectorSection>
{/if}
