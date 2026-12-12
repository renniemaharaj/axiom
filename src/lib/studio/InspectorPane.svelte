<script lang="ts">
  import InspectorSection from '../components/inspector/InspectorSection.svelte';
  import Button from '../components/ui/Button.svelte';
  import PanelHeading from '../components/ui/PanelHeading.svelte';
  import ScrollArea from '../components/ui/ScrollArea.svelte';
  import EmptyState from '../components/ui/EmptyState.svelte';
  import StatusMessage from '../components/ui/StatusMessage.svelte';
  import GeometryIcon from '../renderers/svelte-flow/GeometryIcon.svelte';
  import { AlignStartVertical, Group, PanelRightClose, Settings2 } from 'lucide-svelte';
  import PaneResizer from '../components/PaneResizer.svelte';
  import IconButton from '../components/IconButton.svelte';
  import { getStudio } from './studio.svelte';
  import GeometryProperties from './GeometryProperties.svelte';
  import ExpressionInspector from './ExpressionInspector.svelte';
  import ArithmeticBindings from './ArithmeticBindings.svelte';
  import SpatialProperties from './SpatialProperties.svelte';
  import ReferenceInspector from './ReferenceInspector.svelte';
  import HelpInspector from './HelpInspector.svelte';
  import { referencesFor } from '../workspace/references/registry';
  const studio = getStudio();
  const selection = $derived(studio.selection.selection);
  const panePreview = $derived(studio.layout.panePreview);
  const inspectorPane = $derived(studio.layout.inspectorPane);
  const finishPaneResize = studio.layout.finishPaneResize;
  const notice = $derived(studio.document.notice);
  const statusKind = $derived(studio.document.statusKind);
  const selected = $derived(studio.selection.selected);
  const selectedVisual = $derived(studio.presentation.selectedVisual);
  const renameItem = studio.objects.renameItem;
  const groupObjects = studio.objects.groupObjects;
  const ungroupObjects = studio.objects.ungroupObjects;
  const alignObjects = studio.objects.alignObjects;
  const itemIcon = studio.objects.itemIcon;
</script>

<aside class="inspector" aria-label="Properties inspector" bind:this={studio.layout.inspectorPane}>
  <PaneResizer
    pane="inspector"
    target={() => inspectorPane}
    onPreview={(size: number) => (panePreview.inspector = size)}
    onFinish={(size?: number) => finishPaneResize('inspector', size)}
  />
  <PanelHeading title="Inspector">
    {#snippet leading()}<Settings2 size={16} />{/snippet}
    {#if studio.embed?.settings.interface.toolbar ?? true}
      <IconButton
        icon={PanelRightClose}
        label="Collapse inspector"
        onclick={() => (studio.layout.rightOpen = false)}
      />
    {/if}
  </PanelHeading>
  <ScrollArea class="inspector-body">
    {#if selected && !studio.canEdit}
      <InspectorSection title={selected.name}>
        <p>Read-only workspace</p>
      </InspectorSection>
    {:else if selection.length > 1}
      <InspectorSection>
        <p class="section-label">SELECTION</p>
        <p class="empty-copy">{selection.length} objects selected</p>
        <div class="selection-actions">
          <Button tone="secondary" onclick={groupObjects} disabled={!studio.canMove}
            ><Group size={15} /> Group</Button
          >
          <Button tone="secondary" onclick={alignObjects} disabled={!studio.canMove}
            ><AlignStartVertical size={15} /> Align left</Button
          >
        </div>
        <Button tone="secondary" onclick={ungroupObjects}>Ungroup</Button>
      </InspectorSection>
    {:else if selected?.kind === 'reference'}
      <ReferenceInspector item={selected} />
    {:else if selected}
      {@const Icon = itemIcon(selected)}
      <div class="inspector-object">
        <span class="inspector-object-icon">
          {#if selectedVisual?.geometry}<GeometryIcon
              shape={selectedVisual.geometry.state.shape}
              size={22}
            />
          {:else}<Icon size={20} strokeWidth={1.65} />{/if}
        </span>
        <div>
          <input
            class="item-name"
            aria-label="Object name"
            value={selected.name}
            onchange={(event) => renameItem(event.currentTarget.value)}
          />
          <div class="object-type">
            {selectedVisual?.geometry
              ? 'Geometry · ' + selectedVisual.geometry.definition.dimension + 'D'
              : selected.kind === 'expression'
                ? 'Mathematical expression'
                : 'Spatial representation'}
          </div>
        </div>
      </div>
      {#if (studio.embed?.settings.interface.help ?? true) && selectedVisual && (referencesFor(selectedVisual).length || selected.help?.enabled)}
        <HelpInspector parent={selectedVisual} />
      {/if}
      {#if selectedVisual?.geometry && selected.kind === 'expression'}
        <GeometryProperties {selected} />
      {:else if selected.kind === 'expression'}
        <ExpressionInspector {selected} />
      {:else if selected.spec.kind === 'blocks'}
        <ArithmeticBindings {selected} />
      {:else}
        <SpatialProperties {selected} />
      {/if}
      {#if selected.group}
        <InspectorSection>
          <Button tone="secondary" onclick={ungroupObjects}>Ungroup object</Button>
        </InspectorSection>
      {/if}
    {:else}
      <InspectorSection>
        <EmptyState message="Select an object to edit its properties." />
      </InspectorSection>
    {/if}
    <StatusMessage message={notice} kind={statusKind} />
  </ScrollArea>
</aside>
