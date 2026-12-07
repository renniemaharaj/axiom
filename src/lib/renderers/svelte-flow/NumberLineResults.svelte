<script lang="ts">
  import { magnitudeTree } from '../../workspace/signals';
  import ExpressionNotation from './ExpressionNotation.svelte';

  const { position }: { position: number } = $props();
  const outputs = $derived([
    { label: 'Position', value: position },
    { label: 'Opposite', value: -position },
    { label: 'Distance', value: Math.abs(position) },
  ]);
</script>

<dl class="number-line-results" aria-live="polite">
  {#each outputs as { label, value } (label)}
    <div>
      <dt>{label}</dt>
      <dd><ExpressionNotation expression={magnitudeTree({ state: 'resolved', value })} /></dd>
    </div>
  {/each}
</dl>
