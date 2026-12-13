<script lang="ts">
  import { ChevronDown, ChevronRight } from 'lucide-svelte';
  import Button from '../../../components/ui/Button.svelte';
  import type { ReferenceBlock, ReferenceOptions } from '../../../workspace/references/model';
  import ReferenceNumbers from '../references/ReferenceNumbers.svelte';
  import ReferenceBlockView from '../references/ReferenceBlockView.svelte';

  const {
    block,
    options,
    changeOptions,
    referenceId,
    onNavigate,
  }: {
    block: Extract<ReferenceBlock, { kind: 'prediction' }>;
    options: ReferenceOptions;
    changeOptions: (patch: ReferenceOptions) => void;
    referenceId: string;
    onNavigate: (id: string) => void;
  } = $props();
  const resultId = $props.id();
  const expanded = $derived(options[block.revealKey] === true);
</script>

<section class="prediction" aria-label="Predict and compare">
  <h4>Predict and compare</h4>
  <p>{block.prompt}</p>
  <div class="prediction-controls">
    <ReferenceNumbers fields={[block.field]} {options} onOptions={changeOptions} />
    <Button
      tone="secondary"
      aria-expanded={expanded}
      aria-controls={resultId}
      onclick={() => changeOptions({ [block.revealKey]: !expanded })}
    >
      {#if expanded}<ChevronDown size={16} />Hide the comparison{:else}<ChevronRight size={16} />Show the
        comparison{/if}
    </Button>
  </div>
  <div id={resultId} hidden={!expanded} class="comparison">
    {#each block.result as item, index (`${index}:${item.kind}`)}
      <ReferenceBlockView block={item} {options} {changeOptions} {referenceId} {onNavigate} />
    {/each}
  </div>
</section>

<style>
  .prediction {
    display: grid;
    gap: var(--space-10);
    padding: var(--space-12);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--panel);
    max-inline-size: var(--reading-measure, 100%);
  }
  .prediction-controls {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-8) var(--space-16);
    align-items: end;
  }
  .comparison:not([hidden]) {
    display: grid;
    gap: var(--space-8);
    border-block-start: 1px solid var(--border);
    padding-block-start: var(--space-10);
  }
</style>
