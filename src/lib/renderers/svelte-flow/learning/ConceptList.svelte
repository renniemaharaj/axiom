<script lang="ts">
  import { ChevronRight } from 'lucide-svelte';
  import Button from '../../../components/ui/Button.svelte';
  import { concepts, type ConceptId } from '../../../workspace/learning/concepts';

  const {
    ids,
    onNavigate,
  }: {
    ids: readonly ConceptId[];
    onNavigate: (id: string) => void;
  } = $props();
</script>

<ul class="learning-ideas">
  {#each ids as id (id)}
    {@const concept = concepts[id]}
    <li>
      <Button aria-label={concept.title} onclick={() => onNavigate(id)}>
        <span><strong>{concept.title}</strong><small>{concept.summary}</small></span>
        <ChevronRight size={14} />
      </Button>
    </li>
  {/each}
</ul>
