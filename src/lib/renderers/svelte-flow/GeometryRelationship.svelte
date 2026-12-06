<script lang="ts">
  import type { measurementRelationship } from '../../engine/geometry/triangle-summary';
  import GeometryNotation from './GeometryNotation.svelte';

  const {
    math,
  }: {
    math: ReturnType<typeof measurementRelationship>;
  } = $props();
  const angle = $derived(math.unit === '°');
</script>

<span class="feature-equation">
  <GeometryNotation expression={math.formula} role="detail" fit />
</span>
{#if math.substitution && angle}
  <span class="feature-equation">
    <span>=</span><GeometryNotation expression={math.substitution} role="detail" fit />
  </span>
{/if}
{#if math.value}
  <span class="feature-equation">
    {#if math.substitution && !angle}
      <span>=</span><GeometryNotation expression={math.substitution} role="detail" fit />
    {/if}
    <span>{math.approximate ? '≈' : '='}</span>
    <span class="feature-result">
      <GeometryNotation expression={math.value} role="detail" fit />
      {#if math.unit}<span class="math-unit">{math.unit}</span>{/if}
    </span>
  </span>
{/if}
