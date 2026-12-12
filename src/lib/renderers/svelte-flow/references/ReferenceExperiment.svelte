<script lang="ts">
  import { getContext, untrack } from 'svelte';
  import { Check, Info, RotateCcw } from 'lucide-svelte';
  import Progress from '../../../components/ui/Progress.svelte';
  import Button from '../../../components/ui/Button.svelte';
  import StatusMessage from '../../../components/ui/StatusMessage.svelte';
  import type { VisualItem } from '../../../workspace/project';
  import { meetsLineObjective } from '../../../workspace/references/experiment';
  import type { ReferenceExperiment } from '../../../workspace/references/model';
  import { numberLineState } from '../../../engine/spatial/number-line';
  import { referenceInteraction, type ReferenceInteraction } from './interaction';

  let {
    experiment,
    parent,
    completed = $bindable(0),
  }: {
    experiment: ReferenceExperiment;
    parent?: VisualItem | undefined;
    completed?: number;
  } = $props();
  const commands = getContext<ReferenceInteraction>(referenceInteraction);
  const owner = Symbol('reference experiment');
  const line = $derived(
    parent?.item.kind === 'spatial' && parent.item.spec.kind === 'number-line' ? parent.item : undefined,
  );
  const current = $derived(experiment.objectives[completed]);
  let seen = untrack(() => commands?.lineEvent);
  let observed: number | undefined;

  $effect(() => {
    const event = commands?.lineEvent;
    const position = line && numberLineState(line.spec.parameters).position;
    if (!line || line.spec.expressionId || position === undefined) return;
    const previous = seen;
    const changed = observed !== undefined && position !== observed;
    observed = position;
    seen = event;
    const action = previous !== event && event?.id === line.id ? event.action : undefined;
    const objective = experiment.objectives[untrack(() => completed)];
    if ((changed || action) && objective && meetsLineObjective(objective, position, action)) completed++;
  });

  $effect(() => {
    commands?.highlightLine?.(owner, line?.id, current?.control ?? current?.action);
    return () => commands?.highlightLine?.(owner);
  });

  function reset() {
    if (line) commands?.moveLine?.(line.id, 'reset');
    completed = 0;
  }
</script>

{#if line && !line.spec.expressionId && commands?.moveLine}
  <div class="experiment-heading">
    <h4>{experiment.title ?? 'Explore the number line'}</h4>
    <span>{completed} of {experiment.objectives.length}</span>
  </div>
  <Progress label="Completed objectives" value={completed} max={experiment.objectives.length} />
  <ol class="experiment-objectives">
    {#each experiment.objectives.slice(0, completed + 1) as objective, index (index)}
      <li aria-current={index === completed ? 'step' : undefined} class:complete={index < completed}>
        <span class="objective-index">
          {#if index < completed}<Check size={12} aria-label="Completed" />{:else}{index + 1}{/if}
        </span>
        <span>{objective.prompt}</span>
      </li>
    {/each}
  </ol>
  <div aria-live="polite">
    {#if !current}<StatusMessage kind="valid" message="Experiment complete." />{/if}
    {#if completed}
      <p class="experiment-observation">
        <Info size={15} />
        {experiment.objectives[completed - 1]?.observation}
      </p>
    {:else if current}
      <p class="experiment-observation">
        <Info size={15} /> Use the linked Number line to work through the objectives.
      </p>
    {/if}
  </div>
  <Button class="compact-action" onclick={reset}><RotateCcw size={13} /> Reset experiment</Button>
{:else}
  <StatusMessage
    message={line
      ? 'Unbind the expression from this Number line to move its position.'
      : 'Open this reference with a Number line to run the experiment.'}
  />
{/if}
