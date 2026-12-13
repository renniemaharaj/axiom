<script lang="ts">
  import Button from '../../../components/ui/Button.svelte';
  import { parse } from '../../../engine/mathematics/expression';
  import { conceptById } from '../../../workspace/learning/concepts';
  import type { NotationEntry } from '../../../workspace/learning/notation';
  import ExpressionNotation from '../ExpressionNotation.svelte';

  const {
    entry,
    onNavigate,
  }: {
    entry: NotationEntry;
    onNavigate?: ((id: string) => void) | undefined;
  } = $props();

  function exampleTree(source: string) {
    if (/[∈≈≠]/.test(source) || entry.id === 'imaginary-unit') return undefined;
    try {
      return parse(source);
    } catch {
      return undefined;
    }
  }
</script>

<div class="learning-notation-details">
  <h4><span class="learning-symbol">{entry.symbol}</span> {entry.name}</h4>
  {#if entry.classification === 'axiom'}
    <span class="learning-meta">Axiom-specific notation</span>
  {/if}
  <p>{entry.explanation}</p>
  {#if entry.explanation !== entry.meaning}<p>{entry.meaning}</p>{/if}
  {#each entry.examples as source (source)}
    {@const expression = exampleTree(source)}
    {#if expression}
      <div role="math" aria-label={source}><ExpressionNotation {expression} /></div>
    {:else}
      <p class="learning-symbol">{source}</p>
    {/if}
  {/each}
  {#if onNavigate}
    <Button tone="secondary" onclick={() => onNavigate?.(entry.reference)}>Open reference</Button>
    {#if entry.related.length}
      <nav class="reference-related" aria-label="Related concepts">
        {#each entry.related as id (id)}
          <Button tone="text" onclick={() => onNavigate?.(id)}>{conceptById(id)?.title}</Button>
        {/each}
      </nav>
    {/if}
  {/if}
</div>
