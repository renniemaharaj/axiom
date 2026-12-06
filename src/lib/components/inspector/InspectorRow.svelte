<script lang="ts">
  import type { Snippet } from 'svelte';

  const {
    label,
    stacked = false,
    children,
  }: {
    label: string;
    stacked?: boolean;
    children: Snippet<[string]>;
  } = $props();

  const id = $props.id();
</script>

<div class="property-row" class:stacked>
  <label for={id}>{label}</label>
  {@render children(id)}
</div>

<style>
  .property-row {
    display: grid;
    min-height: var(--row-compact);
    grid-template-columns: minmax(min-content, 1fr) minmax(0, 57%);
    align-items: center;
    gap: var(--space-8);
    color: var(--muted);
    font-size: var(--text-detail);
    font-weight: var(--weight-normal);
  }

  :global(.property-row) + .property-row {
    margin-top: var(--space-3);
  }

  .property-row label {
    overflow-wrap: break-word;
  }

  .stacked {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-4);
  }
</style>
