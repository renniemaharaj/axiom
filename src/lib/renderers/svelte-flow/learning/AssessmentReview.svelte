<script lang="ts">
  import Button from '../../../components/ui/Button.svelte';
  import type { AssessmentProgress, Question } from '../../../workspace/learning/assessment';
  import { conceptById } from '../../../workspace/learning/concepts';

  const {
    questions,
    progress,
    gradeKey,
    onNavigate,
  }: {
    questions: readonly Question[];
    progress: AssessmentProgress;
    gradeKey: (question: Question) => string;
    onNavigate: (id: string) => void;
  } = $props();
  const correct = $derived(
    questions.filter((question) => progress[gradeKey(question)]?.correct === true).length,
  );
  const remaining = $derived(
    questions.filter((question) => progress[gradeKey(question)] === undefined).length,
  );
  const revise = $derived([
    ...new Set(
      questions
        .filter((question) => progress[gradeKey(question)]?.correct === false)
        .map(({ concept }) => concept),
    ),
  ]);
</script>

<p role="status">
  {correct} of {questions.length} correct.{#if remaining}
    {remaining} unanswered.{/if}
</p>
{#if revise.length}
  <h4>Recommended revision</h4>
  <nav class="reference-related" aria-label="Recommended revision">
    {#each revise as id (id)}
      <Button tone="text" onclick={() => onNavigate(id)}>{conceptById(id)?.title}</Button>
    {/each}
  </nav>
{/if}
