<script lang="ts">
  import { ReviewSession } from './review-session.svelte';
  import { tick } from 'svelte';
  import Tabs from '../../../components/ui/Tabs.svelte';
  import { assessments } from '../../../workspace/learning/questions';
  import type { TopicGroup } from '../../../workspace/references/progression';
  import type { AssessmentPatch, AssessmentProgress } from '../../../workspace/learning/assessment';
  import Assessment from './Assessment.svelte';
  import RecapPreparation from './RecapPreparation.svelte';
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
    { id: 'prepare', label: 'Prepare' },
    { id: 'practice', label: 'Practice' },
    { id: 'test', label: 'Knowledge test' },
  ] as const;
  let board = $state<HTMLElement>();
  async function practise(id: string) {
    if (!bank) return;
    const index = bank.practice.findIndex((question) => question.id === id);
    if (index < 0) return;
    const attempt = session.attempt('practice', bank.practice, index);
    attempt.index = index;
    attempt.review = false;
    session.mode = 'practice';
    await tick();
    board?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus();
  }
</script>

{#if bank}
  <section bind:this={board} class="learning-board" aria-label={title}>
    <Tabs label="Learning modes" options={modes} bind:selected={session.mode}>
      {#snippet children(mode)}
        {#if mode === 'recap'}
          <RecapSummary {group} notation={bank.notation} {onNavigate} />
        {:else if mode === 'prepare'}
          <RecapPreparation group={group.id} {session} {onNavigate} {practise} />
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
