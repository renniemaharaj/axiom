<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';
  import Button from './Button.svelte';

  type TriggerAttributes = Pick<
    HTMLButtonAttributes,
    'onpointerenter' | 'onpointerleave' | 'onfocus' | 'onblur' | 'onkeydown' | 'aria-describedby'
  >;

  const {
    text,
    label = text,
    trigger,
    children,
  }: {
    text: string;
    label?: string;
    trigger?: Snippet<[TriggerAttributes, () => void]>;
    children?: Snippet;
  } = $props();

  const id = $props.id();
  let tooltip: HTMLDivElement;

  function show(anchor: HTMLElement) {
    tooltip.showPopover();
    const bounds = anchor.getBoundingClientRect();
    const { width, height } = tooltip.getBoundingClientRect();
    const left = Math.min(Math.max(8, bounds.left), innerWidth - width - 8);
    const top = bounds.bottom + height + 14 <= innerHeight ? bounds.bottom + 6 : bounds.top - height - 6;
    tooltip.style.left = Math.max(8, left) + 'px';
    tooltip.style.top = Math.max(8, top) + 'px';
  }

  function hide() {
    tooltip.hidePopover();
  }

  const attributes: TriggerAttributes = {
    'aria-describedby': id,
    onpointerenter: (event) => {
      if (event.pointerType !== 'touch') show(event.currentTarget);
    },
    onpointerleave: hide,
    onfocus: (event) => {
      if (event.currentTarget.matches(':focus-visible')) show(event.currentTarget);
    },
    onblur: hide,
    onkeydown: (event) => {
      if (event.key === 'Escape') hide();
    },
  };
</script>

{#if trigger}
  {@render trigger(attributes, hide)}
{:else}
  <Button class="ui-tooltip-anchor" aria-label={label} {...attributes}>
    {@render children?.()}
  </Button>
{/if}
<div {id} bind:this={tooltip} class="ui-tooltip" role="tooltip" popover="manual">{text}</div>
