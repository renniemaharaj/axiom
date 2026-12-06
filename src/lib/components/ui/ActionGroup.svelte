<script lang="ts">
  import type { Snippet } from 'svelte';

  const {
    label,
    class: className = '',
    children,
  }: { label: string; class?: string; children: Snippet } = $props();
</script>

<div class={['ui-action-group', className]} role="group" aria-label={label}>
  {@render children()}
</div>
