<script lang="ts">
  import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from 'lucide-svelte';
  import { onDestroy } from 'svelte';
  import ActionGroup from '../../../components/ui/ActionGroup.svelte';
  import IconButton from '../../../components/IconButton.svelte';
  import type { ReferenceBlock } from '../../../workspace/references/model';
  import ReferenceDiagram from './ReferenceDiagram.svelte';

  import { useCanvasAccess } from '../canvas-access';
  const access = useCanvasAccess();
  const { block }: { block: Extract<ReferenceBlock, { kind: 'sequence' }> } = $props();
  let current = $state(0);
  let playing = $state(false);
  let frame: number | undefined;
  let started: number | undefined;
  const end = $derived(block.steps.length - 1);
  const driven = $derived(block.progress !== undefined);
  const progress = $derived(block.progress ?? current);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function pause() {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
    started = undefined;
    playing = false;
  }

  function tick(time: number) {
    if (started !== undefined) current = Math.min(end, current + (time - started) / 1250);
    started = time;
    if (current < end) frame = requestAnimationFrame(tick);
    else pause();
  }

  function play(replay = false) {
    pause();
    if (replay || current >= end) current = 0;
    playing = true;
    frame = requestAnimationFrame(tick);
  }

  function seek(value: number) {
    pause();
    current = Math.max(0, Math.min(end, value));
  }

  $effect(() => {
    if (driven || !access.visible()) pause();
  });

  onDestroy(pause);
</script>

<div class="reference-sequence">
  <ReferenceDiagram
    label={block.label}
    scene={block.frame(reduced.matches ? Math.floor(progress) : progress)}
  />
  <ActionGroup label="Demonstration playback">
    <IconButton
      icon={ChevronLeft}
      label="Previous proof step"
      disabled={driven || progress <= 0}
      onclick={() => seek(Math.ceil(progress) - 1)}
    />
    <IconButton
      icon={playing ? Pause : Play}
      label={playing ? 'Pause proof' : 'Play proof'}
      disabled={driven}
      onclick={() => (playing ? pause() : play())}
    />
    <IconButton icon={RotateCcw} label="Replay proof" disabled={driven} onclick={() => play(true)} />
    <IconButton
      icon={ChevronRight}
      label="Next proof step"
      disabled={driven || progress >= end}
      onclick={() => seek(Math.floor(progress) + 1)}
    />
    <span class="reference-step">{Math.floor(progress) + 1} / {end + 1}</span>
  </ActionGroup>
  <p aria-live="polite">{block.steps[Math.floor(progress)]}</p>
</div>
