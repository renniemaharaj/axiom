<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';

  let {
    class: className = '',
    clientWidth = $bindable(),
    children,
    ...attributes
  }: HTMLAttributes<HTMLDivElement> & {
    clientWidth?: number;
    children: Snippet;
  } = $props();
</script>

<div class={['ui-scroll', className]} bind:clientWidth {...attributes}>
  {@render children()}
</div>
