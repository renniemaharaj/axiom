<script lang="ts">
  import { getContext } from 'svelte';
  import { symbolSelection, type MathFlowNode } from './types';
  import GeometryView from './GeometryView.svelte';
  import ExpressionWorkspace from './ExpressionWorkspace.svelte';
  import SvgScene from './SvgScene.svelte';
  import NumberLineView from './NumberLineView.svelte';
  import MathHint from './MathHint.svelte';
  import ArithmeticView from './ArithmeticView.svelte';

  import StandaloneReference from './references/StandaloneReference.svelte';

  const {
    id,
    data,
    selected,
    sized,
  }: {
    id: string;
    data: MathFlowNode['data'];
    selected: boolean;
    sized: boolean;
  } = $props();

  const expression = $derived(data.item.kind === 'expression');
  const selectSymbol = getContext<(id: string, owner: string) => void>(symbolSelection);
</script>

<div class="node-body" class:playback-notation={expression && data.timeline}>
  {#if data.item.kind === 'reference'}
    <StandaloneReference item={data.item} />
  {:else if data.error}
    <p class="node-error">{data.error}</p>
  {:else if data.item.kind === 'spatial' && data.item.spec.kind === 'number-line'}
    <NumberLineView item={data.item} scene={data.scene} />
  {:else if data.geometry}
    <GeometryView
      {id}
      geometry={data.geometry}
      transition={data.geometryTransition}
      dimensionKey={data.dimensionKey}
      visualScale={data.item.kind === 'expression' ? data.item.geometryScale : undefined}
      inputs={data.inputs ?? []}
      outputs={data.geometryLinks ?? []}
      settings={data.item.kind === 'expression' ? data.item.geometryView : undefined}
      playing={!!data.timeline}
    />
  {:else if data.item.kind === 'expression' && !data.timeline}
    <ExpressionWorkspace
      item={data.item}
      initialScene={data.scene}
      {selected}
      view={data.mathSelection}
      explanations={data.explanations}
      committedTrace={data.committedTrace}
      onSelect={(owner: string) => selectSymbol(id, owner)}
    />
  {:else if data.comparisons}
    <div class="comparison-views nodrag nopan nowheel" aria-label="Parallel branch comparison">
      {#each data.comparisons as comparison (comparison.id)}
        <div class="branch-comparison" style:--branch-color={comparison.color}>
          <strong>{comparison.name}</strong>
          <SvgScene scene={comparison.scene} decorative />
          <MathHint tile={id} scene={comparison.scene} />
        </div>
      {/each}
    </div>
  {:else if data.arithmetic}
    <ArithmeticView frame={data.arithmetic} />
  {:else}
    <SvgScene
      scene={data.scene}
      fit={!expression && sized}
      selected={data.symbol}
      onSymbol={(expression && !data.timeline) || data.legacyInteractive
        ? (symbol: string) => selectSymbol(id, symbol)
        : undefined}
    />
    <MathHint tile={id} scene={data.scene} />
  {/if}
</div>
