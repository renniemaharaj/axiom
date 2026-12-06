<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLInputAttributes } from 'svelte/elements';

  let {
    checked = $bindable(false),
    class: className = '',
    children,
    ...attributes
  }: Omit<HTMLInputAttributes, 'type' | 'checked'> & {
    checked?: boolean;
    children?: Snippet;
  } = $props();
</script>

{#if children}
  <label class={className}>
    <input type="checkbox" bind:checked {...attributes} />
    {@render children()}
  </label>
{:else}
  <input type="checkbox" class={className} bind:checked {...attributes} />
{/if}
