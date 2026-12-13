<script lang="ts">
  import type { Illustration } from '../../../workspace/references/model';
  import { format } from '../../../engine/mathematics/expression';
  import ExpressionNotation from '../ExpressionNotation.svelte';
  import ReferenceDiagram from '../references/ReferenceDiagram.svelte';
  import ReferenceTable from '../references/ReferenceTable.svelte';
  import LearningFormula from './LearningFormula.svelte';
  const { block, onNavigate }: { block: Illustration; onNavigate: (id: string) => void } = $props();
</script>

{#if block.kind === 'diagram'}<ReferenceDiagram scene={block.scene} label={block.label} />
{:else if block.kind === 'table'}<ReferenceTable {block} />
{:else}
  <div class="reference-formula" class:selected-product={block.label === 'Selected product'}>
    {#if block.label}<span>{block.label}</span>{/if}
    {#if block.contextual}<LearningFormula expression={block.expression} {onNavigate} />{:else}<div
        role="math"
        aria-label={format(block.expression)}
      >
        <ExpressionNotation expression={block.expression} />
      </div>{/if}
  </div>
{/if}
