<script lang="ts">
  import LearningDisclosure from './LearningDisclosure.svelte';
  import { ArrowLeft, ArrowRight } from 'lucide-svelte';
  import { tick, untrack } from 'svelte';
  import { required } from '../../../invariant';
  import Button from '../../../components/ui/Button.svelte';
  import Progress from '../../../components/ui/Progress.svelte';
  import StatusMessage from '../../../components/ui/StatusMessage.svelte';
  import {
    blankResponse,
    gradeQuestion,
    type AssessmentPatch,
    type AssessmentProgress,
    type Question,
    type Response,
  } from '../../../workspace/learning/assessment';
  import { conceptById } from '../../../workspace/learning/concepts';
  import AssessmentResponse from './AssessmentResponse.svelte';
  import AssessmentReview from './AssessmentReview.svelte';

  const {
    questions,
    practice = false,
    progress,
    save,
    onNavigate,
  }: {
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
  let index = $state(
    untrack(() => questions.findIndex((question) => progress[gradeKey(question)] === undefined)),
  );
  let review = $state(untrack(() => index < 0));
  let responses = $state<Record<string, Response>>({});
  let heading = $state<HTMLElement>();
  let nextButton = $state<HTMLButtonElement>();
  let invalid = $state(false);
  const current = $derived(
    required(questions[Math.max(0, index)], 'An assessment requires at least one question.'),
  );
  const submission = $derived(progress[gradeKey(current)]);
  const response = $derived(submission?.response ?? responses[current.id] ?? blankResponse());
  const submitted = $derived(submission !== undefined);

  $effect(() => {
    const id = current.id;
    if (!untrack(() => responses[id])) responses[id] = blankResponse();
  });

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
    review = next >= questions.length;
    if (!review) index = Math.max(0, next);
    invalid = false;
    await tick();
    heading?.focus();
  }

  function retry(all: boolean) {
    if (all) {
      save(Object.fromEntries(questions.map((question) => [gradeKey(question), null])));
      responses = {};
      void go(0);
    } else {
      save({ [gradeKey(current)]: null });
      responses[current.id] = blankResponse();
      void go(index);
    }
  }
</script>

<section class="learning-assessment" aria-label={practice ? 'Practice' : 'Knowledge test'}>
  {#if !review}<span class="learning-meta">Question {Math.max(0, index) + 1} of {questions.length}</span
    >{/if}
  <Progress label="Questions answered" value={answered} max={questions.length} />

  {#if review}
    <h4 tabindex="-1" bind:this={heading}>Results</h4>
    <AssessmentReview {questions} {progress} {gradeKey} {onNavigate} />
    <div class="learning-question-actions">
      <Button onclick={() => go(questions.length - 1)}>Review answers</Button>
      <Button tone="primary" onclick={() => retry(true)}>Start again</Button>
    </div>
  {:else}
    <h4 tabindex="-1" bind:this={heading}>{current.prompt}</h4>
    {#key current.id}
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
      <Button disabled={index <= 0} onclick={() => go(index - 1)}
        ><ArrowLeft size={14} /> Previous</Button
      >
      {#if submitted && practice}<Button onclick={() => retry(false)}>Try again</Button>{/if}
      {#if !submitted}<Button tone="primary" onclick={submit}>Check answer</Button>{/if}
      {#if submitted}
        <Button tone="primary" bind:element={nextButton} onclick={() => go(index + 1)}>
          {index >= questions.length - 1 ? 'Results' : 'Next'}
          <ArrowRight size={14} />
        </Button>
      {/if}
    </div>
  {/if}
</section>
