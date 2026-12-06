<script lang="ts">
  import type { Snippet } from 'svelte';

  const { message, icon, children }: { message: string; icon?: Snippet; children?: Snippet } = $props();
</script>

{#if icon || children}
  <div class="empty-canvas">
    {@render icon?.()}
    <strong>{message}</strong>
    {@render children?.()}
  </div>
{:else}
  <p class="empty-copy">{message}</p>
{/if}
