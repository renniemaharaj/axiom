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
    padding-block: var(--space-7);
  }

  details.inspector-section.nested {
    border: 0;
    margin-top: var(--space-3);
    padding: 0;
  }

  summary {
    display: flex;
    min-height: var(--row-compact);
    align-items: center;
    gap: var(--space-5);
    border-radius: var(--radius-xs);
    color: var(--ink);
    font-size: var(--text-control);
    font-weight: var(--weight-semibold);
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
    font-size: var(--text-detail);
  }
</style>
