<script lang="ts">
  import type { Sigma } from 'lucide-svelte';

  const {
    icon: Icon,
    label,
    onclick,
    disabled = false,
    active = false,
    size = 17,
  }: {
    icon: typeof Sigma;
    label: string;
    onclick: () => void;
    disabled?: boolean;
    active?: boolean;
    size?: number;
  } = $props();
</script>

<button
  type="button"
  class="icon-button"
  class:active
  {disabled}
  {onclick}
  aria-label={label}
  title={label}
>
  <Icon {size} strokeWidth={1.75} />
</button>
