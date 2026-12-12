<script lang="ts">
  import IconButton from '../../components/IconButton.svelte';
  import Button from '../../components/ui/Button.svelte';
  import { ChevronLeft, ChevronRight, CircleHelp } from 'lucide-svelte';
  import MathHint from './MathHint.svelte';
  import SvgScene from './SvgScene.svelte';
  import ExpressionOverlay from './expression/ExpressionOverlay.svelte';
  import { provideExpressionInteraction } from './expression/expression-interaction.svelte';
  import type { ExpressionProps } from './expression/expression-types';
  import { useCanvasAccess } from './canvas-access';
  const access = useCanvasAccess();
  const props: ExpressionProps = $props();
  const interaction = provideExpressionInteraction(() => props);
  const hoverTarget = $derived(interaction.gestures.hoverTarget);
  const pointer = $derived(interaction.gestures.pointer);
  const animated = $derived(interaction.animation.animated);
  const derivation = $derived(interaction.history.derivation);
  const step = $derived(interaction.history.step);
  const path = $derived(interaction.history.path);
  const position = $derived(interaction.history.position);
  const focus = $derived(interaction.viewport.focus);
  const scene = $derived(interaction.viewport.scene);
  const highlighted = $derived(interaction.viewport.highlighted);
  const targets = $derived(interaction.gestures.targets);
  const targetQualities = $derived(interaction.gestures.targetQualities);
  const select = interaction.viewport.select;
  const navigate = interaction.viewport.navigate;
  const inspectFactor = interaction.gestures.inspectFactor;
  const startPointer = interaction.gestures.startPointer;
  const movePointer = interaction.gestures.movePointer;
  const endPointer = interaction.gestures.endPointer;
  const browse = interaction.history.browse;
  const showHistory = interaction.history.showHistory;
  const outside = interaction.overlay.outside;
  const item = $derived(interaction.props.item);
</script>

<svelte:window
  onpointerdown={outside}
  onpointermove={movePointer}
  onpointerup={(event: PointerEvent) => endPointer(event)}
  onpointercancel={(event: PointerEvent) => endPointer(event, true)}
/>
<div class="expression-workspace">
  <div
    class="expression-viewport nodrag nopan nowheel"
    class:dragging={pointer?.active}
    data-math-tile={item.id}
    data-math-step={step.id}
    bind:this={interaction.viewport.viewport}
    role="group"
    aria-label="Expression workspace"
    onpointerdown={access.edit ? startPointer : undefined}
    onpointerover={access.edit && access.help ? inspectFactor : undefined}
    onlostpointercapture={(event) => endPointer(event, true)}
  >
    <div class="notation" class:animating={!!animated}>
      <SvgScene
        {scene}
        selected={focus}
        selections={highlighted}
        {targets}
        {targetQualities}
        activeTarget={hoverTarget}
        onSymbol={access.edit ? select : undefined}
        onNavigate={access.edit ? navigate : undefined}
      />
      {#if animated}
        <div class="transition-layer">
          <SvgScene scene={animated} decorative />
          <MathHint tile={item.id} scene={animated} />
        </div>
      {/if}
    </div>
  </div>
  {#if derivation.steps.length > 1}
    <div class="solution-navigation nodrag nopan" role="group" aria-label="Solution steps">
      <IconButton
        compact
        size={14}
        icon={ChevronLeft}
        label="Previous solution step"
        disabled={position <= 0}
        onclick={() => browse(path[position - 1]?.id)}
      />
      <Button
        bind:element={interaction.overlay.dial}
        class="solution-counter"
        aria-label="Inspect solution history"
        title="Inspect solution history"
        onclick={showHistory}>{Math.max(1, position + 1)} / {path.length}</Button
      >
      <IconButton
        compact
        size={14}
        icon={ChevronRight}
        label="Next solution step"
        disabled={position < 0 || position >= path.length - 1}
        onclick={() => browse(path[position + 1]?.id)}
      />
      {#if step.conditions.some((line) => line.length)}
        <IconButton
          compact
          size={14}
          icon={CircleHelp}
          label="Inspect mathematical conditions"
          title={step.conditions.flat().join(', ')}
          onclick={showHistory}
        />
      {/if}
    </div>
  {/if}
</div>
<ExpressionOverlay />
