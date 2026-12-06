<script lang="ts">
  import { ChevronRight } from 'lucide-svelte';
  import type { Snippet } from 'svelte';

  const {
    title,
    expanded,
    nested = false,
    children,
  }: {
    title?: string;
    expanded?: boolean;
    nested?: boolean;
    children: Snippet;
  } = $props();
</script>

{#if expanded !== undefined}
  <details class="inspector-section" class:nested open={expanded}>
    <summary>
      <ChevronRight size={14} aria-hidden="true" />
      <span>{title}</span>
    </summary>
    {@render children()}
  </details>
{:else}
  <section class="inspector-section" aria-label={title}>
    {#if title}<h3>{title}</h3>{/if}
    {@render children()}
  </section>
{/if}

<style>
  details.inspector-section {
    padding-block: 7px;
  }

  details.inspector-section.nested {
    border: 0;
    margin-top: 3px;
    padding: 0;
  }

  summary {
    display: flex;
    min-height: var(--pane-row-height);
    align-items: center;
    gap: 5px;
    border-radius: 4px;
    color: var(--ink);
    font-size: var(--pane-heading-size);
    font-weight: var(--pane-heading-weight);
    cursor: pointer;
    list-style: none;
  }

  summary::-webkit-details-marker {
    display: none;
  }

  summary :global(svg) {
    flex: none;
    color: var(--muted);
  }

  details[open] > summary :global(svg) {
    transform: rotate(90deg);
  }

  summary:hover {
    background: var(--surface);
  }

  .nested > summary {
    color: var(--muted);
    font-size: var(--pane-text-size);
  }
</style>
