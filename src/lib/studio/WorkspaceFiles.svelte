<script lang="ts">
  import type { ClosePopover } from '../components/ui/callbacks';
  import { FolderOpen, Layers3, Plus, Save, Sigma } from 'lucide-svelte';
  import IconButton from '../components/IconButton.svelte';
  import Button from '../components/ui/Button.svelte';
  import Dropdown from '../components/ui/Dropdown.svelte';
  import { deserialize, openLocal } from '../stores/storage';
  import { demoProject } from '../workspace/project';
  import { getStudio } from './studio.svelte';

  const { document, playback } = getStudio();
  let fileInput: HTMLInputElement;

  function reopen() {
    try {
      const saved = openLocal();
      if (saved) document.openProject(saved);
      else document.notify('No locally saved workspace yet.');
    } catch {
      document.notify('The saved workspace could not be opened.', 'error');
    }
  }

  const actions = [
    { icon: FolderOpen, label: 'Open workspace file', run: () => fileInput.click() },
    { icon: Save, label: 'Export workspace', run: document.exportFile },
    {
      icon: Layers3,
      label: 'Duplicate workspace',
      run: () => {
        const copy = deserialize(JSON.stringify(document.workspaceSnapshot()));
        document.openProject({ ...copy, name: copy.name + ' copy' });
      },
    },
    { icon: FolderOpen, label: 'Reopen local workspace', run: reopen },
    {
      icon: Plus,
      label: 'New workspace',
      run: () =>
        document.openProject({
          version: 1,
          name: 'Untitled workspace',
          items: [],
          links: [],
          clips: [],
        }),
    },
    {
      icon: Sigma,
      label: 'Load example workspace',
      run: () => {
        document.openProject(demoProject());
        playback.seek(1.5);
      },
    },
  ];
</script>

<Dropdown label="Workspace files">
  {#snippet trigger(id, open, toggle)}
    <IconButton
      icon={FolderOpen}
      label="Workspace files"
      active={open}
      expanded={open}
      controls={id}
      onclick={toggle}
    />
  {/snippet}
  {#snippet children(close: ClosePopover)}
    {#each actions as action (action.label)}
      <Button
        onclick={() => {
          close(true);
          action.run();
        }}
      >
        <action.icon size={16} />{action.label}
      </Button>
    {/each}
  {/snippet}
</Dropdown>

<input
  type="file"
  accept=".json,application/json"
  bind:this={fileInput}
  onchange={document.importFile}
  hidden
/>
