<script lang="ts">
  import Button from '../../../components/ui/Button.svelte';
  import { Check, History } from 'lucide-svelte';
  import { format } from '../../../engine/mathematics/expression';
  import {
    branchColor,
    groupDerivationSteps,
    ownedSteps,
    stepLabel,
    stepText,
  } from '../../../workspace/derivations';
  import { getExpressionInteraction } from './expression-interaction.svelte';

  import { useCanvasAccess } from '../canvas-access';

  const access = useCanvasAccess();
  const interaction = getExpressionInteraction();
  const folded = $derived(interaction.history.folded);
  const derivation = $derived(interaction.history.derivation);
  const step = $derived(interaction.history.step);
  const branches = $derived(interaction.history.branches);
  const branch = $derived(interaction.history.branch);
  const browse = interaction.history.browse;
  const item = $derived(interaction.props.item);
  const session = interaction.session;
</script>

{#snippet historyStep(entry: typeof step, branchId: string)}
  <Button
    class={{ current: entry.id === step.id }}
    aria-current={entry.id === step.id ? 'step' : undefined}
    onclick={() => browse(entry.id, branchId, true)}
  >
    <History size={13} />
    <span><strong>{stepLabel(entry)}</strong><small>{stepText(entry)}</small></span>
    {#if entry.id === step.id}<Check size={14} />{/if}
  </Button>
  {#each branches.filter((child) => child.parent === branchId && child.fork === entry.id) as child (child.id)}
    {@render historyBranch(child)}
  {/each}
{/snippet}

{#snippet historyBranch(lane: typeof branch)}
  <section
    class="history-branch"
    class:active-branch={lane.id === branch.id}
    style:--branch-color={branchColor(lane.color)}
  >
    <header>
      <Button
        aria-label={'Toggle ' + lane.name + ' history'}
        aria-expanded={!folded[lane.id]}
        onclick={() => (folded[lane.id] = !folded[lane.id])}>{folded[lane.id] ? '▸' : '▾'}</Button
      >
      {#if access.edit}
        <input
          aria-label={'Rename ' + lane.name}
          value={lane.name}
          onchange={(event) => session.rename(item.id, lane.id, event.currentTarget.value)}
        />
      {:else}<span>{lane.name}</span>{/if}
    </header>
    {#if !folded[lane.id]}
      {#each groupDerivationSteps(ownedSteps(derivation, lane), (entry) => entry.group) as group (group.id)}
        {#if group.label}
          <details open>
            <summary>{group.label} · {group.steps.length} steps</summary>
            {#each group.steps as entry (entry.id)}{@render historyStep(entry, lane.id)}{/each}
          </details>
        {:else if group.steps[0]}
          {@render historyStep(group.steps[0], lane.id)}
        {/if}
      {/each}
    {/if}
  </section>
{/snippet}
<div class="history-list">
  {#if branches[0]}{@render historyBranch(branches[0])}{/if}
</div>
{#each step.changes as { change }, index (index)}
  <p>{change.verdict.reason}</p>
  <details class="history-diff">
    <summary>Mathematical diff</summary>
    <div><span>Before</span> <code>{format(change.before)}</code></div>
    <div><span>After</span> <code>{format(change.after)}</code></div>
  </details>
{/each}
{#if step.conditions.some((line) => line.length)}<p>
    Conditions {step.conditions.flat().join(', ')}
  </p>{/if}
{#if access.edit && session.pin}
  <div class="panel-actions">
    <Button tone="text" onclick={() => session.pin?.(item.id, branch.id, step.id)}
      >Pin this state as an output</Button
    >
  </div>
{/if}
