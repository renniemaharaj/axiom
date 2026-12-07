<script lang="ts">
  import { Code2, Moon, Redo2, Save, Sigma, Sun, Undo2 } from 'lucide-svelte';
  import IconButton from '../components/IconButton.svelte';
  import ExportEmbedDialog from '../embed/ExportEmbedDialog.svelte';
  import WorkspaceFiles from './WorkspaceFiles.svelte';
  import Button from '../components/ui/Button.svelte';
  import ActionGroup from '../components/ui/ActionGroup.svelte';
  import { getStudio } from './studio.svelte';
  const studio = getStudio();
  const project = $derived(studio.document.project);
  const undoStack = $derived(studio.document.undoStack);
  const redoStack = $derived(studio.document.redoStack);
  const dark = $derived(studio.layout.dark);
  const savedStatus = $derived(studio.document.savedStatus);
  const saveWorkspace = studio.document.saveWorkspace;
  const commit = studio.document.commit;
  const undo = studio.document.undo;
  const redo = studio.document.redo;
  let exportOpen = $state(false);
  const toggleTheme = studio.layout.toggleTheme;
</script>

<header class="app-header">
  <div class="brand">
    <div class="brand-mark"><Sigma size={20} strokeWidth={2} /></div>
    <span>Axiom</span>
    <span class="brand-divider"></span>
    <span class="brand-caption">Math Studio</span>
  </div>
  <div class="document-heading">
    <input
      aria-label="Workspace name"
      class="document-name"
      value={project.name}
      onchange={(event) => {
        const name = event.currentTarget.value.trim();
        if (name && name !== project.name) commit({ ...project, name });
        else event.currentTarget.value = project.name;
      }}
    />
    <span class="save-status" class:save-failed={studio.document.saveFailed} aria-live="polite">
      <span class="status-dot" aria-hidden="true"></span>{savedStatus}
    </span>
  </div>
  <div class="header-actions">
    <ActionGroup class="header-history" label="Workspace history">
      <IconButton icon={Undo2} label="Undo" onclick={undo} disabled={!undoStack.length} />
      <IconButton icon={Redo2} label="Redo" onclick={redo} disabled={!redoStack.length} />
    </ActionGroup>
    <span class="action-divider"></span>
    <WorkspaceFiles />
    <IconButton
      icon={dark ? Sun : Moon}
      label={dark ? 'Use light theme' : 'Use dark theme'}
      onclick={toggleTheme}
    />
    <IconButton icon={Code2} label="Export embed" onclick={() => (exportOpen = true)} />
    <Button class="save-button" aria-label="Save workspace" onclick={saveWorkspace}
      ><Save size={15} /> <span>Save</span></Button
    >
  </div>
</header>

{#if exportOpen}
  <ExportEmbedDialog bind:open={exportOpen} />
{/if}
