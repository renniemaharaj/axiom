<script lang="ts">
  import StatusMessage from '../../components/ui/StatusMessage.svelte';
  import Input from '../../components/ui/Input.svelte';
  import type { InputChange } from '../../components/ui/callbacks';
  import InspectorChoice from '../../components/inspector/InspectorChoice.svelte';
  import GeometryAnnotationSettings from './GeometryAnnotationSettings.svelte';
  import InspectorRow from '../../components/inspector/InspectorRow.svelte';
  import InspectorSection from '../../components/inspector/InspectorSection.svelte';
  import {
    defaultGeometryOutputs,
    geometryPresentation,
    geometryVisible,
    geometryVisibility,
    type GeometryPresentation,
    type GeometryVisibilityKey,
  } from '../../engine/geometry/presentation';
  import type { GeometryProjection } from '../../engine/geometry/geometry';
  import type { GeometryEdit } from '../../engine/geometry/state';
  import TriangleInspector from './TriangleInspector.svelte';
  import TriangleSurveyInspector from './TriangleSurveyInspector.svelte';
  import GeometryMeasurements from './GeometryMeasurements.svelte';
  import GeometryRegions from './GeometryRegions.svelte';
  import GeometryTransformations from './GeometryTransformations.svelte';

  const {
    geometry,
    settings,
    playing,
    onEdit,
    onOpenRelationship,
    onSettings,
  }: {
    geometry: GeometryProjection;
    settings?: GeometryPresentation | undefined;
    playing: boolean;
    onEdit: (edit: GeometryEdit) => string | undefined;
    onOpenRelationship: () => void;
    onSettings: (settings: GeometryPresentation) => void;
  } = $props();

  let error = $state('');

  const shown = $derived(settings?.outputs ?? defaultGeometryOutputs(geometry));
  const presentation = $derived(geometryPresentation(geometry, settings));
  const visibility = $derived(
    Object.entries(geometryVisibility).filter(
      (entry): entry is [GeometryVisibilityKey, string] =>
        !['given', 'derived', 'values', 'roles'].includes(entry[0]) &&
        (!!geometry.triangle ||
          !['angles', 'vertices', 'dimensionLines', 'sides', 'reference'].includes(entry[0])),
    ),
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

{#if geometry.triangle}
  <TriangleInspector triangle={geometry.triangle} {playing} onEdit={edit} onOpen={onOpenRelationship} />
  <TriangleSurveyInspector triangle={geometry.triangle} {playing} {onEdit} />
{/if}

<InspectorSection title="Outputs" expanded>
  {#each measurements.filter(({ key }) => !geometry.triangle || !['K', 'P'].includes(key)) as measurement (measurement.key)}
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
          <Input
            {id}
            aria-label={'Assign ' + name}
            value={geometry.state.assignments[name] ?? ''}
            disabled={playing}
            placeholder="Unassigned"
            onchange={(event: InputChange) =>
              edit({ kind: 'assignment', name, text: event.currentTarget.value })}
          />
        {/snippet}
      </InspectorRow>
    {/each}
  </InspectorSection>
{/if}

<InspectorSection title="Visualization" expanded>
  {#if geometry.triangle}
    <GeometryAnnotationSettings {settings} {onSettings} />
  {/if}
  {#each visibility as [key, label] (key)}
    <InspectorChoice
      {label}
      switchControl
      checked={geometryVisible(presentation, key)}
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
    <StatusMessage message={error} kind="error" inline assertive />
  </InspectorSection>
{/if}
