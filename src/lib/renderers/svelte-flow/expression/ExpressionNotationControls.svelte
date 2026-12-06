<script lang="ts">
  import MathGlyph from '../../../components/MathGlyph.svelte';
  import StatusMessage from '../../../components/ui/StatusMessage.svelte';
  import { format } from '../../../engine/mathematics/expression';
  import { pendingShift } from '../../../engine/mathematics/pending-shift';
  import ExpressionNotation from '../ExpressionNotation.svelte';
  import { getExpressionInteraction } from './expression-interaction.svelte';
  import { transformations, shiftDirections } from './expression-types';
  import NormalizationFields from './NormalizationFields.svelte';
  const interaction = getExpressionInteraction();
  const parameter = $derived(interaction.actions.parameter);
  const notation = $derived(interaction.notation.notation);
  const transformationMode = $derived(interaction.notation.transformationMode);
  const historical = $derived(interaction.history.historical);
  const candidates = $derived(interaction.notation.candidates);
  const consumptionTargets = $derived(interaction.notation.consumptionTargets);
  const partners = $derived(interaction.notation.partners);
  const pendingMatches = $derived(interaction.notation.pendingMatches);
  const selectedPending = $derived(interaction.notation.selectedPending);
  const openNotation = interaction.notation.openNotation;
  const changeMode = interaction.notation.changeMode;
  const notationPreview = $derived(interaction.notation.notationPreview);
  const apply = interaction.actions.apply;
  const recommendation = $derived(interaction.notation.recommendation);
</script>

<form
  class="notation-controls"
  onsubmit={(event) => {
    event.preventDefault();
    if (notationPreview?.change) apply(notationPreview.change);
  }}
>
  {#if notation !== 'pending'}
    <div class="notation-choice-row">
      <div class="notation-switch" role="group" aria-label="Transformation mode">
        {#each transformations as choice}
          <button
            type="button"
            aria-pressed={transformationMode === choice}
            onclick={() => changeMode(choice)}>{choice}</button
          >
        {/each}
      </div>
      <div class="notation-glyphs action-row" role="group" aria-label="Notation">
        {#each shiftDirections as direction}
          <button
            type="button"
            aria-label={'Shift decimal ' + direction}
            title={'Shift decimal ' + direction}
            aria-pressed={notation === direction}
            onclick={() => openNotation(direction, transformationMode)}
            ><MathGlyph glyph={direction} size={17} /></button
          >
        {/each}
        {#if transformationMode === 'Balanced' && (candidates.length || partners.length)}
          <button
            type="button"
            aria-label="Normalize paired factors"
            title="Normalize paired factors"
            aria-pressed={notation === 'normalize'}
            onclick={() => openNotation('normalize')}><MathGlyph glyph="normalize" size={17} /></button
          >
        {/if}
      </div>
    </div>
  {/if}

  {#if notation === 'normalize'}
    <NormalizationFields />
  {:else if notation === 'pending'}
    {#if consumptionTargets.length}
      <label class="notation-field">
        <span>Apply to</span>
        <select
          aria-label="Apply pending shift to"
          bind:value={interaction.gestures.partner}
          data-primary-control
        >
          <option value={undefined} disabled>Choose a number</option>
          {#each consumptionTargets as target (target.id)}
            <option value={target.id}>{format(target)}</option>
          {/each}
        </select>
      </label>
    {:else}
      <p>Choose a calculation within this scope first.</p>
    {/if}
  {:else if transformationMode === 'Balanced'}
    <label class="notation-field">
      <span>Balance</span>
      <select aria-label="Balanced shift method" bind:value={interaction.notation.balanceChoice}>
        {#each pendingMatches as shift (shift.id)}
          <option value={'pending:' + shift.id}
            >Use pending {pendingShift(shift)?.places}-place shift</option
          >
        {/each}
        {#each partners as peer (peer.id)}
          <option value={'partner:' + peer.id}>Compensate with {format(peer)}</option>
        {/each}
        <option value="defer">Defer the inverse shift</option>
      </select>
    </label>
  {/if}

  {#if notation !== 'normalize' && (notation !== 'pending' || consumptionTargets.length)}
    <label class="notation-field">
      <span>Decimal places</span>
      <input bind:value={interaction.actions.parameter} inputmode="numeric" maxlength="3" />
    </label>
  {/if}

  {#if notationPreview?.change}
    <div class="notation-live" aria-label="Live transformation preview">
      <ExpressionNotation
        expression={notationPreview.change.after}
        role="display"
        layout="display"
        fit
      />
    </div>
    {#if notation === 'normalize' && recommendation?.reasons.length}
      <small>{recommendation.reasons.join(' · ')}</small>
    {:else if notation === 'pending' || selectedPending}
      <small>{notationPreview.change.verdict.reason} Value preserved.</small>
    {:else}
      <small
        >{notationPreview.change.proof === 'modification'
          ? 'May change the result.'
          : 'Value preserved.'}</small
      >
    {/if}
  {:else if notationPreview?.error && parameter.trim()}
    <StatusMessage message={notationPreview.error} kind="error" inline />
  {/if}

  <div class="panel-actions">
    <button type="submit" class="text-button primary" disabled={!notationPreview?.change}>
      {historical ? 'Apply on new branch' : 'Apply transformation'}
    </button>
  </div>
</form>
