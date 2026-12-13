<script lang="ts">
  import LearningDisclosure from './LearningDisclosure.svelte';
  import LearningReferenceBlock from './LearningReferenceBlock.svelte';
  import type { TopicGroup } from '../../../workspace/references/progression';
  import ConceptList from './ConceptList.svelte';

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
  <p>
    Use Prepare to investigate the ideas behind the exercises. Practice is independent; the knowledge
    test records a separate result.
  </p>
  <h3>Key ideas</h3>
  <ConceptList ids={group.topics.map((topic) => topic.reference)} {onNavigate} />
  <LearningDisclosure title="Notation in this section">
    <LearningReferenceBlock block={{ kind: 'notation', ids: notation }} {onNavigate} />
  </LearningDisclosure>
</section>
