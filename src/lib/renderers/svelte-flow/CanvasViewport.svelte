<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { useStore, useSvelteFlow, useViewport } from '@xyflow/svelte';
  import type { CanvasProps } from './canvas-props';
  import { frameCollection } from './frame-collection';
  import { motion } from '../../components/ui/motion';
  import ViewportTools from './ViewportTools.svelte';

  let {
    pan = $bindable(),
    showTools,
    responsiveFit,
    padding,
    authoredViewport,
    fitRequest,
    centerRequest,
    playbackFocus,
    onViewport,
  }: Pick<
    CanvasProps,
    'authoredViewport' | 'fitRequest' | 'centerRequest' | 'playbackFocus' | 'padding' | 'onViewport'
  > & { pan: boolean; showTools: boolean; responsiveFit: boolean } = $props();

  const flow = useSvelteFlow();
  const viewport = useViewport();
  const store = useStore();
  let fitted = false;
  let request = 0;
  let previousWidth = 0;
  let previousHeight = 0;

  async function fitWorkspace(duration: number) {
    await tick();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) duration = 0;
    const cards = marker?.closest('.svelte-flow')?.querySelectorAll('.help-card');
    const options = { duration, padding: padding ?? 0.14, maxZoom: 1.04 };
    if (!cards?.length) return flow.fitView(options);

    const objects = flow.getNodesBounds(store.nodes);
    let left = objects.x;
    let top = objects.y;
    let right = objects.x + objects.width;
    let bottom = objects.y + objects.height;
    for (const card of cards) {
      const box = card.getBoundingClientRect();
      const start = flow.screenToFlowPosition({ x: box.left, y: box.top }, { snapToGrid: false });
      const end = flow.screenToFlowPosition({ x: box.right, y: box.bottom }, { snapToGrid: false });
      left = Math.min(left, start.x);
      top = Math.min(top, start.y);
      right = Math.max(right, end.x);
      bottom = Math.max(bottom, end.y);
    }

    return flow.fitBounds({ x: left, y: top, width: right - left, height: bottom - top }, options);
  }

  let marker: HTMLDivElement;
  $effect(() => {
    const { width, height, nodesInitialized } = store;
    const target = authoredViewport;
    const requested = fitRequest;
    if (!width || !height || (!target && !nodesInitialized)) return;

    const resized = width !== previousWidth || height !== previousHeight;
    const reset = !fitted || requested !== request;
    previousWidth = width;
    previousHeight = height;
    request = requested;
    fitted = true;
    if (target && reset) {
      untrack(() => void flow.setCenter(target.x, target.y, { zoom: target.zoom }));
    } else if (reset || (responsiveFit && resized)) {
      untrack(() => void fitWorkspace(0));
    }
  });

  $effect(() => {
    const { x, y, zoom } = viewport.current;
    const { width, height } = store;
    if (width && height) onViewport?.({ x: (width / 2 - x) / zoom, y: (height / 2 - y) / zoom, zoom });
  });

  $effect(() => {
    const focus = playbackFocus;
    if (focus) untrack(() => frameCollection(focus, flow, store));
  });

  $effect(() => {
    if (!centerRequest) return;
    const { x, y, preserveZoom, objects } = centerRequest;
    untrack(() => {
      if (objects?.length && store.width >= 450) {
        frameCollection({ from: objects, to: [], complete: () => {} }, flow, store);
      } else {
        void flow.setCenter(x, y, {
          duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 250,
          zoom: preserveZoom ? flow.getZoom() : Math.max(0.7, flow.getZoom()),
        });
      }
    });
  });
</script>

<div bind:this={marker} hidden></div>
{#if showTools}
  <ViewportTools
    {pan}
    setPan={(value: boolean) => (pan = value)}
    fit={() => fitWorkspace(motion.normal)}
  />
{/if}
