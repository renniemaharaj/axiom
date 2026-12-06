<script lang="ts">
  import { getContext, tick } from 'svelte';
  import { Handle, Position, useUpdateNodeInternals } from '@xyflow/svelte';
  import { ChevronRight, ScanLine } from 'lucide-svelte';
  import { evaluationLabel } from '../../engine/mathematics/evaluation';
  import { format, parse } from '../../engine/mathematics/expression';
  import { unitFor } from '../../engine/measurement/units';
  import {
    defaultGeometryOutputs,
    geometryVisible,
    type GeometryPresentation,
  } from '../../engine/geometry/presentation';
  import { geometryInput, geometryOutput, type InputPort } from '../../workspace/signals';
  import {
    formulaEquation,
    formulaRepresentation,
    type FormulaSide,
  } from '../../workspace/geometry-formula';
  import {
    geometryDiagram,
    geometryDisplayValue,
    previewGeometryDimension,
    resizeDimensionFromGesture,
    shapeDragDimension,
    illustrationText,
    type GeometryMode,
  } from '../../engine/geometry/visualization';
  import type { GeometryProjection } from '../../engine/geometry/geometry';
  import SvgScene from './SvgScene.svelte';
  import ExpressionNotation from './ExpressionNotation.svelte';
  import GeometryDimension from './GeometryDimension.svelte';
  import { mathInteraction, type MathInteraction } from './mathInteraction';

  const {
    id,
    geometry,
    inputs,
    outputs,
    playing,
    settings,
    dimensionKey,
  }: {
    id: string;
    geometry: GeometryProjection;
    inputs: InputPort[];
    outputs: string[];
    playing: boolean;
    settings?: GeometryPresentation | undefined;
    dimensionKey?: string | undefined;
  } = $props();

  const interaction = getContext<MathInteraction>(mathInteraction);
  const updateInternals = useUpdateNodeInternals();
  const defaults: GeometryPresentation = {};
  let body = $state<HTMLDivElement>();
  let diagramWidth = $state(320);
  let mode = $state<GeometryMode>('shape');
  let traversal = $state(-1);
  let section = $state(0.5);
  let drag = $state<{ key: string; start: number; width: number; initial: number; value: string }>();

  const presentation = $derived(settings ?? defaults);
  const connected = $derived(new Map(inputs.map((port) => [port.handle, port])));
  const attachedDimensions = $derived(
    new Set(
      geometry.definition.fields
        .filter((field) => connected.has(geometryInput(field.key)))
        .map((field) => field.key),
    ),
  );
  const projected = $derived(drag ? previewGeometryDimension(geometry, drag.key, drag.value) : geometry);
  const diagram = $derived(
    geometryDiagram(
      projected,
      mode,
      traversal,
      mode === 'volume' ? section : undefined,
      presentation,
      diagramWidth,
    ),
  );
  const editable = $derived(
    geometry.definition.fields.find(
      (field) => field.key === shapeDragDimension(geometry, attachedDimensions),
    ),
  );
  const enabled = $derived(new Set(presentation.outputs ?? defaultGeometryOutputs(geometry)));
  const visibleOutputs = $derived(projected.outputs.filter((output) => isShown(output.definition.key)));
  const visibleDimensions = $derived(geometry.definition.fields.filter((field) => isShown(field.key)));
  const extraLabels = $derived(
    geometryVisible(presentation, 'labels')
      ? geometry.definition.fields.filter(
          (field) => !diagram.labels.some((label) => label.key === field.key),
        )
      : [],
  );
  const primary = $derived(
    projected.outputs.find(
      (output) => output.definition.key === (geometry.definition.dimension === 3 ? 'volume' : 'area'),
    ),
  );
  const primaryFormula = $derived(primary && formulaRepresentation(projected.state, primary, 'formula'));
  const selectedEdge = $derived(diagram.edgeKey && projected.dimensions.get(diagram.edgeKey));
  const count = $derived(visibleOutputs.length + visibleDimensions.length);
  const paired = $derived(count > 1 && diagramWidth >= 537);

  function isShown(key: string): boolean {
    return enabled.has(key) || outputs.includes(geometryOutput(key));
  }

  $effect(() => {
    visibleOutputs;
    visibleDimensions;
    paired;
    inputs;
    if (!body) return;
    const observer = new ResizeObserver(() => updateInternals(id));
    observer.observe(body);
    void tick().then(() => updateInternals(id));
    return () => observer.disconnect();
  });

  function openFormula(key: string, side: FormulaSide, trigger: HTMLButtonElement) {
    if (!playing) interaction.openGeometryFormula(id, key, side, trigger);
  }

  function changeMode(next: GeometryMode) {
    mode = mode === next ? 'shape' : next;
    traversal = -1;
  }

  function startDrag(event: PointerEvent & { currentTarget: HTMLButtonElement }) {
    if (!editable || playing) return;
    const initial = Number(geometry.state.dimensions[editable.key]?.text);
    event.currentTarget.setPointerCapture(event.pointerId);
    const width = event.currentTarget.parentElement?.getBoundingClientRect().width ?? 320;
    drag = { key: editable.key, start: event.clientX, width, initial, value: String(initial) };
  }

  function moveDrag(event: PointerEvent) {
    if (!drag) return;
    drag = {
      ...drag,
      value: resizeDimensionFromGesture(drag.initial, event.clientX - drag.start, drag.width),
    };
  }

  function finishDrag() {
    if (!drag) return;
    const { key, value, initial } = drag;
    drag = undefined;
    if (Number(value) !== initial) interaction.geometryEdit(id, { kind: 'dimension', key, text: value });
  }
