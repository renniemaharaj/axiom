<script lang="ts">
  import StatusMessage from '../../../components/ui/StatusMessage.svelte';
  import { studioPortal } from '../../../components/ui/behavior/studio-portal';
  import { format } from '../../../engine/mathematics/expression';
  import { getExpressionInteraction } from './expression-interaction.svelte';
  import ExpressionActionDetails from './ExpressionActionDetails.svelte';
  import ExpressionActions from './ExpressionActions.svelte';
  const interaction = getExpressionInteraction();

  const mode = $derived(interaction.overlay.mode);
  const anchor = $derived(interaction.overlay.anchor);
  const open = $derived(interaction.overlay.open);
  const error = $derived(interaction.overlay.error);
  const availableDrops = $derived(interaction.gestures.availableDrops);
  const pickup = $derived(interaction.gestures.pickup);
  const dragPoint = $derived(interaction.gestures.dragPoint);
  const selection = $derived(interaction.viewport.selection);
  const menuKeys = interaction.overlay.menuKeys;
</script>

{#if dragPoint && selection}
  <div
    class="math-drag-ghost"
    use:studioPortal
    style:left={dragPoint.x + 12 + 'px'}
    style:top={dragPoint.y + 12 + 'px'}
    aria-hidden="true"
  >
    <strong
      >{selection.node.kind === 'operation' && selection.node.op === '%'
        ? '%'
        : format(selection.node)}</strong
    >
    {#if availableDrops[0]}<span>{format(availableDrops[0].after)}</span>{/if}
  </div>
{/if}

{#if open}
  <div
    use:studioPortal
    bind:this={interaction.overlay.overlay}
    class="math-overlay nodrag nopan"
    class:compact-notation={mode === 'notation'}
    class:toolbar={mode === 'actions' && !pickup}
    style:visibility={anchor ? 'visible' : 'hidden'}
    style:left={(anchor?.x ?? 0) + 'px'}
    style:top={(anchor?.y ?? 0) + 'px'}
    role={mode === 'actions' ? 'toolbar' : 'group'}
    aria-label={mode === 'history' ? 'Solution history' : 'Mathematical actions'}
    onkeydown={menuKeys}
  >
    {#if mode === 'actions' && !pickup}
      <ExpressionActions />
    {:else}
      <ExpressionActionDetails />
    {/if}
    <StatusMessage message={error} kind="error" inline />
  </div>
{/if}
