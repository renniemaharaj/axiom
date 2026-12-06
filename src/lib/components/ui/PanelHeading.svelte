<script lang="ts">
  import type { Snippet } from 'svelte';

  const { title, leading, children }: { title: string; leading?: Snippet; children?: Snippet } =
    $props();
</script>

<div class="panel-heading">
  <h2>{@render leading?.()}{title}</h2>
  {@render children?.()}
</div>
