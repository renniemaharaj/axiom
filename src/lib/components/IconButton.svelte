<script lang="ts">
  import type { Sigma } from 'lucide-svelte';
  import Button from './ui/Button.svelte';

  const {
    icon: Icon,
    label,
    onclick,
    disabled = false,
    active = false,
    size = 17,
    expanded,
    controls,
    pressed,
  }: {
    icon: typeof Sigma;
    label: string;
    onclick: (event: MouseEvent) => void;
    disabled?: boolean;
    active?: boolean;
    size?: number;
    expanded?: boolean;
    controls?: string;
    pressed?: boolean;
  } = $props();
</script>

<Button
  class={active ? 'icon-button active' : 'icon-button'}
  aria-expanded={expanded}
  aria-controls={controls}
  aria-pressed={pressed}
  {disabled}
  {onclick}
  aria-label={label}
  title={label}
>
  {#key Icon}
    <Icon {size} strokeWidth={1.75} aria-hidden="true" />
  {/key}
</Button>
