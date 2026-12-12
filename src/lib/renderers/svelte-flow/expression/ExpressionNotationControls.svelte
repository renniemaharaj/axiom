<script lang="ts">
  import SelectFrame from '../../../components/ui/SelectFrame.svelte';
  import Button from '../../../components/ui/Button.svelte';
  import SegmentedControl from '../../../components/ui/SegmentedControl.svelte';
  import MathGlyph from '../../../components/MathGlyph.svelte';
  import StatusMessage from '../../../components/ui/StatusMessage.svelte';
  import { format } from '../../../engine/mathematics/expression';
  import { pendingShift } from '../../../engine/mathematics/pending-shift';
  import ExpressionNotation from '../ExpressionNotation.svelte';
  import { getExpressionInteraction } from './expression-interaction.svelte';
  import { transformations, shiftDirections, type Notation } from './expression-types';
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
  const modes = transformations.map((value) => ({ value, label: value }));
  const shifts = shiftDirections.map((value) => ({ value, label: 'Shift decimal ' + value }));
  const glyphs = $derived(
    transformationMode === 'Balanced' && (candidates.length || partners.length)
      ? [...shifts, { value: 'normalize' as const, label: 'Normalize paired factors' }]
      : shifts,
  );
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
      <SegmentedControl
        label="Transformation mode"
        presentation="compact"
        options={modes}
        value={transformationMode}
        onSelect={changeMode}
      />
      <SegmentedControl
        label="Notation"
        presentation="icons"
        options={glyphs}
        value={notation}
        onSelect={(choice: Exclude<Notation, 'pending'>) => openNotation(choice, transformationMode)}
      >
        {#snippet graphic(choice)}<MathGlyph glyph={choice} size={17} />{/snippet}
      </SegmentedControl>
    </div>
  {/if}

  {#if notation === 'normalize'}
    <NormalizationFields />
  {:else if notation === 'pending'}
    {#if consumptionTargets.length}
      <label class="notation-field">
        <span>Apply to</span>
        <SelectFrame>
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
        </SelectFrame>
      </label>
    {:else}
      <p>Choose a calculation within this scope first.</p>
    {/if}
  {:else if transformationMode === 'Balanced'}
    <label class="notation-field">
      <span>Balance</span>
      <SelectFrame>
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
      </SelectFrame>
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
    <Button type="submit" tone="text" class="primary" disabled={!notationPreview?.change}>
      {historical ? 'Apply on new branch' : 'Apply transformation'}
    </Button>
  </div>
</form>
