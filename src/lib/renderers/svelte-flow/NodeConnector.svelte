<script lang="ts">
  import { Handle } from '@xyflow/svelte';
  import type { ComponentProps } from 'svelte';

  const { 'aria-label': label, title = label, ...attributes }: ComponentProps<typeof Handle> = $props();
</script>

<Handle aria-label={label} {title} {...attributes} />
