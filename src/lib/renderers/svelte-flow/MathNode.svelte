<script lang="ts">
  import { getContext, type Snippet } from 'svelte';
  import { fade } from 'svelte/transition';
  import type { NodeProps } from '@xyflow/svelte';
  import { layoutNotation } from '../../engine/layout/notation';
  import { mathInteraction, type MathInteraction } from './mathInteraction';
  import { tileMinimum, type TileBox } from './tile-sizing';
  import MathNodeHeading from './MathNodeHeading.svelte';
  import MathNodeBody from './MathNodeBody.svelte';
  import MathNodeFooter from './MathNodeFooter.svelte';
  import MathNodeBranches from './MathNodeBranches.svelte';
  import MathNodePorts from './MathNodePorts.svelte';
  import TileResizer from './TileResizer.svelte';
  import type { MathFlowNode } from './types';

  const { id, data, selected }: NodeProps<MathFlowNode> = $props();
  const interaction = getContext<MathInteraction>(mathInteraction);
  let resizePreview = $state<TileBox>();
  let cardElement = $state<HTMLElement>();

  const dimensions = $derived(resizePreview ?? data.item.dimensions);
  const originalLines = $derived(
    data.item.kind === 'expression'
      ? (data.item.derivation?.steps[0]?.expressions ?? data.item.expressions)
      : undefined,
  );
  const defaultHeight = $derived.by(() => {
    if (data.geometry) return undefined;
    if (!originalLines) {
      return data.item.kind === 'spatial' && data.item.spec.kind === 'blocks' ? 230 : undefined;
    }
    const measured = layoutNotation(originalLines, id === 'quadratic' ? 35 : 39);
    return Math.max(140, Math.min(360, Math.ceil(measured.height) + 117));
  });
  const minimum = $derived(tileMinimum(data.item, undefined, !!data.geometry));
  const cardWidth = $derived(dimensions && Math.max(minimum.width, dimensions.width));
  const cardHeight = $derived(dimensions ? Math.max(minimum.height, dimensions.height) : defaultHeight);
  const expression = $derived(data.item.kind === 'expression');
  const graph = $derived(data.item.kind === 'spatial' && data.item.spec.kind === 'graph');
  const blocks = $derived(data.item.kind === 'spatial' && data.item.spec.kind === 'blocks');
  const chosen = $derived(!!(selected || data.focused));
</script>

<MathNodeBranches {id} {data} {cardWidth}>
  {#snippet children(branchStrip: Snippet, branchPorts: Snippet)}
    <article
      bind:this={cardElement}
      transition:fade|global={{
        duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 140,
      }}
      class="math-card"
      class:expression={expression && !data.geometry}
      class:geometry={!!data.geometry}
      class:graph
      class:chosen
      class:presenting={data.presenting}
      class:blocks
      class:sized={cardWidth !== undefined}
      style:width={cardWidth !== undefined ? cardWidth + 'px' : undefined}
      style:height={!data.geometry && cardHeight !== undefined ? cardHeight + 'px' : undefined}
      style:min-height={data.geometry && cardHeight !== undefined ? cardHeight + 'px' : undefined}
      class:experimental={data.verdict?.status === 'invalid'}
      data-testid={`object-${id}`}
    >
      <MathNodeHeading {id} {data} />
      <MathNodeBody {id} {data} selected={chosen} sized={cardWidth !== undefined} />
      <MathNodeFooter {data} {blocks} />
      {#if expression}
        {@render branchStrip()}
      {/if}
    </article>

    <TileResizer
      item={data.item}
      card={cardElement}
      geometry={!!data.geometry}
      onPreview={(box?: TileBox) => (resizePreview = box)}
      onFinish={(box: TileBox) => interaction.resize(id, box.width, box.height, box.position)}
    />
    <MathNodePorts {id} {data} {blocks} />
    {#if expression}
      {@render branchPorts()}
    {/if}
  {/snippet}
</MathNodeBranches>
