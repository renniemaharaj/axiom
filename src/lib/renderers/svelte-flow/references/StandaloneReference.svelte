<script lang="ts">
  import { provideLessonInspector } from '../learning/lesson-inspector';
  import { getContext, untrack } from 'svelte';
  import type { ReferenceOptions } from '../../../workspace/references/model';
  import type { ReferenceItem } from '../../../workspace/project';
  import { referenceById } from '../../../workspace/references/registry';
  import StatusMessage from '../../../components/ui/StatusMessage.svelte';
  import {
    updateAssessment,
    type AssessmentPatch,
    type AssessmentProgress,
  } from '../../../workspace/learning/assessment';
  import { recapGroup } from '../../../workspace/learning/recaps';
  import { ReviewSession } from '../learning/review-session.svelte';
  import RecapBoard from '../learning/RecapBoard.svelte';
  import Button from '../../../components/ui/Button.svelte';
  import ReferenceContent from './ReferenceContent.svelte';
  import './references.css';
  import { referenceInteraction, type ReferenceInteraction } from './interaction';

  import { useCanvasAccess } from '../canvas-access';
  const access = useCanvasAccess();
  const { item }: { item: ReferenceItem } = $props();
  const commands = getContext<ReferenceInteraction>(referenceInteraction);
  const session = untrack(() => commands?.explore?.(item.id));
  if (session && commands?.openLessonEditor)
    provideLessonInspector({
      clear(pad) {
        if (session.activePad === pad) session.activePad = undefined;
      },
      open: (pad) => commands.openLessonEditor?.(item.id, pad),
    });
  const definition = $derived(referenceById(item.reference));
  const group = $derived(recapGroup(item.reference));
  const review = untrack(() =>
    group && session ? (session.review ??= new ReviewSession()) : undefined,
  );
  let reading = $state<string>();
  const related = $derived(reading ? referenceById(reading) : undefined);
  const open = commands?.openFromContext ?? commands?.open;

  function navigate(id: string) {
    if (access.edit && open) void open(id);
    else reading = id;
  }

  let localAssessment = $state<AssessmentProgress>();

  function saveAssessment(patch: AssessmentPatch) {
    if (access.edit && commands?.setAssessment) commands.setAssessment(item.id, patch);
    else localAssessment = updateAssessment(localAssessment ?? item.assessment ?? {}, patch);
  }

  const parent = $derived(item.parentId ? commands?.find(item.parentId) : undefined);
</script>

{#if group && definition}
  <div class="reference-content nodrag nopan nowheel" tabindex="-1">
    {#if related}
      <Button tone="text" onclick={() => (reading = undefined)}>Back to review</Button>
      <h3>{related.title}</h3>
      <ReferenceContent definition={related} context={{ options: {} }} />
    {:else}
      <RecapBoard
        {group}
        session={review}
        title={definition.title}
        progress={localAssessment ?? item.assessment ?? {}}
        save={saveAssessment}
        onNavigate={navigate}
      />
    {/if}
  </div>
{:else if definition}
  <ReferenceContent
    {definition}
    {session}
    context={{ parent, options: item.options ?? {} }}
    onOptions={access.edit
      ? (patch: ReferenceOptions) => commands?.setOptions(item.id, item.reference, patch)
      : undefined}
  />
{:else}
  <StatusMessage message="This reference is unavailable in this version of Axiom." />
{/if}
