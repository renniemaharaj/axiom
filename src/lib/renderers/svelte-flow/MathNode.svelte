<script lang="ts">
  import { getContext } from 'svelte';
  import { fade } from 'svelte/transition';
  import { Handle, NodeResizeControl, Position, type NodeProps } from '@xyflow/svelte';
  import { FunctionSquare, ChartNoAxesCombined, RectangleHorizontal, GripHorizontal, Shapes, Link2 } from 'lucide-svelte';
  import { symbolSelection, type MathFlowNode } from './types';
  import { layoutNotation } from '../../engine/layout/notation';
  import { mathInteraction, type MathInteraction } from './mathInteraction';
  import ExpressionWorkspace from './ExpressionWorkspace.svelte';
  import SvgScene from './SvgScene.svelte';

  let { id, data, selected, width, height }: NodeProps<MathFlowNode> = $props();
  const selectSymbol = getContext<(id: string, owner: string) => void>(symbolSelection);
  const interaction = getContext<MathInteraction>(mathInteraction);
  const dimensions = $derived(data.item.kind === 'expression' ? data.item.dimensions : undefined);
  let resizePreview = $state<{ width: number; height: number }>();
  const cardWidth = $derived(resizePreview?.width ?? dimensions?.width);
  const originalLines = $derived(data.item.kind === 'expression'
    ? data.item.derivation?.steps[0].expressions ?? data.item.expressions : undefined);
  const defaultHeight = $derived.by(() => {
    if (!originalLines) return undefined;
    const measured = layoutNotation(originalLines, id === 'quadratic' ? 35 : 39);
    return Math.max(140, Math.min(360, Math.ceil(measured.height) + 88));
  });
  const cardHeight = $derived(resizePreview?.height ?? dimensions?.height ?? defaultHeight);
  const Icon = $derived(data.item.kind === 'expression' ? FunctionSquare
    : data.item.spec.kind === 'graph' ? ChartNoAxesCombined
    : data.item.spec.kind === 'rectangle' ? RectangleHorizontal : Shapes);
  const expression = $derived(data.item.kind === 'expression');
  const graph = $derived(data.item.kind === 'spatial' && data.item.spec.kind === 'graph');
</script>

<article transition:fade|global={{ duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 140 }}
  class="math-card" class:expression class:graph class:chosen={selected || data.focused}
  class:presenting={data.presenting}
  class:sized={cardWidth !== undefined}
  style:width={cardWidth !== undefined ? cardWidth + 'px' : undefined}
  style:height={cardHeight !== undefined ? cardHeight + 'px' : undefined}
  class:experimental={data.verdict?.status === 'invalid'} data-testid={`object-${id}`}>
  <div class="node-drag card-heading">
    <span class="node-icon"><Icon size={16} strokeWidth={1.8} /></span>
    <span class="node-title">{data.item.name}</span>
    {#if data.item.group}<span class="node-group" title={data.item.group}>Grouped</span>{/if}
    <GripHorizontal class="node-grip" size={17} />
  </div>
  <div class="node-body">
    {#if data.error}
      <p class="node-error">{data.error}</p>
    {:else if data.item.kind === 'expression' && !data.timeline}
      <ExpressionWorkspace
        item={data.item}
        initialScene={data.scene}
        selected={!!(selected || data.focused)}
        onSelect={(owner) => selectSymbol(id, owner)}
      />
    {:else}
      <SvgScene scene={data.scene} selected={data.symbol}
        onSymbol={expression ? (symbol) => selectSymbol(id, symbol) : undefined} />
    {/if}
  </div>
  {#if data.item.kind === 'spatial' && data.item.spec.expressionId}
    <footer class="node-footer"><Link2 size={13} /> Bound to {data.bindingName ?? 'expression'}</footer>
  {:else if data.verdict?.status === 'invalid' || data.verdict?.status === 'unverified'}
    <footer class="node-footer verdict-{data.verdict.status}">{data.verdict.status === 'invalid' ? 'Invalid transformation' : 'Unverified transformation'}</footer>
  {/if}
</article>

{#if expression && (selected || data.focused)}
  <NodeResizeControl
    position="bottom-right"
    minWidth={170}
    minHeight={125}
    maxWidth={1600}
    maxHeight={1200}
    class="expression-resize nodrag nopan"
    aria-label="Resize Expression Tile"
    role="button"
    tabindex={0}
    title="Resize Expression Tile"
    onResize={(_event, size) => resizePreview = { width: size.width, height: size.height }}
    onResizeEnd={(_event, size) => {
      resizePreview = undefined;
      interaction.resize(id, size.width, size.height);
    }}
    onkeydown={(event) => {
      if (!event.key.startsWith('Arrow')) return;
      event.preventDefault();
      event.stopPropagation();
      const dx = event.key === 'ArrowRight' ? 16 : event.key === 'ArrowLeft' ? -16 : 0;
      const dy = event.key === 'ArrowDown' ? 16 : event.key === 'ArrowUp' ? -16 : 0;
      interaction.resize(id, (width ?? 318) + dx, (height ?? defaultHeight ?? 140) + dy);
    }}
  />
{/if}

<Handle type="target" position={Position.Top} />
<Handle type="source" position={Position.Bottom} />
