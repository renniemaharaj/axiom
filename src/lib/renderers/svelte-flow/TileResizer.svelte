<script lang="ts">
  import { useSvelteFlow } from '@xyflow/svelte';
  import { tick } from 'svelte';
  import { resizePointer } from '../../resize/pointer';
  import type { WorkspaceItem } from '../../workspace/project';
  import { resizeTile, tileEdges, tileMinimum, type TileBox, type TileEdge } from './tile-sizing';
  import type { MathFlowNode } from './types';

  const {
    item,
    card,
    geometry,
    onPreview,
    onFinish,
  }: {
    item: WorkspaceItem;
    card?: HTMLElement | undefined;
    geometry: boolean;
    onPreview: (box?: TileBox) => void;
    onFinish: (box: TileBox) => void;
  } = $props();

  const flow = useSvelteFlow<MathFlowNode>();
  const label = $derived(
    'Resize ' + (item.kind === 'expression' && !geometry ? 'Expression' : item.name) + ' Tile',
  );
  const edges: TileEdge[] = [
    'top-left',
    'top',
    'top-right',
    'right',
    'bottom-right',
    'bottom',
    'bottom-left',
    'left',
  ];

  function measure(): TileBox | undefined {
    if (!card) return;
    return { width: card.offsetWidth, height: card.offsetHeight, position: item.position };
  }

  function start(event: PointerEvent, edge: TileEdge) {
    const initial = measure();
    if (!initial) return;
    const { zoom } = flow.getViewport();
    const minimum = tileMinimum(item, card, geometry);
    let value = initial;

    return {
      move(next: PointerEvent) {
        const delta = {
          x: (next.clientX - event.clientX) / zoom,
          y: (next.clientY - event.clientY) / zoom,
        };
        value = resizeTile(initial, edge, delta, minimum);
        onPreview(value);
        flow.updateNode(item.id, { position: value.position });
      },
      finish(cancelled: boolean) {
        if (cancelled || (value.width === initial.width && value.height === initial.height)) {
          flow.updateNode(item.id, { position: initial.position });
          onPreview();
          return;
        }

        // Wrapped rows can increase a geometry tile's natural minimum at its new width.
        void tick().then(() => {
          const actual = measure();
          if (actual && geometry) {
            if (tileEdges[edge][1] < 0) {
              value.position.y += value.height - actual.height;
            }
            value.height = actual.height;
          }
          onFinish(value);
          onPreview();
        });
      },
    };
  }

  function keydown(event: KeyboardEvent, edge: TileEdge) {
    const x = event.key === 'ArrowRight' ? 16 : event.key === 'ArrowLeft' ? -16 : 0;
    const y = event.key === 'ArrowDown' ? 16 : event.key === 'ArrowUp' ? -16 : 0;
    if (!x && !y) return;
    event.preventDefault();
    event.stopPropagation();
    const initial = measure();
    if (initial) onFinish(resizeTile(initial, edge, { x, y }, tileMinimum(item, card, geometry)));
  }
</script>

{#each edges as edge (edge)}
  <button
    type="button"
    class="tile-resize nodrag nopan"
    class:corner={edge.includes('-')}
    data-direction={edge}
    tabindex={edge === 'bottom-right' ? 0 : -1}
    aria-label={edge === 'bottom-right' ? label : 'Resize from ' + edge + ' of ' + item.name}
    use:resizePointer={(event) => start(event, edge)}
    onkeydown={(event) => keydown(event, edge)}
  ></button>
{/each}
