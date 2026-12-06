<script lang="ts">
  import type { Snippet } from 'svelte';

  const {
    title,
    group,
    icon,
    children,
  }: { title: string; group?: string | undefined; icon: Snippet; children?: Snippet } = $props();
</script>

<div class="node-drag card-heading">
  <span class="node-icon">{@render icon()}</span>
  <span class="node-title">{title}</span>
  {#if group}<span class="node-group" title={group}>Grouped</span>{/if}
  {@render children?.()}
</div>
