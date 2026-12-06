<script lang="ts">
  import { getContext, tick } from 'svelte';
  import { useUpdateNodeInternals } from '@xyflow/svelte';
  import { geometryVisible, type GeometryPresentation } from '../../engine/geometry/presentation';
  import type { GeometryProjection } from '../../engine/geometry/geometry';
  import { geometryDiagram, type GeometryMode } from '../../engine/geometry/visualization';
  import { defaultVisualScale, minimumVisualScale } from '../../engine/geometry/visual-scale';
  import type { FormulaSide } from '../../workspace/geometry-formula';
  import { geometryInput, type InputPort } from '../../workspace/signals';
  import GeometryDrawing from './GeometryDrawing.svelte';
  import GeometryOutputRows from './GeometryOutputRows.svelte';
  import GeometryDimension from './GeometryDimension.svelte';
  import GeometryDetails from './GeometryDetails.svelte';
  import { mathInteraction, type MathInteraction } from './mathInteraction';
  import './geometry.css';

  const {
    id,
    geometry,
    inputs,
    outputs,
    playing,
    settings,
    dimensionKey,
    visualScale = defaultVisualScale,
  }: {
    id: string;
    geometry: GeometryProjection;
    inputs: InputPort[];
    outputs: string[];
    playing: boolean;
    settings?: GeometryPresentation | undefined;
    dimensionKey?: string | undefined;
    visualScale?: number | undefined;
  } = $props();

  const interaction = getContext<MathInteraction>(mathInteraction);
  const updateInternals = useUpdateNodeInternals();
  let body = $state<HTMLDivElement>();
  let diagramWidth = $state(320);
  let diagramHeight = $state(212);
  let mode = $state<GeometryMode>('shape');
  let traversal = $state(-1);
  let section = $state(0.5);
  let scalePreview = $state<number>();

  const defaults: GeometryPresentation = {};
  const presentation = $derived(settings ?? defaults);
  const connected = $derived(new Map(inputs.map((port) => [port.handle, port])));
  const diagram = $derived(
    geometryDiagram(geometry, mode, traversal, mode === 'volume' ? section : undefined, presentation, {
      width: Math.max(1, diagramWidth),
      height: Math.max(1, diagramHeight),
      visualScale: scalePreview ?? visualScale,
    }),
  );
  const extraLabels = $derived(
    geometryVisible(presentation, 'labels')
      ? geometry.definition.fields.filter(
          (field) => !diagram.labels.some((label) => label.key === field.key),
        )
      : [],
  );
  const selectedEdge = $derived(diagram.edgeKey && geometry.dimensions.get(diagram.edgeKey));

  $effect(() => {
    if (!body) return;
    const observer = new ResizeObserver(() => updateInternals(id));
    observer.observe(body);
    return () => observer.disconnect();
  });

  $effect(() => {
    diagramHeight;
    diagramWidth;
    inputs;
    outputs;
    settings;
    void tick().then(() => updateInternals(id));
  });

  function openFormula(key: string, side: FormulaSide, trigger: HTMLButtonElement) {
    if (!playing) interaction.openGeometryFormula(id, key, side, trigger);
  }

  function changeMode(next: GeometryMode) {
    mode = mode === next ? 'shape' : next;
    traversal = -1;
  }

  function finishResize(value?: number) {
    if (value !== undefined) interaction.resizeGeometry(id, Math.max(minimumVisualScale, value));
    scalePreview = undefined;
  }
</script>

{#snippet dimensionLabel(key: string)}
  {@const field = geometry.definition.fields.find((dimension) => dimension.key === key)}
  {#if field}
    <GeometryDimension
      {field}
      {geometry}
      connected={connected.has(geometryInput(key))}
      disabled={playing}
      active={dimensionKey === key}
      onSelect={(trigger: HTMLButtonElement, edit: boolean) =>
        interaction.selectGeometryDimension(id, key, trigger, edit)}
    />
  {/if}
{/snippet}

<div class="geometry-tile nodrag nopan nowheel" bind:this={body}>
  <GeometryDrawing
    bind:diagramWidth
    bind:diagramHeight
    {diagram}
    {geometry}
    {connected}
    {presentation}
    {playing}
    {mode}
    {dimensionLabel}
    {openFormula}
    {changeMode}
    onTrace={() => (traversal = (traversal + 1) % diagram.edgeCount)}
    onPreview={(value: number) => (scalePreview = value)}
    onFinish={finishResize}
  />
  {#if extraLabels.length}
    <div class="dimension-dock" aria-label="Additional dimensions">
      {#each extraLabels as field (field.key)}
        {@render dimensionLabel(field.key)}
      {/each}
    </div>
  {/if}
  <GeometryDetails {geometry} {mode} {selectedEdge} {presentation} bind:section />

  <GeometryOutputRows {geometry} {presentation} {outputs} {playing} width={diagramWidth} {openFormula} />
</div>
