<script lang="ts">
  import EmptyState from '../components/ui/EmptyState.svelte';
  import ActionGroup from '../components/ui/ActionGroup.svelte';
  import GeometryIcon from '../renderers/svelte-flow/GeometryIcon.svelte';
  import { AlignStartVertical, Group, Link2, Trash2 } from 'lucide-svelte';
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
</script>

<div class="library-section objects-section">
  <div class="section-heading">
    <p class="section-label">OBJECTS</p>
    <span>{project.items.length}</span>
  </div>
  {#each project.items as item (item.id)}
    {@const Icon = itemIcon(item)}
    {@const shape = item.kind === 'expression' && item.derivation?.steps[0]?.geometry?.shape}
    <button
      type="button"
      class="object-row"
      class:active={selection.includes(item.id)}
      aria-pressed={selection.includes(item.id)}
      onclick={(event) => choose(item, event.shiftKey || event.metaKey || event.ctrlKey)}
    >
      {#if shape}<GeometryIcon {shape} />{:else}<Icon size={17} strokeWidth={1.75} />{/if}
      <span>{item.name}</span>
      {#if item.kind === 'spatial' && item.spec.expressionId}<Link2
          size={13}
          class="trailing-icon"
        />{/if}
    </button>
  {:else}
    <EmptyState message="Add an object to start." />
  {/each}
</div>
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
