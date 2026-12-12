<script lang="ts">
  import type { Snippet } from 'svelte';

  const generatedId = $props.id();
  let {
    id = generatedId,
    label,
    class: className = '',
    floating = false,
    open = $bindable(false),
    trigger,
    children,
  }: {
    id?: string;
    label: string;
    class?: string;
    floating?: boolean;
    open?: boolean;
    trigger: Snippet<[string, boolean, (event: MouseEvent | KeyboardEvent) => void]>;
    children: Snippet<[(restoreFocus?: boolean) => void]>;
  } = $props();

  let triggerElement: HTMLElement | SVGElement | undefined;
  let panel = $state<HTMLElement>();
  let placement = $state<{ top?: number; bottom?: number; right: number; height: number }>();

  function place() {
    if (!floating || !open || !triggerElement) return;
    const bounds = triggerElement.getBoundingClientRect();
    const below = innerHeight - bounds.bottom - 12;
    const fitsBelow = below >= 166;
    placement = {
      ...(fitsBelow ? { top: bounds.bottom + 7 } : { bottom: innerHeight - bounds.top + 7 }),
      right: Math.max(9, innerWidth - bounds.right),
      height: fitsBelow ? below : Math.max(0, Math.min(340, innerHeight - 24, bounds.top - 17)),
    };
  }

  function toggle(event: MouseEvent | KeyboardEvent) {
    if (!(event.currentTarget instanceof HTMLElement || event.currentTarget instanceof SVGElement))
      return;
    triggerElement = event.currentTarget;
    open = !open;
    place();
  }

  function close(restoreFocus = false) {
    open = false;
    if (restoreFocus) triggerElement?.focus();
  }

  function outside(event: PointerEvent) {
    if (!open || !(event.target instanceof Node)) return;
    if (!panel?.contains(event.target) && !triggerElement?.contains(event.target)) close();
  }

  function keys(event: KeyboardEvent) {
    if (!open || event.key !== 'Escape' || event.defaultPrevented) return;
    event.preventDefault();
    close(true);
  }

  const pixels = (value?: number) => (value === undefined ? undefined : value + 'px');
</script>

<svelte:window onresize={place} onpointerdown={outside} onkeydown={keys} />

{@render trigger(id, open, toggle)}
{#if open}
  <section
    {id}
    class={className}
    aria-label={label}
    bind:this={panel}
    style:top={pixels(placement?.top)}
    style:bottom={pixels(placement?.bottom)}
    style:right={pixels(placement?.right)}
    style:max-height={pixels(placement?.height)}
  >
    {@render children(close)}
  </section>
{/if}
