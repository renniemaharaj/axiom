<script lang="ts">
  import {
    FunctionSquare,
    ChartNoAxesCombined,
    RectangleHorizontal,
    GripHorizontal,
    Shapes,
    ListTree,
    Ellipsis,
    Check,
    CircleAlert,
  } from 'lucide-svelte';
  import GeometryIcon from './GeometryIcon.svelte';
  import TileHeader from './TileHeader.svelte';
  import type { MathFlowNode } from './types';
  import { getContext } from 'svelte';
  import { mathInteraction, type MathInteraction } from './mathInteraction';
  import { triangleStatusLabels } from '../../engine/geometry/triangle-projection';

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

<TileHeader title={data.item.name} group={data.item.group}>
  {#snippet icon()}
    {#if data.geometry}<GeometryIcon shape={data.geometry.state.shape} size={19} />
    {:else}<Icon size={16} strokeWidth={1.8} />{/if}
  {/snippet}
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
    {#if data.geometry.triangle}
      {@const status = data.geometry.triangle.status}
      <span class="geometry-status" data-status={status}>
        {#if status === 'determined'}<Check size={14} aria-hidden="true" />
        {:else if status === 'contradictory' || status === 'impossible'}<CircleAlert
            size={14}
            aria-hidden="true"
          />{/if}
        {triangleStatusLabels[status]}
      </span>
    {/if}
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
</TileHeader>
