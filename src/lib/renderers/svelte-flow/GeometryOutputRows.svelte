<script lang="ts">
  import type { ButtonClick } from '../../components/ui/callbacks';
  import Button from '../../components/ui/Button.svelte';
  import GeometryDimensionOutput from './GeometryDimensionOutput.svelte';
  import NodeOutputRow from './NodeOutputRow.svelte';
  import NodeConnector from './NodeConnector.svelte';
  import { Position } from '@xyflow/svelte';
  import { evaluationLabel } from '../../engine/mathematics/evaluation';
  import { format, parse } from '../../engine/mathematics/expression';
  import { relationshipNames, triangleRelationships } from '../../engine/geometry/triangle-model';
  import { unitFor } from '../../engine/measurement/units';
  import type { GeometryProjection } from '../../engine/geometry/geometry';
  import {
    defaultGeometryOutputs,
    geometryVisible,
    type GeometryPresentation,
  } from '../../engine/geometry/presentation';
  import { geometryDisplayValue } from '../../engine/geometry/visualization';
  import { geometryOutput } from '../../workspace/signals';
  import {
    formulaEquation,
    formulaRepresentation,
    type FormulaSide,
  } from '../../workspace/geometry-formula';
  import GeometryNotation from './GeometryNotation.svelte';

  const {
    geometry,
    presentation,
    outputs,
    playing,
    width,
    openFormula,
  }: {
    geometry: GeometryProjection;
    presentation: GeometryPresentation;
    outputs: string[];
    playing: boolean;
    width: number;
    openFormula: (key: string, side: FormulaSide, trigger: HTMLButtonElement) => void;
  } = $props();

  const enabled = $derived(new Set(presentation.outputs ?? defaultGeometryOutputs(geometry)));
  const visibleOutputs = $derived(geometry.outputs.filter((output) => isShown(output.definition.key)));
  const visibleDimensions = $derived(geometry.definition.fields.filter((field) => isShown(field.key)));
  const count = $derived(visibleOutputs.length + visibleDimensions.length);
  const paired = $derived(count > 1 && width >= (geometry.triangle ? 440 : 537));

  function isShown(key: string) {
    return enabled.has(key) || outputs.includes(geometryOutput(key));
  }
</script>

{#snippet outputPort(key: string, label: string, symbol: string, index: number)}
  {@const left = paired && index % 2 === 0}
  <div class="output-symbol" class:left>
    <NodeConnector
      id={geometryOutput(key)}
      type="source"
      position={left ? Position.Left : Position.Right}
      class={outputs.includes(geometryOutput(key)) ? 'geometry-output connected' : 'geometry-output'}
      aria-label={'Connect ' + label}
      title={'Connect ' + label}
    />
    <GeometryNotation expression={parse(symbol)} role="compact" />
  </div>
{/snippet}

{#if count}
  <div class="measurements" class:paired aria-label="Geometry measurements">
    {#each visibleOutputs as output, index (output.definition.key)}
      {@const definition = output.definition}
      {@const relationship = triangleRelationships.find((key) => key === output.relationship)}
      {@const formula = formulaRepresentation(geometry.state, output, 'formula')}
      {@const authored = formulaRepresentation(geometry.state, output, 'result')}
      {@const display = geometry.state.representations?.['result:' + definition.key]?.expression}
      {@const result =
        authored && authored === display ? authored : geometryDisplayValue(output, presentation)}
      {@const unit = output.measurement?.unit ?? unitFor(geometry.state.baseUnit, definition.dimension)}
      <NodeOutputRow output={definition.key} state={output.status}>
        {#if geometry.triangle}<span class="output-heading">{definition.label}</span>{/if}
        {#if formula && geometryVisible(presentation, 'formulas')}
          <Button
            class="math-expression"
            aria-label={definition.label + ' formula'}
            title="Open mathematical operations"
            disabled={playing}
            onclick={(event: ButtonClick) => openFormula(definition.key, 'formula', event.currentTarget)}
          >
            <GeometryNotation expression={formulaEquation(output, formula)} role="result" fit />
            {#if geometry.triangle && output.substitution && result && format(output.substitution) !== format(result)}
              <span class="formula-substitution"
                ><span>=</span>
                <GeometryNotation expression={output.substitution} role="detail" fit />
              </span>
            {/if}
          </Button>
        {/if}
        {#if geometryVisible(presentation, 'results')}
          {#if result && output.status !== 'invalid'}
            <Button
              class="math-expression result"
              aria-label={definition.label + ' result'}
              disabled={playing}
              title={relationship
                ? relationshipNames[relationship] + ' · ' + (output.dependencies ?? []).join(', ')
                : 'Open mathematical operations'}
              onclick={(event: ButtonClick) =>
                openFormula(definition.key, 'result', event.currentTarget)}
            >
              <span
                class="result-value"
                aria-label={output.result.state === 'resolved'
                  ? evaluationLabel(output.result)
                  : format(result)}
              >
                {#if output.result.state === 'resolved' && !output.result.exact && !output.expressionExact}<span
                    >≈</span
                  >{/if}
                <GeometryNotation expression={result} role="result" fit />
                {#if unit !== '1'}<span class="math-unit">{unit}</span>{/if}
              </span>
            </Button>
          {:else if 'reason' in output.result}
            <span class="result feedback" title={output.result.reason}>{output.result.reason}</span>
          {/if}
        {/if}
        {#snippet connector()}
          {@render outputPort(definition.key, definition.label, definition.symbol, index)}
        {/snippet}
      </NodeOutputRow>
    {/each}
    {#each visibleDimensions as field, index (field.key)}
      <GeometryDimensionOutput {field} {geometry} {presentation}>
        {#snippet connector()}
          {@render outputPort(
            field.key,
            field.label + ' output',
            geometry.state.symbols?.[field.key] ?? field.key,
            index + visibleOutputs.length,
          )}
        {/snippet}
      </GeometryDimensionOutput>
    {/each}
  </div>
{/if}
