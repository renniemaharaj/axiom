<script lang="ts">
  import type { TopicGroup } from '../../../workspace/references/progression';
  import { notationById } from '../../../workspace/learning/notation';
  import ConceptList from './ConceptList.svelte';
  import NotationLink from './NotationLink.svelte';

  const {
    group,
    notation,
    onNavigate,
  }: {
    group: TopicGroup;
    notation: readonly string[];
    onNavigate: (id: string) => void;
  } = $props();
</script>

<section class="learning-summary">
  <h3>Key ideas</h3>
  <ConceptList ids={group.topics.map((topic) => topic.reference)} {onNavigate} />
  <details class="learning-disclosure">
    <summary>Notation in this section</summary>
    <div class="learning-notation-list">
      {#each notation as id (id)}
        {@const entry = notationById(id)}
        {#if entry}<NotationLink {entry} {onNavigate} showName />{/if}
      {/each}
    </div>
  </details>
</section>
