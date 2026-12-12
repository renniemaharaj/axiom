<script lang="ts">
  import { format } from '../../../engine/mathematics/expression';
  import { provideWorkpads, LessonWorkpad } from '../learning/lesson-workpad.svelte';
  import ConceptDependencies from '../learning/ConceptDependencies.svelte';
  import { useCanvasAccess } from '../canvas-access';
  import Tabs from '../../../components/ui/Tabs.svelte';
  import ReferenceBlockView from './ReferenceBlockView.svelte';
  import ReferenceExperiment from './ReferenceExperiment.svelte';
  import {
    referenceInteraction,
    type ReferenceInteraction,
    type ReferenceSection,
    type ReferenceSession,
  } from './interaction';
  import { getContext, tick } from 'svelte';
  import { ArrowLeft } from 'lucide-svelte';
  import Button from '../../../components/ui/Button.svelte';
  import StatusMessage from '../../../components/ui/StatusMessage.svelte';
  import type {
    ReferenceContext,
    ReferenceDefinition,
    ReferenceOptions,
  } from '../../../workspace/references/model';
  import { referenceById } from '../../../workspace/references/registry';

  const {
    definition,
    context,
    onOptions,
    session,
  }: {
    definition: ReferenceDefinition;
    context: ReferenceContext;
    session?: ReferenceSession | undefined;
    onOptions?: ((patch: ReferenceOptions) => void) | undefined;
  } = $props();

  const access = useCanvasAccess();
  const commands = getContext<ReferenceInteraction>(referenceInteraction);
  const sections = [
    { id: 'theory', label: 'Theory' },
    { id: 'demonstration', label: 'Demonstration' },
    { id: 'experiment', label: 'Experiment' },
  ] as const;
  const available = $derived(
    sections.filter(
      ({ id }) =>
        id === 'theory' ||
        (id === 'demonstration' && active.demonstration) ||
        (id === 'experiment' && (active.experiment || active.exploration)),
    ),
  );
  const local = $state<ReferenceSession>({ section: 'theory', completed: 0 });
  const viewState = $derived(session ?? local);
  let description = $state<HTMLParagraphElement>();
  let related = $state<string | undefined>();
  const active = $derived((related && referenceById(related)) || definition);
  const chart = $derived(active.id === 'multiplication-chart');
  const assessment = $derived(context.parent && active.applicability?.(context.parent));
  let relatedOptions = $state<Record<string, ReferenceOptions>>({});
  const options = $derived(relatedOptions[active.id] ?? (related ? {} : context.options));
  provideWorkpads((initial) => {
    const pads = (viewState.workpads ??= new Map<string, LessonWorkpad>());
    const key = `${active.id}:${viewState.section}:${format(initial)}`;
    const pad = pads.get(key) ?? new LessonWorkpad(initial);
    pads.set(key, pad);
    return pad;
  });
  function blocks(view: ReferenceSection) {
    if (assessment && assessment.state !== 'applies') return [];
    if (view === 'demonstration') return active.demonstration?.({ ...context, options }) ?? [];
    if (view === 'experiment') return active.exploration?.({ ...context, options }) ?? [];
    return active.content({ ...context, options });
  }

  async function navigate(id?: string) {
    const open = commands?.openFromContext ?? commands?.open;
    if (id && access.edit && open) {
      await open(id);
      return;
    }
    viewState.section = 'theory';
    viewState.completed = 0;
    related = id;
    await tick();
    description?.focus();
  }

  function changeOptions(patch: ReferenceOptions) {
    if (related || !onOptions)
      relatedOptions = { ...relatedOptions, [active.id]: { ...options, ...patch } };
    else onOptions(patch);
  }
</script>

<div
  class="reference-content nodrag nopan nowheel"
  tabindex="-1"
  class:learning-lesson={!!active.exploration}
  class:chart
  class:show-array={chart && options.array === true}
>
  {#if related}
    <Button onclick={() => navigate()}><ArrowLeft size={14} /> {definition.title}</Button>
    <h3>{active.title}</h3>
  {/if}
  {#if available.length > 1}
    <Tabs label="Reference exploration" options={available} bind:selected={viewState.section}>
      {#snippet children(view: ReferenceSection)}{@render content(view)}{/snippet}
    </Tabs>
  {:else}
    {@render content('theory')}
  {/if}
</div>

{#snippet content(view: ReferenceSection)}
  {#if related || (view === 'theory' && !active.experiment && !chart)}
    <p class="reference-description" tabindex="-1" bind:this={description}>{active.description}</p>
  {/if}
  {#if assessment?.reason}
    <StatusMessage
      message={assessment.reason}
      kind={assessment.state === 'unavailable' ? 'unverified' : 'neutral'}
    />
  {/if}
  {#if view === 'experiment' && active.experiment}
    <ReferenceExperiment
      experiment={active.experiment}
      parent={context.parent}
      bind:completed={viewState.completed}
    />
  {:else}
    {#each blocks(view) as block, index (`${index}:${block.kind}`)}
      <ReferenceBlockView
        {block}
        {options}
        referenceId={active.id}
        {changeOptions}
        onNavigate={navigate}
      />
    {/each}
    {#if view === 'theory'}
      <ConceptDependencies reference={active.id} onNavigate={navigate} />
    {/if}
  {/if}
{/snippet}
