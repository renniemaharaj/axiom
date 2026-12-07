<script lang="ts">
  import type { Snippet } from 'svelte';
  import { fade } from 'svelte/transition';
  import { motion } from '../../components/ui/motion';

  let {
    id,
    kind,
    width,
    height,
    selected,
    presenting,
    experimental,
    element = $bindable(),
    children,
  }: {
    id: string;
    kind: 'expression' | 'geometry' | 'graph' | 'blocks' | 'spatial' | 'reference' | 'help';
    width?: number | undefined;
    height?: number | undefined;
    selected: boolean;
    presenting?: boolean | undefined;
    experimental: boolean;
    element?: HTMLElement | undefined;
    children: Snippet;
  } = $props();
</script>

<article
  bind:this={element}
  transition:fade|global={{
    duration:
      kind === 'help' || matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : motion.fast,
  }}
  class="math-card {kind}"
  class:chosen={selected}
  class:presenting
  class:sized={width !== undefined}
  class:experimental
  style:width={width !== undefined ? width + 'px' : undefined}
  style:height={kind !== 'geometry' && height !== undefined ? height + 'px' : undefined}
  style:min-height={kind === 'geometry' && height !== undefined ? height + 'px' : undefined}
  data-testid={`object-${id}`}
>
  {@render children()}
</article>
