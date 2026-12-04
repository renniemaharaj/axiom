<script lang="ts">
  import { getContext } from 'svelte';
  import { fade } from 'svelte/transition';
  import { Handle, Position, type NodeProps } from '@xyflow/svelte';
  import { FunctionSquare, ChartNoAxesCombined, RectangleHorizontal, GripHorizontal, Shapes, Link2 } from 'lucide-svelte';
  import { symbolSelection, type MathFlowNode } from './types';
  import SvgScene from './SvgScene.svelte';

  let { id, data, selected }: NodeProps<MathFlowNode> = $props();
  const selectSymbol = getContext<(id: string, owner: string) => void>(symbolSelection);
  const Icon = $derived(data.item.kind === 'expression' ? FunctionSquare
    : data.item.spec.kind === 'graph' ? ChartNoAxesCombined
    : data.item.spec.kind === 'rectangle' ? RectangleHorizontal : Shapes);
  const expression = $derived(data.item.kind === 'expression');
  const graph = $derived(data.item.kind === 'spatial' && data.item.spec.kind === 'graph');
</script>

<article transition:fade|global={{ duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 140 }}
  class="math-card" class:expression class:graph class:chosen={selected || data.focused}
  class:presenting={data.presenting}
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

<Handle type="target" position={Position.Top} />
<Handle type="source" position={Position.Bottom} />
