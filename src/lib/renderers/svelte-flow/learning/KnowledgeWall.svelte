<script lang="ts">
  import { tick } from 'svelte';
  import type { Checkpoint } from '../../../workspace/learning/checkpoint';
  import { blankResponse, gradeQuestion } from '../../../workspace/learning/assessment';
  import { concepts } from '../../../workspace/learning/concepts';
  import type { ReferenceOptions } from '../../../workspace/references/model';
  import Button from '../../../components/ui/Button.svelte';
  import StatusMessage from '../../../components/ui/StatusMessage.svelte';
  import IllustrationView from './IllustrationView.svelte';
  const {
    block,
    options,
    changeOptions,
    onNavigate,
  }: {
    block: Checkpoint;
    options: ReferenceOptions;
    changeOptions: (p: ReferenceOptions) => void;
    onNavigate: (id: string) => void;
  } = $props();
  const variantKey = $derived(`wall-${block.id}-case`),
    pickKey = $derived(`wall-${block.id}-pick`);
  const index = $derived(Number(options[variantKey]) || 0);
  const current = $derived(block.cases[index] ?? block.cases[0]);
  const pick = $derived(current.options[Number(options[pickKey] ?? -1)]);
  const correct = $derived(
    pick !== undefined && gradeQuestion(current, { ...blankResponse(), picks: [pick] }),
  );
  let prompt = $state<HTMLElement>();
  async function retry() {
    changeOptions({ [variantKey]: (index + 1) % block.cases.length, [pickKey]: -1 });
    await tick();
    prompt?.focus();
  }
</script>

<section class="learning-assessment knowledge-wall" aria-label={'Knowledge gap wall: ' + block.title}>
  <span class="learning-meta">Knowledge gap wall · {block.title}</span>
  <h4 tabindex="-1" bind:this={prompt}>{current.prompt}</h4>
  {#if current.illustration}<IllustrationView block={current.illustration} {onNavigate} />{/if}
  <div class="learning-choices" role="group" aria-label="Check your understanding">
    {#each current.options as choice, i (choice)}<Button
        class="learning-choice"
        aria-pressed={choice === pick}
        onclick={() => changeOptions({ [pickKey]: i })}>{choice}</Button
      >{/each}
  </div>
  {#if pick !== undefined}
    <StatusMessage
      kind={correct ? 'valid' : 'unverified'}
      message={correct
        ? current.explanation
        : (current.feedback[pick] ?? 'Inspect the illustration again.')}
    />
    <div class="wall-actions">
      {#if !correct}<Button tone="text" onclick={() => onNavigate(current.concept)}
          >Revisit {concepts[current.concept].title}</Button
        >{/if}
      <Button tone="secondary" onclick={retry}>Try a related example</Button>
    </div>
  {/if}
</section>

<style>
  .knowledge-wall {
    padding: var(--space-12);
    border-inline-start: 2px solid var(--accent-stroke);
    background: var(--surface);
    border-radius: var(--radius-sm);
  }
  .wall-actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-8);
  }
</style>
