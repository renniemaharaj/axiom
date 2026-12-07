<script lang="ts">
  import Dialog from '../components/ui/Dialog.svelte';
  import ConfirmationActions from '../components/ui/ConfirmationActions.svelte';
  import type { Project } from '../workspace/project';

  const {
    project,
    onClose,
    onConfirm,
  }: {
    project: Project;
    onClose: () => void;
    onConfirm: (project: Project) => void;
  } = $props();

  let open = $state(true);
  $effect(() => {
    if (!open) onClose();
  });
</script>

<Dialog title="Open the embedded workspace?" bind:open>
  <p class="type-description">
    Opening {project.name} will replace the current workspace and save it locally.
  </p>
  <ConfirmationActions
    confirmLabel="Replace workspace"
    onCancel={onClose}
    onConfirm={() => onConfirm(project)}
  />
</Dialog>
