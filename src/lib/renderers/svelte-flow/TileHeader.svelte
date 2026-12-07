<script lang="ts">
  import { X } from 'lucide-svelte';
  import IconButton from '../../components/IconButton.svelte';
  import type { Snippet } from 'svelte';

  const {
    title,
    group,
    icon,
    children,
    onClose,
  }: {
    title: string;
    group?: string | undefined;
    icon: Snippet;
    children?: Snippet;
    onClose?: (() => void) | undefined;
  } = $props();
</script>

<div class="node-drag card-heading">
  <span class="node-icon">{@render icon()}</span>
  <span class="node-title" {title}>{title}</span>
  {#if group}<span class="node-group" title={group}>Grouped</span>{/if}
  {@render children?.()}
  {#if onClose}
    <span class="nodrag nopan">
      <IconButton icon={X} label="Close reference tile" size={14} onclick={onClose} />
    </span>
  {/if}
</div>
