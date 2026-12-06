<script lang="ts">
  import { getContext } from 'svelte';
  import { geometryPresentation, type GeometryPresentation } from '../../engine/geometry/presentation';
  import type { GeometryProjection } from '../../engine/geometry/geometry';
  import { geometryAnimation, type GeometryTransition } from '../../engine/geometry/geometry-animation';
  import { type GeometryMode } from '../../engine/geometry/visualization';
  import { defaultVisualScale, minimumVisualScale } from '../../engine/geometry/visual-scale';
  import type { FormulaSide } from '../../workspace/geometry-formula';
  import type { InputPort } from '../../workspace/signals';
  import GeometryDrawing from './GeometryDrawing.svelte';
  import GeometryOutputRows from './GeometryOutputRows.svelte';
  import GeometrySurveyFeature from './GeometrySurveyFeature.svelte';
  import GeometryTileDimension from './GeometryTileDimension.svelte';
  import { observeGeometryHandles, visibleGeometryPorts } from './geometry-handles.svelte';
  import GeometryDetails from './GeometryDetails.svelte';
  import TriangleTileDetails from './TriangleTileDetails.svelte';
  import { provideGeometryHighlight } from './geometry-highlight.svelte';
  import { mathInteraction, type MathInteraction } from './mathInteraction';
  import './geometry.css';

  const {
    id,
    geometry,
    transition,
    inputs,
    outputs,
    playing,
    settings,
    dimensionKey,
    visualScale = defaultVisualScale,
  }: {
    id: string;
    geometry: GeometryProjection;
    transition?: GeometryTransition | undefined;
    inputs: InputPort[];
    outputs: string[];
    playing: boolean;
    settings?: GeometryPresentation | undefined;
    dimensionKey?: string | undefined;
    visualScale?: number | undefined;
  } = $props();

  const interaction = getContext<MathInteraction>(mathInteraction);
  let body = $state<HTMLDivElement>();
  let tileWidth = $state(320);
  let diagramWidth = $state(320);
  let diagramHeight = $state(212);
  let mode = $state<GeometryMode>('shape');
  let traversal = $state(-1);
  let section = $state(0.5);
  let scalePreview = $state<number>();
  const presentation = $derived(geometryPresentation(geometry, settings));
  const highlight = provideGeometryHighlight(() => geometry);
  const connected = $derived(new Map(inputs.map((port) => [port.handle, port])));
  const diagram = $derived(
    geometryAnimation(geometry, transition, {
      mode,
      traversal,
      section: mode === 'volume' ? section : undefined,
      settings: presentation,
      viewport: {
        width: Math.max(1, diagramWidth),
        height: Math.max(1, diagramHeight),
        visualScale: scalePreview ?? visualScale,
      },
    }),
  );
  const portKeys = $derived(
    visibleGeometryPorts(geometry, connected, presentation).map(({ key }) => key),
  );
  observeGeometryHandles(
    () => id,
    () => body,
    () => [diagramHeight, diagramWidth, tileWidth, outputs, portKeys],
  );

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

{#snippet dimensionLabel(key: string, aliases: string[] = [])}
  {@const survey = geometry.triangle?.surveyMeasurements.find((reading) => reading.key === key)}
  {#if survey}
    <GeometrySurveyFeature reading={survey} {presentation} lengthUnit={geometry.measurementBase} />
  {:else}
    <GeometryTileDimension
      {id}
      {key}
      {aliases}
      {geometry}
      {presentation}
      active={dimensionKey === key}
      disabled={playing}
    />
  {/if}
{/snippet}

<div
  class="geometry-tile nodrag nopan nowheel"
  class:triangle={!!geometry.triangle}
  bind:this={body}
  bind:clientWidth={tileWidth}
  role="group"
  aria-label={geometry.definition.name + ' measurements and drawing'}
  onpointerover={highlight.pointer}
  onpointerout={highlight.pointer}
  onfocusin={highlight.focus}
  onfocusout={highlight.focus}
>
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
  {#if geometry.triangle}<TriangleTileDetails {id} {geometry} {presentation} {playing} />{/if}
  <GeometryDetails {geometry} {mode} {diagram} {presentation} {dimensionLabel} bind:section />

  <GeometryOutputRows {geometry} {presentation} {outputs} {playing} width={tileWidth} {openFormula} />
</div>
