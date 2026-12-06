<script lang="ts">
  import type { ButtonClick } from './ui/callbacks';
  import type { Sigma } from 'lucide-svelte';
  import type { MathGlyph as Glyph } from '../engine/layout/mathGlyphs';
  import MathGlyph from './MathGlyph.svelte';
  import Button from './ui/Button.svelte';
  import Tooltip from './ui/Tooltip.svelte';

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
</script>

<Tooltip text={unavailable ? label + ' — ' + unavailable : label}>
  {#snippet trigger(attributes, hide: () => void)}
    <Button
      class="math-action-button"
      {...attributes}
      aria-label={label}
      aria-disabled={unavailable ? true : undefined}
      aria-expanded={expanded}
      onclick={(event: ButtonClick) => {
        if (unavailable) return;
        hide();
        onclick(event.currentTarget);
      }}
    >
      {#if glyph}
        <MathGlyph {glyph} size={18} />
      {:else if Icon}
        <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
      {/if}
    </Button>
  {/snippet}
</Tooltip>
