<script lang="ts">
  import type { Snippet } from 'svelte';
  import { moveToolbarFocus } from './ui/behavior/toolbar-keys';

  const {
    children,
    label,
    floating = false,
  }: {
    children: Snippet;
    label?: string;
    floating?: boolean;
  } = $props();

  function navigate(event: KeyboardEvent & { currentTarget: HTMLDivElement }) {
    if (label) moveToolbarFocus(event, event.currentTarget);
  }
</script>

<div
  class="math-actions"
  class:floating
  role={label ? 'toolbar' : undefined}
  aria-label={label}
  onkeydown={navigate}
>
  {@render children()}
</div>

<style>
  .math-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-4);
  }

  .floating {
    --math-action-size: var(--control-compact);
    --math-action-background: transparent;
    --math-action-border: transparent;
    gap: var(--space-2);
  }
</style>
