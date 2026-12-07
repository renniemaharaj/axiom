<script lang="ts">
  import GeometryFormula from '../renderers/svelte-flow/GeometryFormula.svelte';
  import type { GeometryFormulaAction } from '../workspace/geometry-formula';
  import { getStudio } from './studio.svelte';

  const { formulas } = getStudio();
  const panel = $derived(formulas.formulaPanel);
</script>

{#if panel}
  {@const { id, output: key, side } = panel.target}
  {@const unit = panel.output.measurement?.unit}
  <div class="library-section library-formula" bind:this={formulas.formulaSidebar}>
    {#key id + ':' + key + ':' + side}
      <GeometryFormula
        geometry={panel.geometry}
        output={panel.output}
        {side}
        onAction={(action: GeometryFormulaAction) =>
          formulas.applyGeometryFormula(id, key, side, action)}
        onCalculation={(text?: string) =>
          formulas.openGeometryCalculation(
            id,
            key,
            text !== undefined && unit ? { text, unit } : undefined,
          )}
        onClose={formulas.closeGeometryFormula}
      />
    {/key}
  </div>
{/if}
