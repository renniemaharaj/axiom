<script lang="ts">
  import { untrack } from 'svelte';
  import { getViewportForBounds, useStore, useSvelteFlow, useViewport } from '@xyflow/svelte';
  import { Minus, Plus, Maximize, MousePointer2, Hand } from 'lucide-svelte';

  import type { PlaybackFocus } from '../../workspace/timeline';
  import { minimumZoom } from './types';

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
    if (focus) untrack(() => frameCollection(focus));
  });

  function frameCollection(request: PlaybackFocus) {
    const snapshots = [...request.from, ...request.to];
    const { width, height } = store;
    if (!width || !height || !snapshots.length) {
      request.complete();
      return;
    }

    const left = Math.min(...snapshots.map(({ item }) => item.position.x));
    const top = Math.min(...snapshots.map(({ item }) => item.position.y));
    let right = left;
    let bottom = top;

    for (const { item, scene, verdict } of snapshots) {
      const measured = flow.getNode(item.id)?.measured;
      const graph = item.kind === 'spatial' && item.spec.kind === 'graph';
      const footer =
        (item.kind === 'spatial' && item.spec.expressionId) ||
        verdict?.status === 'invalid' ||
        verdict?.status === 'unverified';
      const cardWidth =
        item.dimensions?.width ??
        Math.max(
          graph ? 353 : 318,
          measured?.width ?? 0,
          scene.width + (item.kind === 'expression' ? 30 : 18),
        );
      const cardHeight =
        item.dimensions?.height ??
        Math.max(measured?.height ?? 0, 45 + Math.max(94, scene.height + 6) + (footer ? 32 : 0));
      right = Math.max(right, item.position.x + cardWidth);
      bottom = Math.max(bottom, item.position.y + cardHeight);
    }

    const current = flow.getViewport();
    const padding = 24;
    const visible =
      left * current.zoom + current.x >= padding &&
      right * current.zoom + current.x <= width - padding &&
      top * current.zoom + current.y >= padding &&
      bottom * current.zoom + current.y <= height - padding;
    if (visible) {
      request.complete();
      return;
    }

    const bounds = { x: left, y: top, width: right - left, height: bottom - top };
    const target = getViewportForBounds(
      bounds,
      width,
      height,
      minimumZoom,
      current.zoom,
      `${padding}px`,
    );
    const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260;
    void flow
      .setViewport(target, { duration, interpolate: 'linear' })
      .then(request.complete, request.complete);
  }

  $effect(() => {
    if (fitRequest) untrack(() => void flow.fitView({ duration: 220, padding: 0.14, maxZoom: 1.04 }));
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
  <div class="tool-segment">
    <button
      type="button"
      title="Select objects"
      aria-label="Select objects"
      aria-pressed={!pan}
      class:active={!pan}
      onclick={() => setPan(false)}><MousePointer2 size={16} /></button
    >
    <button
      type="button"
      title="Pan canvas"
      aria-label="Pan canvas"
      aria-pressed={pan}
      class:active={pan}
      onclick={() => setPan(true)}><Hand size={16} /></button
    >
  </div>
  <div class="tool-segment">
    <button
      type="button"
      title="Zoom out"
      aria-label="Zoom out"
      onclick={() => flow.zoomOut({ duration: 160 })}><Minus size={16} /></button
    >
    <span class="zoom-level" aria-label="Zoom level">{Math.round(viewport.current.zoom * 100)}%</span>
    <button
      type="button"
      title="Zoom in"
      aria-label="Zoom in"
      onclick={() => flow.zoomIn({ duration: 160 })}><Plus size={16} /></button
    >
    <button
      type="button"
      title="Fit all objects"
      aria-label="Fit all objects"
      onclick={() => flow.fitView({ duration: 200, padding: 0.14, maxZoom: 1.04 })}
      ><Maximize size={15} /></button
    >
  </div>
</div>
