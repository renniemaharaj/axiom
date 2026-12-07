<script lang="ts">
  import { referenceById } from '../../workspace/references/registry';
  import { useCanvasAccess } from './canvas-access';
  const access = useCanvasAccess();
  import { tileNotationSize } from '../../engine/layout/notation-typography';
  import { getContext, type Snippet } from 'svelte';
  import TileSurface from './TileSurface.svelte';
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
    const measured = layoutNotation(originalLines, tileNotationSize(id));
    return Math.max(140, Math.min(360, Math.ceil(measured.height) + 117));
  });
  const minimum = $derived(tileMinimum(data.item, undefined, !!data.geometry));
  const contentWidth = $derived(
    data.item.kind === 'reference'
      ? (referenceById(data.item.reference)?.standaloneWidth ?? 370)
      : data.item.kind === 'spatial' && data.item.spec.kind === 'number-line'
        ? 405
        : undefined,
  );
  const cardWidth = $derived(dimensions ? Math.max(minimum.width, dimensions.width) : contentWidth);
  const cardHeight = $derived(dimensions ? Math.max(minimum.height, dimensions.height) : defaultHeight);
  const expression = $derived(data.item.kind === 'expression');
  const graph = $derived(data.item.kind === 'spatial' && data.item.spec.kind === 'graph');
  const blocks = $derived(data.item.kind === 'spatial' && data.item.spec.kind === 'blocks');
  const kind = $derived.by(() => {
    if (data.item.kind === 'reference') return 'reference';
    if (data.geometry) return 'geometry';
    if (expression) return 'expression';
    if (graph) return 'graph';
    if (blocks) return 'blocks';
    return 'spatial';
  });
  const chosen = $derived(!!(selected || data.focused));
</script>

<MathNodeBranches {id} {data} {cardWidth}>
  {#snippet children(branchStrip: Snippet, branchPorts: Snippet)}
    <TileSurface
      {id}
      {kind}
      width={cardWidth}
      height={cardHeight}
      selected={chosen}
      presenting={data.presenting}
      experimental={data.verdict?.status === 'invalid'}
      bind:element={cardElement}
    >
      <MathNodeHeading {id} {data} />
      <MathNodeBody {id} {data} selected={chosen} sized={cardWidth !== undefined} />
      <MathNodeFooter {data} {blocks} />
      {#if expression}
        {@render branchStrip()}
      {/if}
    </TileSurface>

    {#if access.move}
      <TileResizer
        item={data.item}
        card={cardElement}
        geometry={!!data.geometry}
        onPreview={(box?: TileBox) => (resizePreview = box)}
        onFinish={(box: TileBox) => interaction.resize(id, box.width, box.height, box.position)}
      />
    {/if}
    <MathNodePorts {id} {data} {blocks} />
    {#if expression}
      {@render branchPorts()}
    {/if}
  {/snippet}
</MathNodeBranches>
