<script lang="ts">
  import { untrack } from 'svelte';
  import { animationFrame } from '../../engine/animation/animation';
  import {
    arithmeticFrameScene,
    arithmeticViewport,
    planArithmeticTransition,
    type ArithmeticFrame,
  } from '../../engine/spatial/arithmetic';
  import type { Scene } from '../../engine/scene/model';
  import SvgScene from './SvgScene.svelte';

  import { useCanvasAccess } from './canvas-access';
  const access = useCanvasAccess();
  const { frame }: { frame: ArithmeticFrame } = $props();
  let width = $state(0);
  let height = $state(0);
  let rendered = $state.raw<Scene>();
  let previous: Scene | undefined;
  let previousPlayback = false;
  let animation: number;

  const layout = $derived(
    arithmeticFrameScene(frame, width && height ? { width, height } : arithmeticViewport),
  );

  $effect(() => () => cancelAnimationFrame(animation));

  $effect(() => {
    const next = layout;
    if (!access.visible()) {
      cancelAnimationFrame(animation);
      rendered = next;
      return;
    }
    const playback = frame.playback;
    if (next === previous && playback === previousPlayback) return;

    previous = next;
    previousPlayback = playback;
    cancelAnimationFrame(animation);
    const before = untrack(() => rendered);
    if (
      !before ||
      playback ||
      before.width !== next.width ||
      before.height !== next.height ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      rendered = next;
      return;
    }

    const plan = planArithmeticTransition(before, next);
    const start = performance.now();
    animation = requestAnimationFrame(function draw(now) {
      const progress = Math.min(1, (now - start) / 280);
      rendered = progress === 1 ? next : animationFrame(plan, progress);
      if (progress < 1) animation = requestAnimationFrame(draw);
    });
  });
</script>

<div class="arithmetic-view" bind:clientWidth={width} bind:clientHeight={height}>
  <SvgScene scene={rendered ?? layout} />
</div>
