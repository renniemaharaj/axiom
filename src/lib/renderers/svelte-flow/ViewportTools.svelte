<script lang="ts">
  import { untrack } from 'svelte';
  import { useStore, useSvelteFlow, useViewport } from '@xyflow/svelte';
  import { Minus, Plus, Maximize, MousePointer2, Hand } from 'lucide-svelte';

  import type { PlaybackFocus } from '../../workspace/timeline';
  import { frameCollection } from './frame-collection';
  import IconButton from '../../components/IconButton.svelte';
  import ActionGroup from '../../components/ui/ActionGroup.svelte';
  import { motion } from '../../components/ui/motion';

  const {
    pan,
    setPan,
    fitRequest,
    centerRequest,
    playbackFocus,
  }: {
    pan: boolean;
    setPan: (value: boolean) => void;
    fitRequest: number;
    centerRequest?: { x: number; y: number; request: number; preserveZoom?: boolean } | undefined;
    playbackFocus?: PlaybackFocus | undefined;
  } = $props();
  const flow = useSvelteFlow();
  const viewport = useViewport();
  const store = useStore();

  let fitted = false;
  let tools: HTMLDivElement;

  function fitWorkspace(duration: number) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) duration = 0;
    const cards = tools?.closest('.svelte-flow')?.querySelectorAll('.help-card');
    if (!cards?.length) return flow.fitView({ duration, padding: 0.14, maxZoom: 1.04 });

    const objects = flow.getNodesBounds(store.nodes);
    let left = objects.x;
    let top = objects.y;
    let right = objects.x + objects.width;
    let bottom = objects.y + objects.height;
    for (const card of cards) {
      const box = card.getBoundingClientRect();
      const start = flow.screenToFlowPosition({ x: box.left, y: box.top });
      const end = flow.screenToFlowPosition({ x: box.right, y: box.bottom });
      left = Math.min(left, start.x);
      top = Math.min(top, start.y);
      right = Math.max(right, end.x);
      bottom = Math.max(bottom, end.y);
    }

    return flow.fitBounds(
      { x: left, y: top, width: right - left, height: bottom - top },
      { duration, padding: 0.12 },
    );
  }
  $effect(() => {
    if (!fitted && store.nodes.length && store.nodesInitialized && store.width && store.height) {
      fitted = true;
      untrack(() => void flow.fitView({ padding: 0.14, maxZoom: 1.04 }));
    }
  });

  $effect(() => {
    const focus = playbackFocus;
    if (focus) untrack(() => frameCollection(focus, flow, store));
  });

  $effect(() => {
    if (fitRequest) untrack(() => void fitWorkspace(motion.normal));
  });

  $effect(() => {
    if (centerRequest) {
      const { x, y, preserveZoom } = centerRequest;
      untrack(
        () =>
          void flow.setCenter(x, y, {
            duration: 250,
            zoom: preserveZoom ? flow.getZoom() : Math.max(0.7, flow.getZoom()),
          }),
      );
    }
  });
</script>

<div bind:this={tools} class="viewport-tools" aria-label="Canvas tools">
  <ActionGroup class="tool-segment" label="Canvas interaction mode">
    <IconButton
      icon={MousePointer2}
      size={16}
      label="Select objects"
      pressed={!pan}
      active={!pan}
      onclick={() => setPan(false)}
    />
    <IconButton
      icon={Hand}
      size={16}
      label="Pan canvas"
      pressed={pan}
      active={pan}
      onclick={() => setPan(true)}
    />
  </ActionGroup>
  <ActionGroup class="tool-segment" label="Canvas zoom">
    <IconButton
      icon={Minus}
      size={16}
      label="Zoom out"
      onclick={() => flow.zoomOut({ duration: 160 })}
    />
    <span class="zoom-level" aria-label="Zoom level">{Math.round(viewport.current.zoom * 100)}%</span>
    <IconButton icon={Plus} size={16} label="Zoom in" onclick={() => flow.zoomIn({ duration: 160 })} />
    <IconButton
      icon={Maximize}
      size={15}
      label="Fit all objects"
      onclick={() => fitWorkspace(motion.normal)}
    />
  </ActionGroup>
</div>
