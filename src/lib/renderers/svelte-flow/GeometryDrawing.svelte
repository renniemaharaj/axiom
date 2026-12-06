<script lang="ts">
  import { ChevronRight, ScanLine } from 'lucide-svelte';
  import type { Snippet } from 'svelte';
  import { parse } from '../../engine/mathematics/expression';
  import { geometryVisible, type GeometryPresentation } from '../../engine/geometry/presentation';
  import type { GeometryProjection } from '../../engine/geometry/geometry';
  import type { GeometryDiagram, GeometryMode } from '../../engine/geometry/visualization';
  import {
    formulaEquation,
    formulaRepresentation,
    type FormulaSide,
  } from '../../workspace/geometry-formula';
  import type { InputPort } from '../../workspace/signals';
  import ExpressionNotation from './ExpressionNotation.svelte';
  import GeometryInputPorts from './GeometryInputPorts.svelte';
  import GeometryOutline from './GeometryOutline.svelte';
  import SvgScene from './SvgScene.svelte';

  let {
    diagramWidth = $bindable(),
    diagramHeight = $bindable(),
    diagram,
    geometry,
    connected,
    presentation,
    playing,
    mode,
    dimensionLabel,
    openFormula,
    changeMode,
    onTrace,
    onPreview,
    onFinish,
  }: {
    diagramWidth: number;
    diagramHeight: number;
    diagram: GeometryDiagram;
    geometry: GeometryProjection;
    connected: Map<string, InputPort>;
    presentation: GeometryPresentation;
    playing: boolean;
    mode: GeometryMode;
    dimensionLabel: Snippet<[string]>;
    openFormula: (key: string, side: FormulaSide, trigger: HTMLButtonElement) => void;
    changeMode: (mode: GeometryMode) => void;
    onTrace: () => void;
    onPreview: (value: number) => void;
    onFinish: (value?: number) => void;
  } = $props();

  const primary = $derived(
    geometry.outputs.find(
      (output) => output.definition.key === (geometry.definition.dimension === 3 ? 'volume' : 'area'),
    ),
  );
  const primaryFormula = $derived(primary && formulaRepresentation(geometry.state, primary, 'formula'));
</script>

<div
  class="diagram"
  bind:clientWidth={diagramWidth}
  bind:clientHeight={diagramHeight}
  role="group"
  aria-label={geometry.definition.name + ' diagram'}
  data-schematic={diagram.schematic}
>
  <SvgScene scene={diagram.scene} decorative />
  {#if !playing && diagram.outline}
    <GeometryOutline {diagram} {onPreview} {onFinish} />
  {/if}
  {#if primary && primaryFormula && diagram.formulaAnchor && geometryVisible(presentation, 'overlay')}
    <button
      type="button"
      class="formula-overlay"
      style:--formula-width={diagram.formulaWidth ? diagram.formulaWidth + 'px' : undefined}
      style:left={(diagram.formulaAnchor.x / diagram.scene.width) * 100 + '%'}
      style:top={(diagram.formulaAnchor.y / diagram.scene.height) * 100 + '%'}
      aria-label={'Formula overlay for ' + primary.definition.label}
      disabled={playing}
      onclick={(event) => openFormula(primary.definition.key, 'formula', event.currentTarget)}
    >
      <ExpressionNotation expression={formulaEquation(primary, primaryFormula)} role="display" fit />
    </button>
  {/if}
  {#each diagram.labels as marker (marker.id)}
    {@const field = geometry.definition.fields.find((entry) => entry.key === marker.key)}
    {#if field}
      <div
        class="label-anchor"
        style:left={(marker.x / diagram.scene.width) * 100 + '%'}
        style:top={(marker.y / diagram.scene.height) * 100 + '%'}
      >
        {@render dimensionLabel(marker.key)}
      </div>
    {:else}
      {@const output = geometry.outputs.find((candidate) => candidate.definition.key === marker.key)}
      {#if output}
        <div
          class="label-anchor"
          style:left={(marker.x / diagram.scene.width) * 100 + '%'}
          style:top={(marker.y / diagram.scene.height) * 100 + '%'}
        >
          <button
            type="button"
            class="derived-label"
            aria-label={output.definition.label + ' formula'}
            disabled={playing}
            onclick={(event) => openFormula(output.definition.key, 'formula', event.currentTarget)}
          >
            <ExpressionNotation expression={parse(output.definition.symbol)} role="symbol" />
          </button>
        </div>
      {/if}
    {/if}
  {/each}
  <GeometryInputPorts {geometry} {connected} />
  {#if diagram.schematic}<span class="schematic">Schematic</span>{/if}
  <div class="diagram-tools">
    {#if geometry.definition.dimension === 3}
      <button
        type="button"
        title="Volume cross section"
        aria-label="Show volume cross section"
        aria-pressed={mode === 'volume'}
        onclick={() => changeMode('volume')}><ScanLine size={14} /></button
      >
    {:else}
      <button
        type="button"
        title="Trace perimeter"
        aria-label="Trace perimeter"
        aria-pressed={mode === 'perimeter'}
        onclick={() => changeMode('perimeter')}><ScanLine size={14} /></button
      >
    {/if}
    {#if mode === 'perimeter' && diagram.edgeCount > 0}
      <button type="button" aria-label="Trace next boundary edge" onclick={onTrace}
        ><ChevronRight size={14} /></button
      >
    {/if}
  </div>
</div>
