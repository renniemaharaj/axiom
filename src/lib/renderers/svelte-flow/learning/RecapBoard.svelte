<script lang="ts">
  import { ReviewSession } from './review-session.svelte';
  import Tabs from '../../../components/ui/Tabs.svelte';
  import { assessments } from '../../../workspace/learning/questions';
  import type { TopicGroup } from '../../../workspace/references/progression';
  import type { AssessmentPatch, AssessmentProgress } from '../../../workspace/learning/assessment';
  import Assessment from './Assessment.svelte';
  import RecapSummary from './RecapSummary.svelte';
  import './learning.css';

  const {
    group,
    title,
    session = new ReviewSession(),
    progress,
    save,
    onNavigate,
  }: {
    group: TopicGroup;
    title: string;
    session?: ReviewSession | undefined;
    progress: AssessmentProgress;
    save: (patch: AssessmentPatch) => void;
    onNavigate: (id: string) => void;
  } = $props();
  const bank = $derived(assessments[group.id]);
  const modes = [
    { id: 'recap', label: 'Recap' },
    { id: 'practice', label: 'Practice' },
    { id: 'test', label: 'Knowledge test' },
  ] as const;
</script>

{#if bank}
  <section class="learning-board" aria-label={title}>
    <Tabs label="Learning modes" options={modes} bind:selected={session.mode}>
      {#snippet children(mode)}
        {#if mode === 'recap'}
          <RecapSummary {group} notation={bank.notation} {onNavigate} />
        {:else}
          {#key mode}
            <Assessment
              questions={mode === 'practice' ? bank.practice : bank.test}
              practice={mode === 'practice'}
              {session}
              {progress}
              {save}
              {onNavigate}
            />
          {/key}
        {/if}
      {/snippet}
    </Tabs>
  </section>
{/if}
