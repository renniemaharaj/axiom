<script lang="ts">
  import { ChevronDown } from 'lucide-svelte';
  import type { Snippet } from 'svelte';

  const { children }: { children: Snippet } = $props();
</script>

<span class="inspector-select">
  {@render children()}
  <ChevronDown size={14} aria-hidden="true" />
</span>

<style>
  .inspector-select {
    position: relative;
    display: block;
    min-width: 0;
  }

  .inspector-select :global(select) {
    appearance: none;
    padding-inline-end: 27px;
    text-overflow: ellipsis;
    cursor: pointer;
  }

  .inspector-select :global(svg) {
    position: absolute;
    inset-inline-end: 8px;
    top: 50%;
    transform: translateY(-50%);
    pointer-events: none;
    color: var(--muted);
  }
</style>
