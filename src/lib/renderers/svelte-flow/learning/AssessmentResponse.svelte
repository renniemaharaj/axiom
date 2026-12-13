<script lang="ts">
  import type { InputChange } from '../../../components/ui/callbacks';
  import Button from '../../../components/ui/Button.svelte';
  import Checkbox from '../../../components/ui/Checkbox.svelte';
  import ExpressionSource from '../../../components/ExpressionSource.svelte';
  import SelectFrame from '../../../components/ui/SelectFrame.svelte';
  import AssessmentManipulation from './AssessmentManipulation.svelte';
  import { format, parse } from '../../../engine/mathematics/expression';
  import type { Question, Response } from '../../../workspace/learning/assessment';
  import ExpressionNotation from '../ExpressionNotation.svelte';
  import LearningPoint from './LearningPoint.svelte';
  import AssessmentConstruction from './AssessmentConstruction.svelte';

  const {
    question,
    response,
    submitted,
    submit,
  }: {
    question: Question;
    response: Response;
    submitted: boolean;
    submit: () => void;
  } = $props();
  const starting = $derived(question.kind === 'manipulation' ? parse(question.initial) : undefined);
  const expression = $derived(response.expression ?? starting);
  const graph = $derived(question.kind === 'graph' ? parse(question.expression) : undefined);
  const id = $props.id();
</script>

{#if question.kind === 'choice' || question.kind === 'classification'}
  <div class="learning-choices" role="group" aria-label="Answer choices">
    {#each question.options as choice (choice)}
      {#if question.kind === 'choice'}
        <Button
          class="learning-choice"
          aria-pressed={response.picks.includes(choice)}
          disabled={submitted}
          onclick={() => (response.picks = [choice])}>{choice}</Button
        >
      {:else}
        <Checkbox
          checked={response.picks.includes(choice)}
          disabled={submitted}
          onchange={({ currentTarget }: InputChange) => {
            response.picks = currentTarget.checked
              ? [...response.picks, choice]
              : response.picks.filter((pick) => pick !== choice);
          }}>{choice}</Checkbox
        >
      {/if}
    {/each}
  </div>
{:else if question.kind === 'matching'}
  <div class="learning-match">
    {#each question.pairs as pair, index (pair.symbol)}
      <label class="learning-symbol" for={id + '-' + index}>{pair.symbol}</label>
      <SelectFrame>
        <select
          id={id + '-' + index}
          disabled={submitted}
          value={response.matches[pair.symbol] ?? ''}
          onchange={({ currentTarget }) => (response.matches[pair.symbol] = currentTarget.value)}
        >
          <option value="">Choose a meaning</option>
          {#each question.pairs.map(({ meaning }) => meaning).sort() as meaning (meaning)}
            <option value={meaning}>{meaning}</option>
          {/each}
        </select>
      </SelectFrame>
    {/each}
  </div>
{:else if question.kind === 'expression'}
  {#if submitted}
    {#if response.text}<p class="learning-symbol">{response.text}</p>{/if}
  {:else}
    <label for={id}>Your answer</label>
    <div class="expression-editor">
      <ExpressionSource
        {id}
        bind:value={response.text}
        onCommit={submit}
        onCancel={() => (response.text = '')}
      />
    </div>
  {/if}
{:else if question.kind === 'manipulation' && expression}
  {#if submitted}<div role="math" aria-label={format(expression)}>
      <ExpressionNotation {expression} />
    </div>
  {:else}<AssessmentManipulation {question} {response} />{/if}
{:else if question.kind === 'graph'}
  <LearningPoint bind:x={response.x} bind:y={response.y} {graph} disabled={submitted} />
{:else if question.kind === 'construction'}
  <AssessmentConstruction {response} disabled={submitted} />
{/if}
