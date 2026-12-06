<script lang="ts">
  import GeometryInspector from '../renderers/svelte-flow/GeometryInspector.svelte';
  import type { GeometryPresentation } from '../engine/geometry/presentation';
  import type { GeometryEdit } from '../engine/geometry/state';
  import InspectorExpressionSource from '../components/inspector/InspectorExpressionSource.svelte';
  import InspectorSection from '../components/inspector/InspectorSection.svelte';
  import { type ExpressionItem } from '../workspace/project';
  import { getStudio } from './studio.svelte';
  const { selected }: { selected: ExpressionItem } = $props();
  const studio = getStudio();
  const dimensionDraft = $derived(studio.geometry.dimensionDraft);
  const dimensionError = $derived(studio.geometry.dimensionError);
  const selectedVisual = $derived(studio.presentation.selectedVisual);
  const dimensionPanel = $derived(studio.geometry.dimensionPanel);
  const dimensionSource = $derived(studio.geometry.dimensionSource);
  const applyGeometry = studio.geometry.applyGeometry;
  const commitDimensionEdit = studio.geometry.commitDimensionEdit;
  const cancelDimensionEdit = studio.geometry.cancelDimensionEdit;
  const updateGeometryView = studio.geometry.updateGeometryView;
</script>

{#if dimensionPanel}
  <InspectorSection>
    <InspectorExpressionSource
      id="dimension-source"
      label={dimensionPanel.field.label}
      hint="Enter applies edits. Escape cancels."
      bind:element={studio.geometry.dimensionInput}
      bind:value={studio.geometry.dimensionDraft}
      error={dimensionError}
      applyLabel={dimensionDraft !== dimensionSource ? 'Apply dimension' : undefined}
      onInput={() => (studio.geometry.dimensionError = '')}
      onCommit={commitDimensionEdit}
      onCancel={cancelDimensionEdit}
    />
  </InspectorSection>
{/if}
{#if selectedVisual?.geometry}
  {#key selected.id}
    <GeometryInspector
      geometry={selectedVisual.geometry}
      settings={selected.geometryView}
      playing={!!selectedVisual.timeline}
      onEdit={(edit: GeometryEdit) => applyGeometry(selected.id, edit)}
      onSettings={(settings: GeometryPresentation) => updateGeometryView(selected.id, settings)}
    />
  {/key}
{/if}
