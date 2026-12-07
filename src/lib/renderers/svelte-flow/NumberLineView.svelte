<script lang="ts">
  import { getContext } from 'svelte';
  import { Tween } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import { LocateFixed } from 'lucide-svelte';
  import Button from '../../components/ui/Button.svelte';
  import SegmentedControl from '../../components/ui/SegmentedControl.svelte';
  import type { InputChange } from '../../components/ui/callbacks';
  import Input from '../../components/ui/Input.svelte';
  import { motion } from '../../components/ui/motion';
  import {
    axisInset,
    lineWidth,
    numberLineScene,
    roundPosition,
    numberLineState,
  } from '../../engine/spatial/number-line';
  import type { Scene } from '../../engine/scene/model';
  import type { SpatialItem } from '../../workspace/project';
  import NumberLineResults from './NumberLineResults.svelte';
  import SvgScene from './SvgScene.svelte';
  import { useCanvasAccess } from './canvas-access';
  import { referenceInteraction, type ReferenceInteraction } from './references/interaction';

  const { item, scene }: { item: SpatialItem; scene: Scene } = $props();
  const commands = getContext<ReferenceInteraction>(referenceInteraction);
  const access = useCanvasAccess();
  const line = $derived(numberLineState(item.spec.parameters));
  const bound = $derived(!!item.spec.expressionId);
  const editable = $derived(access.edit && !!commands && !bound);
  const hint = $derived(commands?.lineHint?.id === item.id ? commands.lineHint.control : undefined);
  let dragPosition = $state<number>();
  let comparison = $state<number>();
  const tween = Tween.of(() => line.position, {
    duration: () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : motion.normal),
    easing: cubicOut,
  });
  const displayed = $derived(
    bound
      ? scene
      : numberLineScene({
          ...line,
          position: dragPosition ?? tween.current,
          comparison: comparison ?? line.comparison,
        }),
  );
  const modeOptions = [
    { value: 'discrete', label: 'Discrete' },
    { value: 'continuous', label: 'Continuous' },
  ] as const;
  const marker = $derived(scene.elements.find((element) => element.id === 'position-value'));
  const position = $derived(
    bound && marker?.kind === 'text'
      ? Number(marker.text.replace(/[←→]/g, '').trim())
      : (dragPosition ?? line.position),
  );
  function move(action: 'increment' | 'decrement' | 'origin' | 'drag' | 'compare', value?: number) {
    commands?.moveLine?.(item.id, action, value);
    dragPosition = undefined;
    comparison = undefined;
  }
</script>

<div class="number-line-tile nodrag nopan" data-number-line={item.id}>
  <div class="number-line-toolbar">
    {#if editable}
      <SegmentedControl
        label="Number line mode"
        options={modeOptions}
        value={line.discrete ? 'discrete' : 'continuous'}
        onSelect={(value: 'discrete' | 'continuous') =>
          commands?.setLineMode?.(item.id, value === 'discrete')}
      />
    {/if}
    <span>Position <strong>{position}</strong></span>
  </div>
  <div class="number-line-plot">
    <SvgScene scene={displayed} fit />
    {#if editable}
      <Input
        class="number-line-drag"
        aria-label="Drag position marker"
        type="range"
        min={line.minimum}
        max={line.maximum}
        step={line.discrete ? 1 : 'any'}
        value={position}
        style={`left: ${(axisInset / lineWidth) * 100}%`}
        data-guided={hint === 'drag' || undefined}
        oninput={(event: InputChange) =>
          (dragPosition = roundPosition(event.currentTarget.valueAsNumber))}
        onchange={(event: InputChange) => move('drag', event.currentTarget.valueAsNumber)}
      />
    {/if}
  </div>
  {#if editable}
    <div class="number-line-controls">
      <Button
        class="compact-action"
        aria-label="Move by minus one"
        data-guided={hint === 'decrement' || undefined}
        onclick={() => move('decrement')}>− 1</Button
      >
      <Button
        class="compact-action"
        aria-label="Set position to zero"
        data-guided={hint === 'origin' || undefined}
        onclick={() => move('origin')}><LocateFixed size={14} /> Origin</Button
      >
      <Button
        class="compact-action"
        aria-label="Move by plus one"
        data-guided={hint === 'increment' || undefined}
        onclick={() => move('increment')}>+ 1</Button
      >
    </div>
    {#if line.comparison !== undefined}
      <label class="number-line-comparison">
        Compare with
        <Input
          aria-label="Comparison marker"
          type="range"
          min={line.minimum}
          max={line.maximum}
          step={line.discrete ? 1 : 'any'}
          value={comparison ?? line.comparison ?? 0}
          oninput={(event: InputChange) =>
            (comparison = roundPosition(event.currentTarget.valueAsNumber))}
          onchange={(event: InputChange) => move('compare', event.currentTarget.valueAsNumber)}
        />
      </label>
    {/if}
  {/if}
  <NumberLineResults {position} />
  {#if (comparison ?? line.comparison) !== undefined}
    {@const compare = comparison ?? line.comparison ?? 0}
    <p class="number-line-order">
      {position}
      {position === compare ? '=' : position < compare ? '<' : '>'}
      {compare}
    </p>
  {/if}
</div>
