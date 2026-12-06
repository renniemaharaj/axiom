<script lang="ts">
  import {
    FunctionSquare,
    ChartNoAxesCombined,
    RectangleHorizontal,
    GripHorizontal,
    Shapes,
    ListTree,
    Ellipsis,
  } from 'lucide-svelte';
  import GeometryIcon from './GeometryIcon.svelte';
  import type { MathFlowNode } from './types';
  import { getContext } from 'svelte';
  import { mathInteraction, type MathInteraction } from './mathInteraction';

  const { id, data }: { id: string; data: MathFlowNode['data'] } = $props();
  const interaction = getContext<MathInteraction>(mathInteraction);
  const expression = $derived(data.item.kind === 'expression');
  const expanded = $derived(data.item.kind === 'expression' && data.item.structureExpanded === true);
  const Icon = $derived(
    data.item.kind === 'expression'
      ? FunctionSquare
      : ['graph', 'plane'].includes(data.item.spec.kind)
        ? ChartNoAxesCombined
        : data.item.spec.kind === 'rectangle'
          ? RectangleHorizontal
          : Shapes,
  );
</script>

<div class="node-drag card-heading">
  <span class="node-icon">
    {#if data.geometry}<GeometryIcon shape={data.geometry.state.shape} size={19} />
    {:else}<Icon size={16} strokeWidth={1.8} />{/if}
  </span>
  <span class="node-title">{data.item.name}</span>
  {#if data.item.group}<span class="node-group" title={data.item.group}>Grouped</span>{/if}
  {#if expression && !data.geometry}
    <button
      type="button"
      class="structure-toggle nodrag nopan"
      aria-pressed={expanded}
      aria-label={expanded ? 'Collapse structural outputs' : 'Expand structural outputs'}
      title={expanded ? 'Collapse structural outputs' : 'Expand structural outputs'}
      onclick={() => interaction.toggleStructure(id)}><ListTree size={15} /></button
    >
  {/if}
  {#if data.geometry}
    <button
      type="button"
      class="structure-toggle nodrag nopan"
      aria-label="Geometry inspector"
      title="Geometry inspector"
      onclick={() => interaction.geometryInspect(id)}><Ellipsis size={17} /></button
    >
  {:else}
    <GripHorizontal class="node-grip" size={17} />
  {/if}
</div>
