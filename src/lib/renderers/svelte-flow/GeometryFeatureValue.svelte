<script lang="ts">
  import { parse, type Expr } from '../../engine/mathematics/expression';
  import type { GeometryProjection } from '../../engine/geometry/geometry';
  import GeometryNotation from './GeometryNotation.svelte';

  const {
    geometry,
    keys,
    value,
    approximateAngle,
    unit,
    role,
  }: {
    geometry: GeometryProjection;
    keys: string[];
    value?: Expr | undefined;
    approximateAngle: boolean;
    unit?: string | undefined;
    role?: string | undefined;
  } = $props();
</script>

<span class="feature-equation" class:feature-value={!!value}>
  {#each keys as key (key)}
    <GeometryNotation expression={parse(geometry.state.symbols?.[key] ?? key)} role="detail" fit />
    {#if value}<span class="dimension-relation">{approximateAngle ? '≈' : '='}</span>{/if}
  {/each}
  {#if value}
    <GeometryNotation expression={value} role="detail" fit />
    {#if unit && unit !== '1'}<small>{unit === 'deg' ? '°' : unit}</small>{/if}
  {/if}
</span>
{#if role}<small class="feature-role">{role}</small>{/if}
