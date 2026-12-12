<script lang="ts">
  import type { ButtonClick } from '../../components/ui/callbacks';
  import Button from '../../components/ui/Button.svelte';
  import type { Snippet } from 'svelte';
  import { parse } from '../../engine/mathematics/expression';
  import type { GeometryProjection } from '../../engine/geometry/geometry';
  import type { GeometryDiagram } from '../../engine/geometry/visualization';
  import type { FormulaSide } from '../../workspace/geometry-formula';
  import ExpressionNotation from './ExpressionNotation.svelte';

  const {
    diagram,
    geometry,
    playing,
    dimensionLabel,
    openFormula,
  }: {
    diagram: GeometryDiagram;
    geometry: GeometryProjection;
    playing: boolean;
    dimensionLabel: Snippet<[string, string[]?]>;
    openFormula: (key: string, side: FormulaSide, trigger: HTMLButtonElement) => void;
  } = $props();
</script>

{#each diagram.labels as marker (marker.id)}
  {@const field = geometry.definition.fields.find((entry) => entry.key === marker.key)}
  {#if field}
    <div
      class="label-anchor"
      style:left={(marker.x / diagram.scene.width) * 100 + '%'}
      style:top={(marker.y / diagram.scene.height) * 100 + '%'}
    >
      {@render dimensionLabel(marker.key, marker.aliases)}
    </div>
  {:else}
    {@const output = geometry.outputs.find((candidate) => candidate.definition.key === marker.key)}
    {#if output}
      <div
        class="label-anchor"
        style:left={(marker.x / diagram.scene.width) * 100 + '%'}
        style:top={(marker.y / diagram.scene.height) * 100 + '%'}
      >
        <Button
          class="derived-label"
          aria-label={output.definition.label + ' formula'}
          disabled={playing}
          onclick={(event: ButtonClick) =>
            openFormula(output.definition.key, 'formula', event.currentTarget)}
        >
          <ExpressionNotation expression={parse(output.definition.symbol)} role="symbol" />
        </Button>
      </div>
    {/if}
  {/if}
{/each}
