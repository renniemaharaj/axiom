<script lang="ts">
  import NodeConnector from './NodeConnector.svelte';
  import { getContext, tick, type Snippet } from 'svelte';
  import { Position, useUpdateNodeInternals } from '@xyflow/svelte';
  import {
    beginDerivation,
    branchColor,
    branchOrder,
    branchOutput,
    pinOutput,
  } from '../../workspace/derivations';
  import { evaluationLabel } from '../../engine/mathematics/evaluation';
  import { mathInteraction, type MathInteraction } from './mathInteraction';
  import type { MathFlowNode } from './types';

  const {
    id,
    data,
    cardWidth,
    children,
  }: {
    id: string;
    data: MathFlowNode['data'];
    cardWidth?: number | undefined;
    children: Snippet<[Snippet, Snippet]>;
  } = $props();

  const result = $derived(data.signal?.result);
  const expanded = $derived(data.item.kind === 'expression' && data.item.structureExpanded === true);
  const interaction = getContext<MathInteraction>(mathInteraction);
  const updateInternals = useUpdateNodeInternals();
  let strip = $state<HTMLDivElement>();
  let handlePositions = $state.raw<Record<string, { x: number; offscreen: boolean }>>({});
  const outputs = $derived.by(() => {
    if (data.item.kind !== 'expression') return [];
    const derivation = data.item.derivation ?? beginDerivation(data.item.expressions);
    const branches = branchOrder(derivation);
    return [
      ...branches.map((branch) => ({
        ...branch,
        handle: branchOutput(branch.id),
        branch: branch.id,
        pinned: false,
      })),
      ...(derivation.pins ?? []).map((pin) => ({
        ...pin,
        handle: pinOutput(pin.id),
        pinned: true,
        color: branches.find((branch) => branch.id === pin.branch)?.color ?? 0,
      })),
    ];
  });

  function positionHandles() {
    if (!strip) return;
    const left = strip.scrollLeft;
    const width = strip.clientWidth;
    const positions: typeof handlePositions = {};
    for (const port of strip.querySelectorAll<HTMLElement>('[data-output]')) {
      const x = port.offsetLeft + port.offsetWidth / 2 - left;
      const output = port.dataset.output;
      if (!output) continue;
      positions[output] = {
        x: Math.max(10, Math.min(width - 10, x)),
        offscreen: x < 10 || x > width - 10,
      };
    }
    handlePositions = positions;
    void tick().then(() => updateInternals(id));
  }

  $effect(() => {
    outputs.length;
    cardWidth;
    if (!strip) return;
    const observer = new ResizeObserver(positionHandles);
    observer.observe(strip);
    void tick().then(positionHandles);
    return () => observer.disconnect();
  });
</script>

{#snippet branchStrip()}
  {#if result && (data.signal?.inputs.length || data.signal?.binding || expanded || result.state === 'undefined' || (result.state === 'unresolved' && result.reason === 'Invalid source expression'))}
    <div class="signal-result" title={evaluationLabel(result)}>
      {result.state === 'resolved' ? 'Value  ' + evaluationLabel(result) : evaluationLabel(result)}
    </div>
  {/if}
  <div
    class="branch-outputs nodrag nopan nowheel"
    aria-label="Branch outputs"
    bind:this={strip}
    onscroll={positionHandles}
  >
    {#each outputs as output (output.handle)}
      <button
        type="button"
        data-output={output.handle}
        class:active={data.mathSelection?.branch === output.branch && !output.pinned}
        class:playing={data.playingBranches?.includes(output.branch) && !output.pinned}
        style:--branch-color={branchColor(output.color)}
        title={output.name}
        onclick={() =>
          'step' in output
            ? interaction.browse(id, output.step, output.branch)
            : interaction.activate(id, output.branch)}>{output.pinned ? '◆ ' : ''}{output.name}</button
      >
    {/each}
  </div>
{/snippet}

{#snippet branchPorts()}
  {#each outputs as output, index (output.handle)}
    {@const position = handlePositions[output.handle]}
    <NodeConnector
      type="source"
      id={output.handle}
      position={Position.Bottom}
      class={position?.offscreen ? 'offscreen-output' : ''}
      isConnectable={!position?.offscreen}
      aria-label={'Connect ' + output.name}
      title={output.name}
      style={`left: ${position?.x ?? 28 + index * 50}px; background: ${branchColor(output.color)}`}
    />
  {/each}
{/snippet}

{@render children(branchStrip, branchPorts)}
