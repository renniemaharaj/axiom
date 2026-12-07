<script lang="ts">
  import { ViewportPortal, useStore } from '@xyflow/svelte';
  import type { VisualItem } from '../../../workspace/project';
  import { attachment, center, type Rect } from './help-layout';

  const { visuals }: { visuals: VisualItem[] } = $props();
  const store = useStore();
  const boxes = $derived(
    new Map(
      store.nodes.flatMap((node) => {
        const width = node.measured?.width ?? node.width;
        const height = node.measured?.height ?? node.height;
        return width && height
          ? [[node.id, { ...node.position, width, height } satisfies Rect] as const]
          : [];
      }),
    ),
  );
</script>

<ViewportPortal target="back" class="linked-reference-layer">
  {#each visuals as { item } (item.id)}
    {#if item.kind === 'reference' && item.parentId}
      {@const from = boxes.get(item.parentId)}
      {@const to = boxes.get(item.id)}
      {#if from && to}
        {@const start = attachment(from, center(to))}
        {@const end = attachment(to, center(from))}
        <svg aria-hidden="true" class="linked-reference-line">
          <line x1={start.x} y1={start.y} x2={end.x} y2={end.y} />
        </svg>
      {/if}
    {/if}
  {/each}
</ViewportPortal>
