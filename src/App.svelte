<script lang="ts">
  import { onMount } from 'svelte';
  import StudioLayout from './lib/studio/StudioLayout.svelte';
  import WorkspacePane from './lib/studio/WorkspacePane.svelte';
  import InspectorPane from './lib/studio/InspectorPane.svelte';
  import TimelinePane from './lib/studio/TimelinePane.svelte';
  import StudioHeader from './lib/studio/StudioHeader.svelte';
  import TransferConfirm from './lib/studio/TransferConfirm.svelte';
  import { provideStudio } from './lib/studio/studio.svelte';
  import { receiveTransfer } from './lib/embed/transfer';
  import type { Project } from './lib/workspace/project';

  const studio = provideStudio();
  const shortcut = studio.layout.shortcut;
  let incoming = $state.raw<Project>();
  onMount(() =>
    receiveTransfer(
      (project) => (incoming = project),
      (error) => studio.document.notify(error, 'error'),
    ),
  );
</script>

<svelte:window onkeydown={shortcut} />
<StudioLayout>
  {#snippet header()}<StudioHeader />{/snippet}
  {#snippet workspace()}<WorkspacePane />{/snippet}
  {#snippet inspector()}<InspectorPane />{/snippet}
  {#snippet timeline()}<TimelinePane />{/snippet}
  {#snippet footer()}
    {#if incoming}
      <TransferConfirm
        project={incoming}
        onClose={() => (incoming = undefined)}
        onConfirm={(project: Project) => {
          studio.document.openProject(project);
          incoming = undefined;
        }}
      />
    {/if}
  {/snippet}
</StudioLayout>
