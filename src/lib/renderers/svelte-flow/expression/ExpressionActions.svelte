<script lang="ts">
  import {
    ArrowLeftRight,
    BookOpen,
    Brackets,
    Ellipsis,
    Equal,
    Eye,
    Hand,
    Repeat2,
    Sigma,
  } from 'lucide-svelte';
  import MathActionButton from '../../../components/MathActionButton.svelte';
  import MathActionToolbar from '../../../components/MathActionToolbar.svelte';
  import { getExpressionInteraction } from './expression-interaction.svelte';
  import { icons, type Offer } from './expression-types';

  const interaction = getExpressionInteraction();
  const more = $derived(interaction.overlay.more);
  const focus = $derived(interaction.viewport.focus);
  const selection = $derived(interaction.viewport.selection);
  const actions = $derived(interaction.actions.actions);
  const structure = $derived(interaction.viewport.structure);
  const parent = $derived(interaction.viewport.parent);
  const info = $derived(interaction.viewport.info);
  const select = interaction.viewport.select;
  const beginAction = interaction.actions.beginAction;
</script>

{#snippet actionButton(action: Offer)}
  {#if action.icon === 'left' || action.icon === 'right' || action.icon === 'normalize'}
    <MathActionButton
      glyph={action.icon}
      label={action.name}
      onclick={() => beginAction(action, false)}
    />
  {:else}
    <MathActionButton
      icon={action.id === 'replace-operator' ? Repeat2 : icons[action.icon]}
      label={action.name}
      onclick={() => beginAction(action, false)}
    />
  {/if}
{/snippet}
<MathActionToolbar floating>
  {#each actions.slice(0, 5) as action (action.id)}
    {@render actionButton(action)}
  {/each}
  <span class="action-divider"></span>
  <MathActionButton
    icon={BookOpen}
    label="Explain selected element"
    onclick={() => (interaction.overlay.mode = 'explain')}
  />
  {#if info?.inverse}
    <MathActionButton
      icon={ArrowLeftRight}
      label="Explain inverse operation"
      onclick={() => (interaction.overlay.mode = 'inverse')}
    />
  {/if}
  {#if parent}
    <MathActionButton
      icon={Brackets}
      label="Select containing expression"
      onclick={() => select(parent.id)}
    />
  {/if}
  {#if structure && structure.node.id !== focus && structure.node.id !== structure.side.id}
    <MathActionButton
      icon={Sigma}
      label="Select whole signed term"
      onclick={() => select(structure.node.id)}
    />
  {/if}
  {#if structure && structure.side.id !== focus && structure.side.id !== selection?.root.id}
    <MathActionButton
      icon={Equal}
      label="Select equation side"
      onclick={() => select(structure.side.id)}
    />
  {/if}
  <MathActionButton
    icon={Ellipsis}
    label="More mathematical actions"
    expanded={more}
    onclick={() => (interaction.overlay.more = !more)}
  />
</MathActionToolbar>
{#if more}
  <div class="more-actions">
    <MathActionToolbar floating>
      {#each actions.slice(5) as action (action.id)}
        {@render actionButton(action)}
      {/each}
      {#if actions[0]}
        <MathActionButton
          icon={Eye}
          label="Preview transformation"
          onclick={() => actions[0] && beginAction(actions[0], true)}
        />
      {/if}
      {#if selection}
        <MathActionButton
          icon={Hand}
          label="Pick up mathematical element"
          onclick={() => (interaction.gestures.pickup = true)}
        />
      {/if}
    </MathActionToolbar>
  </div>
{/if}
