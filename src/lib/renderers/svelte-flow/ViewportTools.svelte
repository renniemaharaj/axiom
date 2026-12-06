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
    if (fitRequest)
      untrack(() => void flow.fitView({ duration: motion.normal, padding: 0.14, maxZoom: 1.04 }));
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

<div class="viewport-tools" aria-label="Canvas tools">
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
      onclick={() => flow.fitView({ duration: 200, padding: 0.14, maxZoom: 1.04 })}
    />
  </ActionGroup>
</div>
