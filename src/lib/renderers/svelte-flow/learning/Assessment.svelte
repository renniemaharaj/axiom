<script lang="ts">
  import { provideWorkpads } from './lesson-workpad.svelte';
  import type { ReviewSession } from './review-session.svelte';
  import LearningDisclosure from './LearningDisclosure.svelte';
  import { ArrowLeft, ArrowRight } from 'lucide-svelte';
  import { tick, untrack } from 'svelte';
  import { required } from '../../../invariant';
  import Button from '../../../components/ui/Button.svelte';
  import Progress from '../../../components/ui/Progress.svelte';
  import StatusMessage from '../../../components/ui/StatusMessage.svelte';
  import {
    gradeQuestion,
    type AssessmentPatch,
    type AssessmentProgress,
    type Question,
  } from '../../../workspace/learning/assessment';
  import { conceptById } from '../../../workspace/learning/concepts';
  import AssessmentResponse from './AssessmentResponse.svelte';
  import IllustrationView from './IllustrationView.svelte';
  import AssessmentReview from './AssessmentReview.svelte';

  const {
    session,
    questions,
    practice = false,
    progress,
    save,
    onNavigate,
  }: {
    session: ReviewSession;
    questions: readonly Question[];
    practice?: boolean;
    progress: AssessmentProgress;
    save: (patch: AssessmentPatch) => void;
    onNavigate: (id: string) => void;
  } = $props();

  const gradeKey = (question: Question) => (practice ? 'practice-' : 'test-') + question.id;
  const answered = $derived(
    questions.filter((question) => progress[gradeKey(question)] !== undefined).length,
  );
  const attempt = untrack(() =>
    session.attempt(
      practice ? 'practice' : 'test',
      questions,
      questions.findIndex((q) => !progress[gradeKey(q)]),
    ),
  );
  provideWorkpads((initial) => attempt.workpad(current.id, initial));
  let heading = $state<HTMLElement>();
  let nextButton = $state<HTMLButtonElement>();
  let invalid = $state(false);
  const current = $derived(
    required(questions[attempt.index], 'An assessment requires at least one question.'),
  );
  const submission = $derived(progress[gradeKey(current)]);
  const response = $derived(
    submission?.response ?? required(attempt.responses[current.id], 'Missing question draft.'),
  );
  const submitted = $derived(submission !== undefined);

  async function submit() {
    if (submitted) return;
    const grade = gradeQuestion(current, response);
    invalid = grade === undefined;
    if (grade !== undefined) {
      save({ [gradeKey(current)]: { correct: grade, response: $state.snapshot(response) } });
      await tick();
      nextButton?.focus();
    }
  }

  async function go(next: number) {
    attempt.review = next >= questions.length;
    if (!attempt.review) attempt.index = Math.max(0, next);
    invalid = false;
    await tick();
    heading?.focus();
  }

  function retry(all: boolean) {
    if (all) {
      save(Object.fromEntries(questions.map((question) => [gradeKey(question), null])));
      attempt.retry();
      void go(0);
    } else {
      save({ [gradeKey(current)]: null });
      attempt.retry(current.id);
      void go(attempt.index);
    }
  }
</script>

<section class="learning-assessment" aria-label={practice ? 'Practice' : 'Knowledge test'}>
  {#if !attempt.review}<span class="learning-meta"
      >Question {attempt.index + 1} of {questions.length}</span
    >{/if}
  <Progress label="Questions answered" value={answered} max={questions.length} />

  {#if attempt.review}
    <h4 tabindex="-1" bind:this={heading}>Results</h4>
    <AssessmentReview {questions} {progress} {gradeKey} {onNavigate} />
    <div class="learning-question-actions">
      <Button onclick={() => go(questions.length - 1)}>Review answers</Button>
      <Button tone="secondary" onclick={() => retry(true)}>Start again</Button>
    </div>
  {:else}
    <h4 tabindex="-1" bind:this={heading}>{current.prompt}</h4>
    {#key current.id}
      {#if current.illustration}<IllustrationView block={current.illustration} {onNavigate} />{/if}
      <AssessmentResponse question={current} {response} {submitted} {submit} />
      {#if practice && current.hint && !submitted}
        <LearningDisclosure title="Hint and reference">
          <p>{current.hint}</p>
          {#if current.furtherHint}
            <LearningDisclosure title="Next hint"><p>{current.furtherHint}</p></LearningDisclosure>
          {/if}
          <Button tone="text" onclick={() => onNavigate(current.concept)}
            >{conceptById(current.concept)?.title}</Button
          >
        </LearningDisclosure>
      {/if}
    {/key}
    {#if submitted}
      <StatusMessage
        kind={submission?.correct ? 'valid' : 'unverified'}
        message={(submission?.correct ? 'Correct. ' : 'Needs revision. ') + current.explanation}
      />
      <Button tone="text" onclick={() => onNavigate(current.concept)}
        >{conceptById(current.concept)?.title}</Button
      >
    {:else if invalid}
      <StatusMessage kind="unverified" message="Complete your answer using valid mathematical input." />
    {/if}

    <div class="learning-question-actions">
      <Button disabled={attempt.index <= 0} onclick={() => go(attempt.index - 1)}
        ><ArrowLeft size={14} /> Previous</Button
      >
      {#if submitted && practice}<Button onclick={() => retry(false)}>Try again</Button>{/if}
      {#if !submitted}<Button tone="primary" onclick={submit}>Check answer</Button>{/if}
      {#if submitted}
        <Button tone="primary" bind:element={nextButton} onclick={() => go(attempt.index + 1)}>
          {attempt.index >= questions.length - 1 ? 'Results' : 'Next'}
          <ArrowRight size={14} />
        </Button>
      {/if}
    </div>
  {/if}
</section>
