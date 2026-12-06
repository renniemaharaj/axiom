<script lang="ts">
  import { ExternalLink } from 'lucide-svelte';
  import { getContext } from 'svelte';
  import IconButton from '../../components/IconButton.svelte';
  import type { GeometryProjection } from '../../engine/geometry/geometry';
  import { geometryVisible, type GeometryPresentation } from '../../engine/geometry/presentation';
  import { triangleReferenceFormulas } from '../../engine/geometry/triangle-summary';
  import { relationshipNames } from '../../engine/geometry/triangle-model';
  import GeometryNotation from './GeometryNotation.svelte';
  import { mathInteraction, type MathInteraction } from './mathInteraction';

  const {
    id,
    playing,
    geometry,
    presentation,
  }: {
    id: string;
    playing: boolean;
    geometry: GeometryProjection;
    presentation: GeometryPresentation;
  } = $props();
  const interaction = getContext<MathInteraction>(mathInteraction);
  const reference = $derived(
    geometryVisible(presentation, 'reference') ? triangleReferenceFormulas(geometry) : [],
  );
  const exploration = $derived(geometry.triangle?.settings.explore);
</script>

{#if reference.length || exploration}
  <details class="additional-measurements">
    <summary>{exploration ? relationshipNames[exploration] : 'Reference formulas'}</summary>
    {#if reference.length}
      <div class="reference-formulas">
        {#each reference as expression (expression.id)}
          <div><GeometryNotation {expression} role="detail" fit /></div>
        {/each}
      </div>
    {/if}
    {#if exploration}
      <div class="derivation reference-formulas" role="group" aria-label="Explored relationship">
        {#each geometry.derivation as equation (equation.id)}
          <div><GeometryNotation expression={equation} role="detail" fit /></div>
        {/each}
      </div>
      <IconButton
        icon={ExternalLink}
        size={14}
        label="Open explored relationship in expression tile"
        disabled={playing}
        onclick={() => interaction?.openTriangleRelationship(id)}
      />
    {/if}
  </details>
{/if}
