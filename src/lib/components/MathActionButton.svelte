<script lang="ts">
  import type { Sigma } from 'lucide-svelte';
  import type { MathGlyph as Glyph } from '../engine/layout/mathGlyphs';
  import MathGlyph from './MathGlyph.svelte';

  const {
    icon: Icon,
    glyph,
    label,
    unavailable,
    expanded,
    onclick,
  }: {
    icon?: typeof Sigma;
    glyph?: Glyph;
    label: string;
    unavailable?: string | undefined;
    expanded?: boolean;
    onclick: (button: HTMLButtonElement) => void;
  } = $props();

  const tooltipId = $props.id();
  let button: HTMLButtonElement;
  let tooltip: HTMLDivElement;

  function showTooltip() {
    tooltip.showPopover();

    const anchor = button.getBoundingClientRect();
    const { width, height } = tooltip.getBoundingClientRect();
    const left = Math.min(Math.max(8, anchor.left), window.innerWidth - width - 8);
    const top =
      anchor.bottom + height + 14 <= window.innerHeight ? anchor.bottom + 6 : anchor.top - height - 6;

    tooltip.style.left = left + 'px';
    tooltip.style.top = Math.max(8, top) + 'px';
  }

  function hideTooltip() {
    tooltip.hidePopover();
  }
</script>

<button
  type="button"
  bind:this={button}
  aria-label={label}
  aria-describedby={unavailable ? tooltipId : undefined}
  aria-disabled={unavailable ? true : undefined}
  aria-expanded={expanded}
  onpointerenter={(event) => {
    if (event.pointerType !== 'touch') showTooltip();
  }}
  onpointerleave={hideTooltip}
  onfocus={() => {
    if (button.matches(':focus-visible')) showTooltip();
  }}
  onblur={hideTooltip}
  onkeydown={(event) => {
    if (event.key === 'Escape') hideTooltip();
  }}
  onclick={() => {
    if (unavailable) return;

    hideTooltip();
    onclick(button);
  }}
>
  {#if glyph}
    <MathGlyph {glyph} size={18} />
  {:else if Icon}
    <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
  {/if}
</button>

<div id={tooltipId} bind:this={tooltip} role="tooltip" popover="manual">
  {label}{#if unavailable}
    — {unavailable}{/if}
</div>

<style>
  button {
    display: inline-grid;
    place-items: center;
    flex: none;
    width: var(--math-action-size, 32px);
    height: var(--math-action-size, 32px);
    padding: 0;
    border: 1px solid var(--math-action-border, var(--border));
    border-radius: 6px;
    background: var(--math-action-background, var(--panel));
    color: var(--ink);
  }

  button:not([aria-disabled]):hover {
    background: var(--surface);
    border-color: var(--accent-stroke);
  }

  button[aria-expanded='true'] {
    background: var(--accent-soft);
    border-color: var(--accent);
    color: var(--accent-ink);
  }

  button[aria-expanded='true']:hover {
    background: color-mix(in srgb, var(--accent-soft) 90%, var(--accent));
    border-color: var(--accent);
  }

  button[aria-disabled='true'] {
    background: transparent;
    border-style: dashed;
    color: var(--faint);
    cursor: default;
  }

  [popover] {
    position: fixed;
    inset: auto;
    margin: 0;
    max-width: min(240px, calc(100vw - 16px));
    padding: 5px 8px;
    border: 1px solid var(--border-strong);
    border-radius: 6px;
    background: var(--ink);
    box-shadow: var(--shadow);
    color: var(--bg);
    font-size: 12px;
    pointer-events: none;
  }
</style>
