<script lang="ts">
  import Dialog from '../components/ui/Dialog.svelte';
  import Button from '../components/ui/Button.svelte';
  import StatusMessage from '../components/ui/StatusMessage.svelte';
  import ExpressionInspector from './ExpressionInspector.svelte';
  import GeometryProperties from './GeometryProperties.svelte';
  import GeometryFormulaPanel from './GeometryFormulaPanel.svelte';
  import { getStudio } from './studio.svelte';

  const studio = getStudio();
  const { layout, formulas, selection } = studio;
  const selected = $derived(selection.selectedMath);
  let open = $state(true);
  const trigger = document.activeElement;

  function close() {
    layout.editPanel = undefined;
    formulas.formulaTarget = undefined;
    if (trigger instanceof HTMLElement || trigger instanceof SVGElement) trigger.focus();
  }

  $effect(() => {
    if (!open || !selected || (layout.editPanel === 'formula' && !formulas.formulaPanel)) close();
  });
</script>

<Dialog title={selected?.name ?? 'Tile properties'} bind:open>
  {#if layout.editPanel === 'formula'}
    <GeometryFormulaPanel />
  {:else if selected && studio.presentation.selectedVisual?.geometry}
    <GeometryProperties {selected} />
  {:else if selected}
    <ExpressionInspector {selected} />
  {/if}
  <StatusMessage message={studio.document.notice} kind={studio.document.statusKind} />
  <Button onclick={() => (open = false)}>Done</Button>
</Dialog>
