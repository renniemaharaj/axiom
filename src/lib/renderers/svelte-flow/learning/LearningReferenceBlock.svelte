<script lang="ts">
  import LearningDisclosure from './LearningDisclosure.svelte';
  import type { ReferenceBlock } from '../../../workspace/references/model';
  import { notationById } from '../../../workspace/learning/notation';
  import NotationLink from './NotationLink.svelte';
  import LessonExpression from './LessonExpression.svelte';
  import LearningPoint from './LearningPoint.svelte';
  import PrimeSieve from './PrimeSieve.svelte';
  import './learning.css';

  const {
    block,
    onNavigate,
  }: {
    block: ReferenceBlock;
    onNavigate: (id: string) => void;
  } = $props();
</script>

{#if block.kind === 'notation'}
  <div class="learning-notation-list">
    {#each block.ids as id (id)}
      {@const entry = notationById(id)}
      {#if entry}<NotationLink {entry} {onNavigate} showName />{/if}
    {/each}
  </div>
{:else if block.kind === 'workpad'}
  <LessonExpression initial={block.expression} />
{:else if block.kind === 'sieve'}
  <PrimeSieve />
{:else if block.kind === 'complex-plane'}
  <LearningPoint complex />
{:else if block.kind === 'proof'}
  <LearningDisclosure title="Formal proof">
    <p>{block.note}</p>
    <ol>
      {#each block.steps as step (step)}<li>{step}</li>{/each}
    </ol>
  </LearningDisclosure>
{/if}
