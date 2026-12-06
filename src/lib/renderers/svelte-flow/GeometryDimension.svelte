<script lang="ts">
  import { operation, parse, type Expr } from '../../engine/mathematics/expression';
  import type { DimensionField } from '../../engine/geometry/definitions';
  import type { GeometryProjection } from '../../engine/geometry/geometry';
  import { geometryDisplayValue } from '../../engine/geometry/visualization';
  import ExpressionNotation from './ExpressionNotation.svelte';

  const {
    field,
    geometry,
    connected,
    active,
    disabled,
    onSelect,
  }: {
    field: DimensionField;
    geometry: GeometryProjection;
    connected: boolean;
    active: boolean;
    disabled: boolean;
    onSelect: (trigger: HTMLButtonElement, edit: boolean) => void;
  } = $props();

  const entry = $derived(geometry.state.dimensions[field.key]);
  const reading = $derived(geometry.dimensions.get(field.key));
  const symbol = $derived(geometry.state.symbols?.[field.key] ?? field.key);

  const notation = $derived.by((): Expr => {
    const linked = connected && reading && geometryDisplayValue(reading);
    if (linked) return linked;
    try {
      const value = parse(entry?.text || symbol);
      if (field.key !== 'h' || !entry?.text) return value;
      return operation(value.id + '-height', '=', parse(symbol), value);
    } catch {
      return parse(symbol);
    }
  });
</script>

<button
  type="button"
  class="dimension-expression"
  aria-pressed={active}
  aria-controls={active ? 'dimension-source' : undefined}
  disabled={disabled || connected}
  aria-label={connected ? field.label + ' (connected)' : 'Edit ' + field.label.toLowerCase()}
  title={connected
    ? field.label + ' · Connected to an input'
    : reading?.status === 'invalid' && 'reason' in reading.result
      ? reading.result.reason
      : field.label + ' (' + symbol + ')'}
  data-state={reading?.status}
  onclick={(event) => onSelect(event.currentTarget, event.detail === 2)}
>
  <ExpressionNotation expression={notation} role="detail" fit />
  {#if connected || (entry?.unit !== geometry.state.baseUnit && entry?.unit !== '1')}
    {@const unit = connected ? reading?.measurement?.unit : entry?.unit}
    {#if unit && unit !== '1'}<small>{unit}</small>{/if}
  {/if}
</button>

<style>
  .dimension-expression {
    border: 1px solid var(--border-strong);
    background: var(--panel);
    color: var(--ink);
    border-radius: var(--radius-lg);
    padding: var(--space-1) var(--space-7);
    min-height: 27px;
    min-width: 27px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-3);
    max-width: min(86px, 24cqi);
    cursor: pointer;
    box-shadow: 0 2px 5px color-mix(in srgb, var(--accent) 9%, transparent);
  }

  .dimension-expression :global(svg) {
    min-width: 0;
    max-height: 30px;
  }

  .dimension-expression:disabled {
    cursor: default;
  }

  .dimension-expression:not(:disabled):is(:hover, :focus-visible, [aria-pressed='true']) {
    border-color: var(--accent);
    outline: 2px solid color-mix(in srgb, var(--accent) 18%, transparent);
  }

  .dimension-expression[data-state='invalid'] {
    border-color: var(--scene-negative);
  }

  small {
    font-size: var(--text-micro);
    color: var(--muted);
  }
</style>
