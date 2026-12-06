<script lang="ts">
  import type { Snippet } from 'svelte';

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
    if (!label || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;

    const buttons = [
      ...event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'),
    ];
    const current = buttons.findIndex((button) => button === event.target);
    if (current < 0) return;

    let next = 0;
    if (event.key === 'End') {
      next = buttons.length - 1;
    } else if (event.key !== 'Home') {
      const direction = event.key === 'ArrowLeft' ? -1 : 1;
      next = (current + direction + buttons.length) % buttons.length;
    }

    event.preventDefault();
    buttons[next]?.focus();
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
    gap: 4px;
  }

  .floating {
    --math-action-size: 28px;
    --math-action-background: transparent;
    --math-action-border: transparent;
    gap: 2px;
  }
</style>
