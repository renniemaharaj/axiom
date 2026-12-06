<script lang="ts">
  import { Moon, Redo2, Save, Sigma, Sun, Undo2 } from 'lucide-svelte';
  import IconButton from '../components/IconButton.svelte';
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
  const workspaceSnapshot = studio.document.workspaceSnapshot;
  const persist = studio.document.persist;
  const commit = studio.document.commit;
  const undo = studio.document.undo;
  const redo = studio.document.redo;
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
    <span class="save-status"><span class="status-dot"></span>{savedStatus}</span>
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
    <Button class="save-button" aria-label="Save workspace" onclick={() => persist(workspaceSnapshot())}
      ><Save size={15} /> <span>Save</span></Button
    >
  </div>
</header>
