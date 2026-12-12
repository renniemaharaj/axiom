<script lang="ts">
  import SelectFrame from '../../../components/ui/SelectFrame.svelte';
  import { format } from '../../../engine/mathematics/expression';
  import { getExpressionInteraction } from './expression-interaction.svelte';

  const interaction = getExpressionInteraction();
  const parameter = $derived(interaction.actions.parameter);
  const partner = $derived(interaction.gestures.partner);
  const selection = $derived(interaction.viewport.selection);
  const candidates = $derived(interaction.notation.candidates);
  const candidate = $derived(interaction.notation.candidate);
  const safeScale = $derived(interaction.notation.safeScale);
  const choosePartner = interaction.notation.choosePartner;
</script>

<label class="notation-field">
  <span>Partner</span>
  <SelectFrame>
    <select
      aria-label="Compatible factors"
      value={partner ?? ''}
      onchange={(event) => choosePartner(event.currentTarget.value)}
      data-primary-control
    >
      <option value="" disabled>Choose a factor</option>
      {#each candidates as entry, index (entry.node.id)}
        <option value={entry.node.id}>
          {format(entry.node)} · {entry.scales[0]?.recommended ? 'Rank ' + (index + 1) : 'Manual scale'}
        </option>
      {/each}
    </select>
  </SelectFrame>
</label>
{#if candidate}
  <label class="notation-field">
    <span>Scale</span>
    <input
      aria-label={'Multiply ' +
        (selection ? format(selection.node) : '') +
        ', divide ' +
        format(candidate.node)}
      bind:value={interaction.actions.parameter}
      inputmode="text"
      placeholder={safeScale?.scale.toString() ?? 'Nonzero scale'}
      maxlength="140"
    />
  </label>
  {#if safeScale}<small>Recommended scale {safeScale.scale.toString()}</small>{/if}
  {#if candidate.scales.some((scale) => scale.recommended && scale !== safeScale)}
    <label class="notation-field">
      <span>Alternatives</span>
      <SelectFrame>
        <select
          value={parameter}
          onchange={(event) => (interaction.actions.parameter = event.currentTarget.value)}
        >
          <option value="">Choose a scale</option>
          {#each candidate.scales
            .filter((scale) => scale.recommended && scale !== safeScale)
            .slice(0, 5) as scale (scale.scale.toString())}
            <option value={scale.scale.toString()}
              >{scale.scale.toString()} · {scale.left.toString()} × {scale.right.toString()}</option
            >
          {/each}
        </select>
      </SelectFrame>
    </label>
  {/if}
{/if}
