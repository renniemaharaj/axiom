<script lang="ts">
  import type { ButtonClick } from '../../components/ui/callbacks';
  import Button from '../../components/ui/Button.svelte';
  import { unitFor } from '../../engine/measurement/units';
  import { operation, parse, type Expr } from '../../engine/mathematics/expression';
  import type { DimensionField } from '../../engine/geometry/definitions';
  import type { GeometryProjection } from '../../engine/geometry/geometry';
  import { measurementProvenance, provenanceLabel } from '../../engine/geometry/measurement-provenance';
  import type { GeometryPresentation } from '../../engine/geometry/presentation';
  import { geometryDisplayValue } from '../../engine/geometry/visualization';
  import { measurementRelationship } from '../../engine/geometry/triangle-summary';
  import { useGeometryHighlight } from './geometry-highlight.svelte';
  import './geometry-dimension.css';
  import GeometryNotation from './GeometryNotation.svelte';
  import GeometryRelationship from './GeometryRelationship.svelte';
  import GeometryFeatureValue from './GeometryFeatureValue.svelte';

  const {
    field,
    geometry,
    connected,
    active,
    disabled,
    showValue = true,
    aliases = [],
    presentation,
    onSelect,
  }: {
    field: DimensionField;
    geometry: GeometryProjection;
    connected: boolean;
    active: boolean;
    disabled: boolean;
    showValue?: boolean;
    aliases?: string[];
    presentation?: GeometryPresentation | undefined;
    onSelect: (trigger: HTMLButtonElement, edit: boolean) => void;
  } = $props();

  const entry = $derived(geometry.state.dimensions[field.key]);
  const reading = $derived(geometry.dimensions.get(field.key));
  const symbol = $derived(geometry.state.symbols?.[field.key] ?? field.key);
  const provenance = $derived(measurementProvenance(reading));
  const features = $derived([field.key, ...aliases]);
  const role = $derived(
    geometry.triangle &&
      showValue &&
      (field.key === geometry.triangle.settings.base
        ? 'Base'
        : features.includes('h')
          ? 'Height'
          : undefined),
  );
  const highlight = useGeometryHighlight();

  const proof = $derived(
    geometry.triangle && showValue && reading
      ? measurementRelationship(field.key, reading, geometry, presentation ?? {})
      : undefined,
  );
  const full = $derived(
    proof?.hasFormula &&
      !aliases.length &&
      (presentation?.annotationLevel ?? 'relationships') === 'relationships',
  );

  const notation = $derived.by((): Expr => {
    if (!showValue) return parse(symbol);
    const resolved =
      (connected || reading?.measurementState === 'derived') &&
      reading &&
      geometryDisplayValue(
        reading,
        field.dimension === 4 && reading.result.state === 'resolved' && !reading.result.exact
          ? { format: 'decimal', precision: 5 }
          : undefined,
      );
    if (resolved) return resolved;
    try {
      const value = parse(entry?.text || symbol);
      if (field.key !== 'h' || !entry?.text) return value;
      return operation(value.id + '-height', '=', parse(symbol), value);
    } catch {
      return parse(symbol);
    }
  });
</script>

<Button
  class={['dimension-expression', { 'full-relationship': full, 'with-feature-role': role }]}
  aria-pressed={active}
  aria-controls={active ? 'dimension-source' : undefined}
  disabled={disabled || connected}
  aria-label={connected ? field.label + ' (connected)' : 'Edit ' + field.label.toLowerCase()}
  title={reading?.status === 'invalid' && 'reason' in reading.result
    ? reading.result.reason
    : field.label +
      (geometry.triangle
        ? ' · ' + provenanceLabel[provenance]
        : connected
          ? ' · Connected to an input'
          : ' (' + symbol + ')')}
  data-state={reading?.status}
  data-measurement={reading?.measurementState}
  data-provenance={geometry.triangle ? provenance : undefined}
  data-geometry-feature={features.join(' ')}
  data-feature-active={features.some((key) => highlight?.active.includes(key)) || undefined}
  onclick={(event: ButtonClick) => onSelect(event.currentTarget, event.detail === 2)}
>
  {#if full && proof}
    <GeometryRelationship math={proof} />
  {:else if geometry.triangle}
    <GeometryFeatureValue
      {geometry}
      keys={features}
      value={proof?.value}
      approximateAngle={!!proof?.approximate}
      unit={proof?.unit}
      role={role || undefined}
    />
  {:else}
    <GeometryNotation expression={notation} role="detail" fit />
  {/if}
  {#if !geometry.triangle && showValue && (connected || field.dimension === 4 || (entry?.unit !== unitFor(geometry.state.baseUnit, field.dimension) && entry?.unit !== '1'))}
    {@const unit =
      connected || reading?.measurementState === 'derived'
        ? reading?.measurement?.unit
        : entry?.text
          ? entry.unit
          : undefined}
    {#if unit && unit !== '1'}<small>{unit === 'deg' ? '°' : unit}</small>{/if}
  {/if}
</Button>
