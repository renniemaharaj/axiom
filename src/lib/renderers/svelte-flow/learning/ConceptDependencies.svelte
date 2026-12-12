<script lang="ts">
  import LearningDisclosure from './LearningDisclosure.svelte';
  import { conceptById, type ConceptId } from '../../../workspace/learning/concepts';
  import ConceptList from './ConceptList.svelte';

  const {
    reference,
    onNavigate,
  }: {
    reference: string;
    onNavigate: (id: string) => void;
  } = $props();
  const concept = $derived(conceptById(reference));
</script>

{#if concept && (concept.requires?.length || concept.proofRequires?.length || concept.related?.length)}
  <LearningDisclosure title="Prerequisites and related concepts">
    {#if concept.requires?.length}
      {@render relationships('For understanding the concept', concept.requires)}
    {/if}
    {#if concept.proofRequires?.length}
      {@render relationships('Additional background for the proof', concept.proofRequires)}
    {/if}
    {#if concept.related?.length}
      {@render relationships('Related concepts', concept.related)}
    {/if}
  </LearningDisclosure>
{/if}

{#snippet relationships(label: string, ids: readonly ConceptId[])}
  <nav class="learning-dependencies" aria-label={label}>
    <h4>{label}</h4>
    <ConceptList {ids} {onNavigate} />
  </nav>
{/snippet}
