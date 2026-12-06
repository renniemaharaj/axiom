<script lang="ts">
  import { convertQuantity } from '../../engine/mathematics/evaluation';
  import { operation, parse } from '../../engine/mathematics/expression';
  import { geometryDisplayValue } from '../../engine/geometry/visualization';
  import type { GeometryPresentation } from '../../engine/geometry/presentation';
  import type { SurveyReading } from '../../engine/geometry/triangle-survey';
  import type { LengthUnit } from '../../engine/measurement/units';
  import { useGeometryHighlight } from './geometry-highlight.svelte';
  import GeometryNotation from './GeometryNotation.svelte';

  const {
    reading,
    presentation,
    lengthUnit,
  }: {
    reading: SurveyReading;
    presentation: GeometryPresentation;
    lengthUnit?: LengthUnit | undefined;
  } = $props();

  const highlight = useGeometryHighlight();
  const result = $derived(
    reading.result.unit === 'deg' && presentation.angleUnit === 'rad'
      ? convertQuantity(reading.result, 'rad')
      : reading.result,
  );
  const symbol = $derived(parse(reading.symbol));
  const expression = $derived(
    geometryDisplayValue(
      {
        result,
        status: 'valid',
        conditions: [],
        expressionExact: !reading.result.unit,
        measurement: { magnitude: reading.expression, unit: reading.result.unit ?? lengthUnit ?? '1' },
      },
      presentation,
    ),
  );
  const level = $derived(presentation.annotationLevel ?? 'relationships');
  const unit = $derived(result.state === 'resolved' ? (result.unit ?? lengthUnit) : undefined);
</script>

<div
  class="dimension-expression full-relationship survey-feature"
  data-geometry-feature={reading.key}
  data-feature-active={highlight?.active.includes(reading.key) || undefined}
  data-provenance="derived"
  role="group"
  aria-label={reading.title}
>
  <small>{reading.title}</small>
  {#if level === 'relationships'}
    <GeometryNotation expression={reading.formula} role="detail" fit />
    {#if reading.substitution && presentation.angleUnit !== 'rad'}
      <span class="feature-equation"
        ><span>=</span><GeometryNotation expression={reading.substitution} role="detail" fit /></span
      >
    {/if}
  {/if}
  <span class="feature-equation">
    {#if level !== 'symbols' && expression}
      {#if level === 'relationships'}<span
          >{result.state === 'resolved' && !result.exact && !result.symbolicExact && !!result.unit
            ? '≈'
            : '='}</span
        >{/if}
      <GeometryNotation
        expression={level === 'values'
          ? operation('survey-display', '=', symbol, expression)
          : expression}
        role="detail"
        fit
      />
      {#if unit && unit !== '1'}<small>{unit === 'deg' ? '°' : unit}</small>{/if}
    {:else}
      <GeometryNotation expression={symbol} role="detail" fit />
    {/if}
  </span>
</div>
