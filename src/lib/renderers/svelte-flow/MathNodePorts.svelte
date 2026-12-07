<script lang="ts">
  import NodeConnector from './NodeConnector.svelte';
  import { Position } from '@xyflow/svelte';
  import { evaluationLabel } from '../../engine/mathematics/evaluation';
  import {
    geometryInput,
    structureOutput,
    vacantInput,
    type ConnectionState,
  } from '../../workspace/signals';
  import SignalRail from './SignalRail.svelte';
  import type { MathFlowNode } from './types';
  const { id, data, blocks }: { id: string; data: MathFlowNode['data']; blocks: boolean } = $props();
  const expression = $derived(data.item.kind === 'expression');
  const expanded = $derived(data.item.kind === 'expression' && data.item.structureExpanded === true);

  const inputs = $derived([
    ...(data.inputs ?? [])
      .filter(
        (port) =>
          !data.geometry?.definition.fields.some((field) => geometryInput(field.key) === port.handle),
      )
      .map((port) => ({
        handle: port.handle,
        detail: port.detail,
        state: port.state,
        connectable: false,
        occupied: true,
      })),
    {
      handle: vacantInput(data.item),
      detail: data.geometry ? 'Connect a variable assignment' : 'Connect a new signal',
      state: 'available' as const,
      connectable: true,
    },
  ]);

  const components = $derived(
    (data.components ?? [])
      .filter((port) => expanded || port.occupied)
      .map((port) => {
        const state: ConnectionState = port.node
          ? port.node.result.state === 'resolved'
            ? 'active'
            : 'unresolved'
          : 'incompatible';
        return {
          handle: port.handle,
          label: expanded ? port.label : undefined,
          occupied: port.occupied,
          detail: port.node
            ? 'Connect component ' + port.label + ' · ' + evaluationLabel(port.node.result)
            : port.label,
          state,
          connectable: !!port.node,
        };
      }),
  );
</script>

{#if expression || blocks}
  <SignalRail {id} side="left" ports={inputs} />
{/if}
{#if data.item.kind === 'spatial'}
  <NodeConnector
    type="target"
    position={Position.Top}
    isConnectable={!blocks || !data.item.spec.expressionId}
  />
{/if}
{#if expression}
  {#if !data.geometry}<NodeConnector
      type="source"
      id={structureOutput}
      position={Position.Right}
      class="signal-port active collective-output"
      style="top: 47px"
      aria-label="Connect whole structure"
      title="Connect whole structure"
    />{/if}
  {#if components.length}
    <SignalRail {id} side="right" ports={components} />
  {/if}
{:else if data.item.kind === 'spatial'}
  <NodeConnector
    type="source"
    position={Position.Bottom}
    aria-label={data.item.spec.kind === 'number-line' ? 'Connect position x' : undefined}
  />
{/if}
