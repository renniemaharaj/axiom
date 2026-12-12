<script lang="ts">
  import { BookOpen } from 'lucide-svelte';
  import IconButton from '../components/IconButton.svelte';
  import type { ReferenceOptions } from '../workspace/references/model';
  import { referenceById } from '../workspace/references/registry';
  import {
    blankResponse,
    updateAssessment,
    type AssessmentProgress,
    type AssessmentPatch,
  } from '../workspace/learning/assessment';
  import RecapBoard from '../renderers/svelte-flow/learning/RecapBoard.svelte';
  import { recapGroup } from '../workspace/learning/recaps';
  import TileHeader from '../renderers/svelte-flow/TileHeader.svelte';
  import TileSurface from '../renderers/svelte-flow/TileSurface.svelte';
  import ReferenceContent from '../renderers/svelte-flow/references/ReferenceContent.svelte';
  import '../renderers/svelte-flow/references/references.css';

  const foundations = referenceById('number-systems');
  const chart = referenceById('multiplication-chart');
  let chartOptions = $state<ReferenceOptions>({ row: 6, column: 5 });
  const proof = referenceById('pythagoras-proof');
  let visible = $state(true);
  const review = recapGroup('recap-language');
  const notation = referenceById('notation');
  let learningProgress = $state<AssessmentProgress>({
    'test-minus': { correct: true, response: { ...blankResponse(), picks: ['Only the outer minus'] } },
    'test-approx': { correct: false, response: { ...blankResponse(), picks: ['='] } },
  });
  let linked = $state<string>();
  const linkedReference = $derived(linked ? referenceById(linked) : undefined);
  let options = $state<ReferenceOptions>({});
</script>

<IconButton
  icon={BookOpen}
  label={visible ? 'Hide help space' : 'Show help space'}
  active={visible}
  pressed={visible}
  onclick={() => (visible = !visible)}
/>
{#if proof && visible}
  <TileSurface id="showcase-proof" kind="help" width={360} selected={false} experimental={false}>
    <TileHeader title={proof.title}>
      {#snippet icon()}<BookOpen size={15} />{/snippet}
    </TileHeader>
    <ReferenceContent
      definition={proof}
      context={{ options }}
      onOptions={(patch: ReferenceOptions) => {
        options = { ...options, ...patch };
      }}
    />
  </TileSurface>
{/if}

{#if foundations && visible}
  <TileSurface id="showcase-foundations" kind="reference" width={354} selected experimental={false}>
    <TileHeader title={foundations.title}>
      {#snippet icon()}<BookOpen size={15} />{/snippet}
    </TileHeader>
    <ReferenceContent definition={foundations} context={{ options: {} }} />
  </TileSurface>
{/if}

{#if chart && visible}
  <TileSurface id="showcase-chart" kind="reference" width={420} selected={false} experimental={false}>
    <TileHeader title={chart.title}>
      {#snippet icon()}<BookOpen size={15} />{/snippet}
    </TileHeader>
    <ReferenceContent
      definition={chart}
      context={{ options: chartOptions }}
      onOptions={(patch: ReferenceOptions) => (chartOptions = { ...chartOptions, ...patch })}
    />
  </TileSurface>
{/if}

{#if notation && visible}
  <TileSurface id="showcase-notation" kind="reference" width={420} selected={false} experimental={false}>
    <TileHeader title={notation.title}>
      {#snippet icon()}<BookOpen size={15} />{/snippet}
    </TileHeader>
    <ReferenceContent definition={notation} context={{ options: {} }} />
  </TileSurface>
{/if}

{#if review && visible}
  <TileSurface id="showcase-recap" kind="reference" width={440} selected={false} experimental={false}>
    <TileHeader title="Mathematical language — Section review"
      >{#snippet icon()}<BookOpen size={15} />{/snippet}</TileHeader
    >
    <div class="reference-content">
      <RecapBoard
        group={review}
        title="Mathematical language — Recap & knowledge test"
        progress={learningProgress}
        save={(patch: AssessmentPatch) => (learningProgress = updateAssessment(learningProgress, patch))}
        onNavigate={(id: string) => (linked = id)}
      />
    </div>
  </TileSurface>
  {#if linkedReference}
    <ReferenceContent definition={linkedReference} context={{ options: {} }} />
  {/if}
{/if}
