<script lang="ts">
  import Button from '../components/ui/Button.svelte';
  import { geometryDisplayValue } from '../engine/geometry/visualization';
  import ExpressionNotation from '../renderers/svelte-flow/ExpressionNotation.svelte';
  import GeometryInspector from '../renderers/svelte-flow/GeometryInspector.svelte';
  import GeometryParameterEditor from './GeometryParameterEditor.svelte';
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
    {@const reading = dimensionPanel.reading}
    {@const derived = reading?.measurementState === 'derived' && geometryDisplayValue(reading)}
    <InspectorExpressionSource
      id="dimension-source"
      label={dimensionPanel.field.label}
      hint="Enter applies edits. Escape cancels."
      bind:element={studio.geometry.dimensionInput}
      bind:value={studio.geometry.dimensionDraft}
      error={dimensionError ||
        (reading?.status === 'invalid' && 'reason' in reading.result ? reading.result.reason : '')}
      applyLabel={dimensionDraft !== dimensionSource ? 'Apply dimension' : undefined}
      onInput={() => (studio.geometry.dimensionError = '')}
      onCommit={commitDimensionEdit}
      onCancel={cancelDimensionEdit}
    />
    {#if derived}
      <div class="dimension-dock" aria-label="Automatically derived measurement">
        <ExpressionNotation expression={derived} role="detail" />
      </div>
    {:else if selectedVisual?.geometry?.triangle && dimensionSource}
      <Button tone="secondary" class="edit-button" onclick={studio.geometry.resetDimension}>
        Derive automatically
      </Button>
    {/if}
  </InspectorSection>
{/if}
{#if selectedVisual?.geometry}
  {#key selected.id}
    <GeometryInspector
      geometry={selectedVisual.geometry}
      settings={selected.geometryView}
      playing={!!selectedVisual.timeline}
      onOpenRelationship={() => studio.formulas.openTriangleRelationship(selected.id)}
      onEdit={(edit: GeometryEdit) => applyGeometry(selected.id, edit)}
      onSettings={(settings: GeometryPresentation) => updateGeometryView(selected.id, settings)}
    />
    {#if selectedVisual.geometry.triangle}
      <GeometryParameterEditor
        geometry={selectedVisual.geometry}
        playing={!!selectedVisual.timeline}
        onSelect={(key: string, trigger: HTMLButtonElement) =>
          studio.geometry.selectGeometryDimension(selected.id, key, trigger, true)}
      />
    {/if}
  {/key}
{/if}
