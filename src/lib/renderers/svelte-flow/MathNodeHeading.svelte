<script lang="ts">
  import {
    BookOpen,
    Grid3X3,
    ArrowLeftRight,
    X,
    Unlink,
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

  import IconButton from '../../components/IconButton.svelte';
  import { referencesFor } from '../../workspace/references/registry';
  import { referenceInteraction, type ReferenceInteraction } from './references/interaction';

  import { useCanvasAccess } from './canvas-access';
  const access = useCanvasAccess();
  const { id, data }: { id: string; data: MathFlowNode['data'] } = $props();
  const interaction = getContext<MathInteraction>(mathInteraction);
  const references = getContext<ReferenceInteraction>(referenceInteraction);
  const supported = $derived(referencesFor(data).length > 0 || !!data.item.help?.enabled);
  const helpEnabled = $derived(data.item.help?.enabled ?? false);
  const expression = $derived(data.item.kind === 'expression');
  const expanded = $derived(data.item.kind === 'expression' && data.item.structureExpanded === true);
  const Icon = $derived(
    data.item.kind === 'expression'
      ? FunctionSquare
      : data.item.kind === 'reference'
        ? data.item.reference === 'multiplication-chart'
          ? Grid3X3
          : BookOpen
        : data.item.spec.kind === 'number-line'
          ? ArrowLeftRight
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
  {#if supported && references && access.help && access.edit}
    <IconButton
      class="nodrag nopan"
      icon={BookOpen}
      label={helpEnabled ? 'Hide help space' : 'Show help space'}
      active={helpEnabled}
      pressed={helpEnabled}
      onclick={() => references.updateHelp(id, { enabled: !helpEnabled })}
    />
  {/if}
  {#if data.item.kind === 'reference' && data.item.parentId && references && access.edit}
    <IconButton
      class="nodrag nopan"
      icon={Unlink}
      label="Detach reference from parent"
      onclick={() => references.detach(id)}
    />
  {/if}
  {#if data.item.kind === 'reference' && access.edit && references?.close}
    <IconButton
      class="nodrag nopan"
      icon={X}
      label="Close reference tile"
      onclick={() => references.close?.(id)}
    />
  {/if}
  {#if expression && !data.geometry && access.edit}
    <IconButton
      compact
      icon={ListTree}
      size={15}
      class="nodrag nopan"
      pressed={expanded}
      active={expanded}
      label={expanded ? 'Collapse structural outputs' : 'Expand structural outputs'}
      onclick={() => interaction.toggleStructure(id)}
    />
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
    {#if access.edit}
      <IconButton
        compact
        icon={Ellipsis}
        class="nodrag nopan"
        label="Geometry inspector"
        onclick={() => interaction.geometryInspect(id)}
      />
    {/if}
  {:else if access.move}
    <GripHorizontal class="node-grip" size={17} />
  {/if}
</TileHeader>
