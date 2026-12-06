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
    min-height: var(--pane-row-height);
    grid-template-columns: minmax(0, 1fr) minmax(0, 63%);
    align-items: center;
    gap: 8px;
    color: var(--muted);
    font-size: var(--pane-text-size);
    font-weight: 400;
  }

  :global(.property-row) + .property-row {
    margin-top: 3px;
  }

  .property-row label {
    overflow-wrap: anywhere;
  }

  .stacked {
    grid-template-columns: minmax(0, 1fr);
    gap: 4px;
  }
</style>
