<script lang="ts">
  import Button from '../../../components/ui/Button.svelte';
  import IconButton from '../../../components/IconButton.svelte';
  import ConfirmationActions from '../../../components/ui/ConfirmationActions.svelte';
  import { X } from 'lucide-svelte';
  import { format } from '../../../engine/mathematics/expression';
  import { indexExpression } from '../../../engine/mathematics/structure';
  import ExpressionNotationHelp from '../learning/ExpressionNotationHelp.svelte';
  import ExpressionNotation from '../ExpressionNotation.svelte';
  import { getExpressionInteraction } from './expression-interaction.svelte';
  import ExpressionHistory from './ExpressionHistory.svelte';
  import ExpressionNotationControls from './ExpressionNotationControls.svelte';
  const interaction = getExpressionInteraction();
  const mode = $derived(interaction.overlay.mode);
  const offer = $derived(interaction.actions.offer);
  const draft = $derived(interaction.actions.draft);
  const availableDrops = $derived(interaction.gestures.availableDrops);
  const pickup = $derived(interaction.gestures.pickup);
  const notation = $derived(interaction.notation.notation);
  const historical = $derived(interaction.history.historical);
  const focus = $derived(interaction.viewport.focus);
  const selection = $derived(interaction.viewport.selection);
  const structure = $derived(interaction.viewport.structure);
  const info = $derived(interaction.viewport.info);
  const dragTargets = $derived(interaction.gestures.dragTargets);
  const dismiss = interaction.overlay.dismiss;
  const select = interaction.viewport.select;
  const inspectDrop = interaction.gestures.inspectDrop;
  const previewParameter = interaction.actions.previewParameter;
  const apply = interaction.actions.apply;
</script>

<div class="panel-title">
  <strong>
    {#if mode === 'explain'}Selected element
    {:else if mode === 'inverse'}Inverse operation
    {:else if mode === 'history'}Solution history
    {:else if mode === 'choose'}Choose a transformation
    {:else if mode === 'notation'}
      {#if notation === 'pending'}Pending decimal shift{:else if notation === 'normalize'}Paired
        normalization{:else}Decimal shift{/if}
    {:else if pickup}Choose a destination
    {:else}{draft?.label ?? offer?.name}{/if}
  </strong>
  <IconButton icon={X} size={15} label="Close mathematical actions" onclick={() => dismiss(true)} />
</div>
{#if mode === 'explain' || mode === 'inverse'}
  {#if structure && structure.node.id === focus && structure.sign === -1}<p>
      Selected term −{format(structure.node)}
    </p>{/if}
  <p>{mode === 'inverse' ? info?.inverse : info?.explanation}</p>
  {#if mode === 'explain'}
    <ExpressionNotationHelp node={selection?.node} />
  {/if}
{:else if mode === 'history'}
  <ExpressionHistory />
{:else if mode === 'notation'}
  <ExpressionNotationControls />
  {#if notation === 'normalize'}
    <ExpressionNotationHelp id="normalize" />
  {/if}
{:else if mode === 'parameter'}
  <p>{offer?.explanation}</p>
  <form
    onsubmit={(event) => {
      event.preventDefault();
      previewParameter();
    }}
  >
    <label class="parameter-label">
      <span>{offer?.parameter}</span>
      <input bind:value={interaction.actions.parameter} autocomplete="off" />
    </label>
    <div class="panel-actions"><Button type="submit" tone="text">Preview</Button></div>
  </form>
{:else if mode === 'confirm' && draft}
  <div class="preview-notation">
    <ExpressionNotation expression={draft.after} role="preview" layout="display" />
  </div>
  <p class="preview-description">{draft.verdict.reason}</p>
  {#if draft.conditions.length}<p>Conditions {draft.conditions.join(', ')}</p>{/if}
  {#if draft.proof === 'modification'}<p>Intentional expression change.</p>{/if}
  <ConfirmationActions
    cancelLabel="Back"
    confirmLabel={historical ? 'Apply on new branch' : 'Apply transformation'}
    onCancel={() => (interaction.overlay.mode = offer?.parameter ? 'parameter' : 'actions')}
    onConfirm={() => draft && apply(draft)}
  />
{:else if mode === 'choose'}
  {#each availableDrops as change}
    <Button class="rule-choice" onclick={() => inspectDrop(change)}>
      <strong>{change.label}</strong><span>{format(change.after)}</span>
    </Button>
  {/each}
{:else if pickup}
  <p>Choose a highlighted mathematical element.</p>
  <div class="factor-list" aria-label="Valid drop targets">
    {#each Object.keys(dragTargets) as owner (owner)}
      {@const node = selection && indexExpression(selection.root).get(owner)?.node}
      {#if node}<Button onclick={() => select(owner)}>{format(node)}</Button>{/if}
    {/each}
  </div>
{/if}