</script>

{#snippet dimensionLabel(key: string)}
  {@const field = geometry.definition.fields.find((dimension) => dimension.key === key)}
  {#if field}
    <GeometryDimension
      {field}
      geometry={projected}
      connected={attachedDimensions.has(key)}
      disabled={playing}
      active={dimensionKey === key}
      onSelect={(trigger: HTMLButtonElement, edit: boolean) =>
        interaction.selectGeometryDimension(id, key, trigger, edit)}
    />
  {/if}
{/snippet}

{#snippet outputPort(key: string, label: string, symbol: string, index: number)}
  {@const left = paired && index % 2 === 0}
  <div class="output-symbol" class:left>
    <Handle
      id={geometryOutput(key)}
      type="source"
      position={left ? Position.Left : Position.Right}
      class={outputs.includes(geometryOutput(key)) ? 'geometry-output connected' : 'geometry-output'}
      aria-label={'Connect ' + label}
      title={'Connect ' + label}
    />
    <ExpressionNotation expression={parse(symbol)} size={15} />
  </div>
{/snippet}

<div class="geometry-tile nodrag nopan nowheel" bind:this={body}>
  <div
    class="diagram"
    bind:clientWidth={diagramWidth}
    role="group"
    aria-label={geometry.definition.name + ' diagram'}
    data-schematic={diagram.schematic}
  >
    <SvgScene scene={diagram.scene} fit decorative />
    {#if primary && primaryFormula && diagram.formulaAnchor && geometryVisible(presentation, 'overlay')}
      <button
        type="button"
        class="formula-overlay"
        style:left={(diagram.formulaAnchor.x / diagram.scene.width) * 100 + '%'}
        style:top={(diagram.formulaAnchor.y / diagram.scene.height) * 100 + '%'}
        aria-label={'Formula overlay for ' + primary.definition.label}
        disabled={playing}
        onclick={(event) => openFormula(primary.definition.key, 'formula', event.currentTarget)}
      >
        <ExpressionNotation expression={formulaEquation(primary, primaryFormula)} size={26} fit />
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
        {@const output = projected.outputs.find((candidate) => candidate.definition.key === marker.key)}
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
              <ExpressionNotation expression={parse(output.definition.symbol)} size={16} />
            </button>
          </div>
        {/if}
      {/if}
    {/each}
    {#each geometry.definition.fields as field, index (field.key)}
      {@const port = connected.get(geometryInput(field.key))}
      <div
        class="dimension-port"
        style:top={((index + 1) / (geometry.definition.fields.length + 1)) * 100 + '%'}
        data-state={port?.state}
      >
        <Handle
          id={geometryInput(field.key)}
          type="target"
          position={Position.Left}
          class="geometry-input"
          isConnectable={!port}
          aria-label={'Connect ' + field.label}
          title={port?.detail ?? 'Connect ' + field.label}
        />
        <span aria-hidden="true"
          ><ExpressionNotation
            expression={parse(geometry.state.symbols?.[field.key] ?? field.key)}
            size={12}
          /></span
        >
      </div>
    {/each}
    {#if diagram.schematic}<span class="schematic">Schematic</span>{/if}
    {#if editable}
      <button
        type="button"
        class="drag-dimension"
        aria-label={'Resize ' + editable.label.toLowerCase()}
        title={'Drag to resize ' + editable.label.toLowerCase()}
        disabled={playing}
        onpointerdown={startDrag}
        onpointermove={moveDrag}
        onpointerup={finishDrag}
        onpointercancel={() => (drag = undefined)}
      >
        {#if drag}<output>{drag.value}</output>{:else}<span></span>{/if}
      </button>
    {/if}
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
        <button
          type="button"
          aria-label="Trace next boundary edge"
          onclick={() => (traversal = (traversal + 1) % diagram.edgeCount)}
          ><ChevronRight size={14} /></button
        >
      {/if}
    </div>
  </div>

  {#if extraLabels.length}
    <div class="dimension-dock" aria-label="Additional dimensions">
      {#each extraLabels as field (field.key)}
        {@render dimensionLabel(field.key)}
      {/each}
    </div>
  {/if}
  {#if mode === 'volume'}
    <label class="cross-section"
      >Cross section
      <input type="range" min="0.05" max="0.95" step="0.05" bind:value={section} />
    </label>
  {/if}
  {#if selectedEdge}
    {@const expression = geometryDisplayValue(selectedEdge, presentation)}
    {#if expression}<div class="dimension-dock" aria-label="Highlighted edge measurement">
        <ExpressionNotation {expression} size={15} />
        <small>{selectedEdge.measurement?.unit}</small>
      </div>{/if}
  {/if}
  {#if geometry.state.illustration}
    <div class="derivation">
      <p>{illustrationText[geometry.state.illustration]}</p>
      {#each geometry.derivation as equation (equation.id)}
        <ExpressionNotation expression={equation} size={17} />
      {/each}
    </div>
  {/if}

  {#if count}
    <div class="measurements" class:paired aria-label="Geometry measurements">
      {#each visibleOutputs as output, index (output.definition.key)}
        {@const definition = output.definition}
        {@const formula = formulaRepresentation(projected.state, output, 'formula')}
        {@const authored = formulaRepresentation(projected.state, output, 'result')}
        {@const display = projected.state.representations?.['result:' + definition.key]?.expression}
        {@const result =
          authored && authored === display ? authored : geometryDisplayValue(output, presentation)}
        {@const unit =
          output.measurement?.unit ?? unitFor(projected.state.baseUnit, definition.dimension)}
        <div class="measure-output" data-output={definition.key} data-state={output.status}>
          <div class="reading">
            {#if formula && geometryVisible(presentation, 'formulas')}
              <button
                type="button"
                class="math-expression"
                aria-label={definition.label + ' formula'}
                title="Open mathematical operations"
                disabled={playing}
                onclick={(event) => openFormula(definition.key, 'formula', event.currentTarget)}
              >
                <ExpressionNotation expression={formulaEquation(output, formula)} size={18} fit />
              </button>
            {/if}
            {#if geometryVisible(presentation, 'results')}
              {#if result && output.status !== 'invalid'}
                <button
                  type="button"
                  class="math-expression result"
                  aria-label={definition.label + ' result'}
                  disabled={playing}
                  title="Open mathematical operations"
                  onclick={(event) => openFormula(definition.key, 'result', event.currentTarget)}
                >
                  <span
                    class="result-value"
                    aria-label={output.result.state === 'resolved'
                      ? evaluationLabel(output.result)
                      : format(result)}
                  >
                    {#if output.result.state === 'resolved' && !output.result.exact}<span>≈</span>{/if}
                    <ExpressionNotation expression={result} size={18} fit />
                    {#if unit !== '1'}<span>{unit}</span>{/if}
                  </span>
                </button>
              {:else if 'reason' in output.result}
                <span class="result feedback" title={output.result.reason}>{output.result.reason}</span>
              {/if}
            {/if}
          </div>
          {@render outputPort(definition.key, definition.label, definition.symbol, index)}
        </div>
      {/each}
      {#each visibleDimensions as field, index (field.key)}
        {@const reading = projected.dimensions.get(field.key)}
        {@const value = reading && geometryDisplayValue(reading, presentation)}
        <div class="measure-output dimension-output" data-output={field.key}>
          <div class="reading">
            <span>{field.label}</span>
            {#if value && geometryVisible(presentation, 'results')}
              <ExpressionNotation expression={value} size={17} fit />
              <small>{reading?.measurement?.unit}</small>
            {/if}
          </div>
          {@render outputPort(
            field.key,
            field.label + ' output',
            geometry.state.symbols?.[field.key] ?? field.key,
            index + visibleOutputs.length,
          )}
        </div>
      {/each}
    </div>
  {/if}
</div>

<style>
  .geometry-tile {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 7px 12px 11px;
    min-width: 0;
    color: var(--ink);
    container-type: inline-size;
  }

  .diagram {
    position: relative;
    aspect-ratio: 320 / 222;
    min-height: 100px;
    isolation: isolate;
  }

  .diagram > :global(svg) {
    display: block;
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }

  .formula-overlay,
  .label-anchor {
    position: absolute;
    transform: translate(-50%, -50%);
  }

  .formula-overlay {
    display: grid;
    justify-items: center;
    width: max-content;
    max-width: 55%;
    border: 0;
    background: transparent;
    color: var(--ink);
    padding: 4px;
    border-radius: 5px;
    cursor: pointer;
    z-index: 1;
  }

  .formula-overlay:hover,
  .formula-overlay:focus-visible {
    background: color-mix(in srgb, var(--panel) 70%, transparent);
  }

  .label-anchor {
    z-index: 2;
  }

  .derived-label {
    padding: 1px 5px;
    color: var(--ink);
    background: var(--panel);
    border: 1px solid var(--border-strong);
    border-radius: 6px;
    cursor: pointer;
  }

  .dimension-port {
    position: absolute;
    left: 0;
    transform: translateY(-50%);
    padding-left: 6px;
    color: var(--muted);
    z-index: 3;
  }

  .dimension-port :global(.geometry-input),
  .output-symbol :global(.geometry-output) {
    width: 11px;
    height: 11px;
    background: var(--panel);
    border: 2px solid var(--accent);
  }

  .dimension-port :global(.geometry-input) {
    left: -8px;
  }

  .dimension-port[data-state='active'] :global(.geometry-input),
  .output-symbol :global(.geometry-output.connected) {
    background: var(--accent);
  }

  .dimension-port[data-state='unresolved'] :global(.geometry-input) {
    border-color: var(--warning);
  }

  .schematic {
    position: absolute;
    top: 2px;
    right: 2px;
    color: var(--muted);
    font-size: 9px;
  }

  .diagram-tools,
  .drag-dimension {
    position: absolute;
    bottom: 0;
    z-index: 3;
  }

  .diagram-tools {
    display: flex;
    gap: 3px;
    left: 1px;
  }

  .diagram-tools button,
  .drag-dimension {
    display: grid;
    place-items: center;
    min-width: 22px;
    min-height: 22px;
    padding: 2px;
    color: var(--muted);
    border: 0;
    background: transparent;
    border-radius: 5px;
  }

  .diagram-tools button:hover,
  .diagram-tools button[aria-pressed='true'],
  .drag-dimension:hover {
    color: var(--accent);
    background: var(--surface);
  }

  .drag-dimension {
    right: 1px;
    cursor: ew-resize;
    touch-action: none;
  }

  .drag-dimension span {
    width: 10px;
    height: 10px;
    border: 2px solid var(--accent);
    border-radius: 50%;
  }

  .dimension-dock,
  .cross-section {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    gap: 6px;
    font-size: 11px;
    color: var(--muted);
  }

  .cross-section input {
    width: 55%;
  }

  .derivation {
    display: grid;
    justify-items: start;
    gap: 3px;
    overflow: auto;
    font-size: 11px;
    color: var(--muted);
  }

  .derivation p {
    margin: 0;
  }

  .measurements {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 5px;
  }

  .measurements.paired {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .measure-output {
    display: flex;
    align-items: center;
    gap: 5px;
    min-width: 0;
    min-height: 33px;
    padding: 3px 5px 3px 7px;
    border-radius: 6px;
    background: color-mix(in srgb, var(--accent) 7%, var(--panel));
  }

  .reading,
  .result-value {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 5px;
    min-width: 0;
    font-size: 11px;
  }

  .reading {
    flex: 1;
  }

  .math-expression {
    display: flex;
    align-items: center;
    padding: 1px 3px;
    max-width: 100%;
    color: inherit;
    background: transparent;
    border: 0;
    border-radius: 4px;
    cursor: pointer;
  }

  .math-expression:hover,
  .math-expression:focus-visible {
    background: color-mix(in srgb, var(--accent) 12%, transparent);
  }

  .math-expression :global(svg) {
    max-width: 100%;
  }

  .result {
    border-inline-start: 1px solid var(--border-strong);
    padding-inline-start: 6px;
  }

  .result-value {
    flex-wrap: nowrap;
  }

  .feedback {
    color: var(--muted);
  }

  [data-state='invalid'] .feedback {
    color: var(--scene-negative);
  }

  .output-symbol {
    position: relative;
    flex: 0 0 28px;
    padding-right: 11px;
    display: flex;
    align-items: center;
    justify-content: end;
    color: var(--accent);
  }

  .output-symbol.left {
    order: -1;
    padding-right: 0;
    padding-left: 10px;
    justify-content: start;
  }

  .output-symbol:not(.left) :global(.geometry-output) {
    right: -9px;
  }

  .output-symbol.left :global(.geometry-output) {
    left: -11px;
  }

  .dimension-output {
    font-size: 11px;
  }

  @container (max-width: 238px) {
    .result {
      border-inline-start: 0;
      padding-inline-start: 3px;
    }
  }
</style>
