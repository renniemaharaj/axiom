<script lang="ts">
  import type { ButtonClick } from '../components/ui/callbacks';
  import EmptyState from '../components/ui/EmptyState.svelte';
  import ActionGroup from '../components/ui/ActionGroup.svelte';
  import GeometryIcon from '../renderers/svelte-flow/GeometryIcon.svelte';
  import Button from '../components/ui/Button.svelte';
  import { AlignStartVertical, ChevronDown, Group, Link2, Trash2 } from 'lucide-svelte';
  import IconButton from '../components/IconButton.svelte';
  import { getStudio } from './studio.svelte';

  const studio = getStudio();
  const project = $derived(studio.document.project);
  const selection = $derived(studio.selection.selection);
  const choose = studio.selection.choose;
  const groupObjects = studio.objects.groupObjects;
  const alignObjects = studio.objects.alignObjects;
  const removeObjects = studio.objects.removeObjects;
  const itemIcon = studio.objects.itemIcon;
  let preference = $state<boolean>();
  const open = $derived(
    preference ?? (project.items.length > 0 && studio.selection.selected?.kind !== 'reference'),
  );
</script>

<div class="workspace-objects-heading">
  <Button aria-expanded={open} onclick={() => (preference = !open)}>
    <span>Objects {project.items.length}</span>
    <ChevronDown size={12} class={open ? 'rotated' : ''} aria-hidden="true" />
  </Button>
  <ActionGroup class="library-footer" label="Workspace object actions">
    <IconButton
      icon={Group}
      label="Group selected objects"
      onclick={groupObjects}
      disabled={selection.length < 2}
    />
    <IconButton
      icon={AlignStartVertical}
      label="Align selected objects left"
      onclick={alignObjects}
      disabled={selection.length < 2}
    />
    <IconButton
      icon={Trash2}
      label="Delete selected objects"
      onclick={() => removeObjects(selection)}
      disabled={!selection.length}
    />
  </ActionGroup>
</div>
{#if open}
  <div class="library-section objects-section">
    {#each project.items as item (item.id)}
      {@const Icon = itemIcon(item)}
      {@const shape = item.kind === 'expression' && item.derivation?.steps[0]?.geometry?.shape}
      <Button
        class={['object-row', { active: selection.includes(item.id) }]}
        aria-pressed={selection.includes(item.id)}
        onclick={(event: ButtonClick) => choose(item, event.shiftKey || event.metaKey || event.ctrlKey)}
      >
        {#if shape}<GeometryIcon {shape} />{:else}<Icon size={17} strokeWidth={1.75} />{/if}
        <span>{item.name}</span>
        {#if item.kind === 'spatial' && item.spec.expressionId}<Link2
            size={13}
            class="trailing-icon"
          />{/if}
      </Button>
    {:else}
      <EmptyState message="Add an object to start." />
    {/each}
  </div>
{/if}
