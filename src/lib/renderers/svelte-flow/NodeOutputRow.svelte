<script lang="ts">
  import type { Snippet } from 'svelte';

  const {
    output,
    state,
    class: className = '',
    children,
    connector,
  }: {
    output: string;
    state?: string | undefined;
    class?: string;
    children: Snippet;
    connector: Snippet;
  } = $props();
</script>

<div class={['measure-output', className]} data-output={output} data-state={state}>
  <div class="reading">{@render children()}</div>
  {@render connector()}
</div>
